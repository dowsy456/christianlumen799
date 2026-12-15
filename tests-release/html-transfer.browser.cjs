"use strict";
// Real picker, navigation, script parsing, popup activation and save. Firebase
// and object storage are isolated. No account or file reaches a public service.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");
const mock = require("../tests/firebase-mock.js");

const source = `<!doctype html><html><head>
<script>const greeting="Hi 🐱";</script>
<script type="application/json" id="data">{"id":42}</script>
<script>const count=JSON.parse(document.getElementById("data").textContent).id;</script>
</head><body><main></main><script>
let access=false;
try {access=!!parent.ChatApp;} catch {}
try {
  localStorage.setItem("level",String(Number(localStorage.getItem("level"))+1));
  document.querySelector("main").dataset.level=localStorage.level;
} catch {}
document.querySelector("main").textContent=greeting+" "+count+" "+document.compatMode+" "+access;
</script></body></html>`;
async function check(browser, mobile) {
  const context = await browser.newContext({viewport:{width:mobile ? 390 : 1440,height:880},hasTouch:mobile,isMobile:mobile});
  await context.addInitScript(mock);
  await context.route(/^https?:/, route => route.fulfill({status:200,contentType:"application/json",body:"null"}));
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
  await page.waitForFunction(() => document.documentElement.dataset.appReady === "true");
  await page.fill("#login-email", "vincenzo.brogna@students.pittstonarea.com");
  await page.click("#btn-go-login"); await page.fill("#login-code","TEST-USER"); await page.click("#btn-login");
  await page.waitForFunction(() => ChatApp.currentUser?.code === "TEST-USER");
  await page.evaluate(async () => {
    ChatApp.closeToast();
    window.fixture = {reads:0, releases:0};
    fixture.wait = new Promise(resolve => fixture.release = resolve);
    ChatApp.makeHtmlHubId = () => "fixture";
    ChatApp.uploadExternalBlob = async (blob, options) => {
      fixture.object = new Blob([await blob.arrayBuffer()], {type:blob.type});
      options.onProgress(1);
      const digest = ChatApp.newFileDigest(blob.size);
      await digest.add(blob, 0);
      return {objectKey:options.path + "-uuid",provider:"b2-worker-v1",size:blob.size,sha256BlocksV1:await digest.finish()};
    };
    ChatApp.fetchExternalBlob = async () => {
      fixture.reads++;
      await fixture.wait;
      return fixture.object;
    };
    await ChatApp.openHtmlHubModal("add");
  });
  const file = Buffer.from("\ufeff" + source, "utf16le");
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.click("#html-hub-file-pick")]);
  await page.waitForTimeout(450);
  assert.equal(await chooser.element().evaluate(el => el.isConnected), true, "The native picker must survive long selections");
  await chooser.setFiles({name:"MiXeD.htm",mimeType:"text/html",buffer:file});
  await page.fill("#html-hub-title-input","hUb Test");
  await page.click("#html-hub-save-btn");
  await page.click('[data-open-html-id="fixture"]');
  await page.waitForFunction(() => fixture.reads === 1);
  // The click must open a tab before any file bytes are ready. An in-app
  // Load in parallel joins the same request.
  const [popup] = await Promise.all([page.waitForEvent("popup"),page.click("#games-stage-open-tab")]);
  popup.on("pageerror", e => errors.push(e.message));
  popup.setDefaultTimeout(10000);
  assert.equal(await popup.evaluate(() => opener === null),true);
  await page.click("#games-stage-load");
  await page.evaluate(() => fixture.release());
  for (const target of [page, popup]) {
    assert.equal(await target.frameLocator("iframe[data-hub-frame]").locator("main").textContent(), "Hi 🐱 42 CSS1Compat false");
  }
  assert.equal(await page.evaluate(() => fixture.reads),1);
  assert.equal(await page.evaluate(() => localStorage.getItem("level")),null);
  await popup.close();
  if (mobile) {
    assert.equal(await page.locator("#games-stage-minimize").isVisible(),false);
    await page.click("#games-stage-reload");
    await page.frameLocator("#games-frame").locator('main[data-level="2"]').waitFor();
  } else {
    await page.click("#games-stage-minimize");
    await page.waitForFunction(() => !ChatApp.gamesStageOpen);
    await page.evaluate(() => ChatApp.openHtmlHubModal());
    await page.click('[data-open-html-id="fixture"]');
  }
  assert.equal(await page.frameLocator("#games-frame").locator("main").textContent(), "Hi 🐱 42 CSS1Compat false");
  await page.click("#games-stage-close");
  await page.waitForFunction(() => !ChatApp.gamesStageOpen);
  await page.evaluate(() => ChatApp.openHtmlHubModal());
  await page.fill("#html-hub-search-input","MiXeD");
  await page.click('[data-html-options-id="fixture"]');
  const [download] = await Promise.all([page.waitForEvent("download"),page.click('[data-html-hub-menu-act="download"]')]);
  assert.equal(download.suggestedFilename(),"MiXeD.htm");
  assert.deepEqual(await fs.readFile(await download.path()), file, "Download must preserve BOM and all original bytes");
  if (mobile) {
    const reads = await page.evaluate(() => {
      window.ChatAppNativeInfo = {platform:"android"};
      const read = ChatApp.readHtmlHubItem;
      fixture.descriptor = new Promise(resolve => fixture.finishCheck = resolve);
      ChatApp.readHtmlHubItem = async (id, options) => {
        if (options?.descriptorOnly) await fixture.descriptor;
        return read(id,options);
      };
      document.addEventListener("click", event => {
        const a = event.target.closest("a");
        if (a?.pathname !== "/view") return;
        event.preventDefault();
        fixture.tab = [a.href,navigator.userActivation.isActive];
      }, true);
      return fixture.reads;
    });
    await page.click('[data-open-html-id="fixture"]');
    await page.waitForSelector("#games-stage-open-tab:disabled");
    assert.equal(await page.locator("#games-stage-load").isEnabled(),true);
    await page.evaluate(() => fixture.finishCheck());
    await page.tap("#games-stage-open-tab");
    const [href,active] = await page.evaluate(() => fixture.tab);
    const params = new URLSearchParams(new URL(href).hash.slice(1));
    assert.equal(active,true);
    assert.equal(params.get("key"),"html/fixture/file-uuid");
    assert.equal(params.get("title"),"hUb Test");
    assert.match(params.get("digest"),/^[0-9a-f]{64}$/);
    assert.equal(await page.evaluate(() => fixture.reads),reads,"Android external viewer should not also fetch HTML inside Chat");
    // Run the real Worker /view response in Chrome with only its object GET
    // replaced. Corrupt the first copy to exercise the digest retry.
    const worker = (await import("../backend/storage-worker.mjs")).default;
    const response = await worker.fetch(new Request(href),{
      B2_KEY_ID:"fixture",B2_APP_KEY:"fixture",B2_REGION:"fixture",B2_BUCKET:"fixture"
    });
    assert.equal(response.status,200);
    const shell = await response.text(), tab = await context.newPage();
    let gets = 0;
    await tab.route(/^https?:/, route => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/view") return route.fulfill({status:200,headers:Object.fromEntries(response.headers),body:shell});
      if (path !== "/objects/html/fixture/file-uuid") return route.abort();
      const body = Buffer.from(file);
      if (++gets === 1) body[body.length-1] ^= 1;
      return route.fulfill({status:200,contentType:"application/octet-stream",body});
    });
    await tab.goto(href);
    assert.equal(await tab.frameLocator("iframe").locator("main").textContent({timeout:10000}), "Hi 🐱 42 CSS1Compat false");
    assert.equal(gets,2);
    assert.equal(await tab.title(),"hUb Test");
    await tab.close();
    await page.tap("#games-stage-load");
    assert.equal(await page.frameLocator("#games-frame").locator("main").textContent(), "Hi 🐱 42 CSS1Compat false");
    await page.tap("#games-stage-close");
    await page.waitForFunction(() => !ChatApp.gamesStageOpen);
    await page.evaluate(() => { delete window.ChatAppNativeInfo; return ChatApp.openHtmlHubModal(); });
    await page.fill("#html-hub-search-input","MiXeD");
  }
  await page.evaluate(() => {
    ChatApp.deleteExternalBlobPrefix = async () => {
      fixture.releases++;
      await new Promise(resolve => fixture.resumeDeletion = resolve);
      throw Error("Provider offline");
    };
  });
  await page.click('[data-html-options-id="fixture"]');
  await page.click('[data-html-hub-menu-act="delete"]');
  await page.getByRole("dialog",{name:"Delete HTML File"}).locator("button[type=submit]").click();
  assert.equal(await page.locator('[data-open-html-id="fixture"]').count(),0);
  assert.equal(await page.inputValue("#html-hub-search-input"),"MiXeD");
  await page.waitForFunction(() => fixture.releases === 1);
  assert.equal(await page.evaluate(() => __testDatabase.get("htmlHub/meta/fixture").deleted),true);
  assert.equal(await page.evaluate(() => !!__testDatabase.get("htmlHub/files/fixture")),true);
  await page.evaluate(() => fixture.resumeDeletion());
  await page.evaluate(async () => {
    ChatApp.deleteExternalBlobPrefix = async () => { fixture.releases++; };
    await ChatApp.openHtmlHubModal();
  });
  await page.waitForFunction(() => !__testDatabase.get("htmlHub/files/fixture"));
  assert.equal(await page.evaluate(() => fixture.releases),2);
  await page.evaluate(async () => {
    await __testDatabase.ref("htmlHub/meta/legacy").set({schemaVersion:3,title:"Legacy",ownerCode:ChatApp.currentUser.code});
    await __testDatabase.ref("htmlHub/files/legacy").set({htmlChunkCount:2,html1:"<main>Hi \ud83d",html2:"\udc31</main>"});
    window.ChatAppNativeInfo = {platform:"android"};
  });
  await page.fill("#html-hub-search-input","");
  await page.click('[data-open-html-id="legacy"]');
  assert.equal(await page.locator("#games-stage-open-tab").isVisible(),false);
  await page.click("#games-stage-load");
  assert.equal(await page.frameLocator("#games-frame").locator("main").textContent(),"Hi 🐱");
  await page.click("#games-stage-close");
  await page.waitForFunction(() => !ChatApp.gamesStageOpen);
  await page.evaluate(async () => {
    delete window.ChatAppNativeInfo;
    await ChatApp.openHtmlHubModal();
    const db = ChatApp.db.ref;
    ChatApp.db.ref = (...args) => {
      const ref = db(...args);
      if (!args.length) ref.update = async () => { throw Error("Permission denied"); };
      return ref;
    };
  });
  await page.click('[data-html-options-id="legacy"]');
  await page.click('[data-html-hub-menu-act="delete"]');
  await page.getByRole("dialog",{name:"Delete HTML File"}).locator("button[type=submit]").click();
  await page.waitForSelector('[data-open-html-id="legacy"]');
  assert.equal(await page.evaluate(() => fixture.releases),2,"A rejected index write must not delete bytes");
  assert.deepEqual(errors,[]);
  await context.close();
  console.log(mobile ? "Phone viewport + reload" : "Desktop + pause", "HTML upload, deferred popup, in-app load, byte-for-byte download and deferred deletion passed");
}
(async () => {
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome",headless:true});
  try { for (const mobile of [false,true]) await check(browser,mobile); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

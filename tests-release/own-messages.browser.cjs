/* Isolated shared settings and touch geometry. All network requests are intercepted. */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");
const {createSharedFirebaseBackend} = require("../tests/shared-firebase-backend.cjs");

const url = pathToFileURL(path.resolve(__dirname, "../index.html")).href;
const backend = createSharedFirebaseBackend(2);
const alignment = "#settings-own-messages-on-left";
const messages = "#messages-inner > .msg-row";
const errors = [];
const accountKey = "users/P1/settings/ownMessagesOnLeft";
const sample = "Some miXeD Case content and a very long unbroken string " + "W".repeat(110);
backend.values.users.P1.settings = {typingIndicatorMode:"member-list", autoScroll:false};
const now = Date.now();
backend.values.messages = {test:{}};
for (const [index, code] of ["P2","P1","P2","P1","P2","P1"].entries()) {
  backend.values.messages.test["message-" + index] = {
    userCode:code, username:code, text:index < 2 ? "Short" : sample, createdAt:now - 24000 + index * 1000,
    ...(index >= 4 ? {replyTo:{key:"message-2",text:sample,userCode:"P2",username:"P2"}} : {})
  };
}
backend.values.rooms.test.messageCount = 6;

async function device(browser, width, height, touch = false) {
  const context = await browser.newContext({viewport:{width,height}, isMobile:touch, hasTouch:touch});
  await backend.bind(context);
  await context.route(/^https?:/, route => route.fulfill({body:"null",contentType:"application/json",headers:{"access-control-allow-origin":"*"}}));
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.dataset.appReady === "true");
  return page;
}
async function login(page, code) {
  await page.fill("#login-email","vincenzo.brogna@students.pittstonarea.com");
  await page.click("#btn-go-login");
  await page.fill("#login-code",code);
  await page.click("#btn-login");
  await enterRoom(page, code);
}
async function enterRoom(page, code) {
  await page.waitForFunction(code => ChatApp.accountSettingsSync?.code === code, code);
  await page.evaluate(async () => {
    await ChatApp.openRoom("test",{quiet:true});
    ChatApp.closeMobileDrawers();
    ChatApp.closeToast();
    await document.fonts.ready;
  });
  await page.waitForFunction(selector => !ChatApp.bulkLoading && document.querySelectorAll(selector).length === 6, messages);
}
async function openPreferences(page) {
  await page.evaluate(() => ChatApp.$("btn-side-settings").click());
  await page.click("#settings-tab-preferences");
  const control = page.getByRole("switch",{name:"Own Messages on Left",exact:true});
  assert.equal(await control.count(),1);
  assert(await control.isEnabled());
  const layout = await page.evaluate(() => {
    const panel = document.querySelector('[data-settings-kind="interface"]');
    const row = panel.querySelector(".settings-own-alignment");
    const firstChoice = panel.querySelector("#btn-typing-indicator-bar").closest(".settings-field");
    const gap = selector => {
      const field = panel.querySelector(selector)?.closest(".settings-field");
      if (!field) return null;
      const label = field.querySelector(".label");
      return label.nextElementSibling.getBoundingClientRect().top - label.getBoundingClientRect().bottom;
    };
    return {ordered:row.getBoundingClientRect().bottom <= firstChoice.getBoundingClientRect().top + 1,
      gaps:["#btn-tab-preset-clever","#settings-tab-name","#settings-tab-icon","#btn-typing-indicator-bar","#settings-cloak-display"].map(gap),
      fits:panel.scrollWidth <= panel.clientWidth + 1};
  });
  assert(layout.ordered && layout.fits,JSON.stringify(layout));
  assert(layout.gaps.every(n => n === null || Math.abs(n - 8) < 1),JSON.stringify(layout));
}
async function closeModal(page) {
  await page.click("#btn-modal-close");
  await page.waitForFunction(() => ChatApp.modalEl.hidden);
}
async function applied(page, left) {
  await page.waitForFunction(left => document.body.dataset.ownMessagesOnLeft === (left ? "1" : "0") &&
    ChatApp.currentSettings.ownMessagesOnLeft === left, left);
  if (await page.locator(alignment).count()) assert.equal(await page.isChecked(alignment),left);
}
async function toggle(page, left, touch = false) {
  const switchTrack = page.locator(alignment + " + .toggle-track");
  if (touch) await switchTrack.tap(); else await switchTrack.click();
  assert.equal(await page.evaluate(() => document.body.dataset.ownMessagesOnLeft),left ? "1" : "0");
  assert.equal(await page.isChecked(alignment),left);
  await page.waitForFunction(() => !ChatApp.settingsSaveTimer && !ChatApp.settingsSaveInFlight);
  assert.equal(backend.get(accountKey),left ? null : false);
}
async function geometry(page, left, touch) {
  await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const rows = await page.locator(messages).evaluateAll(nodes => nodes.map(node => {
    const rect = el => {
      if (!el || !el.getClientRects().length) return null;
      const {left,right,width,height} = el.getBoundingClientRect();
      return {left,right,width,height};
    };
    const child = selector => rect(node.querySelector(selector));
    return {own:node.classList.contains("own"),row:rect(node), avatar:child(".msg-avatar"),bubble:child(".bubble"),
      textWidth:node.querySelector(".bubble-text").clientWidth, preview:child(".reply-preview"), actions:child(".mobile-message-actions"),icon:child(".mobile-message-actions svg"),
      overflow:node.scrollWidth - node.clientWidth};
  }));
  assert.equal(rows.length,6);
  assert.equal(rows.filter(r => r.preview).length,2);
  for (const item of rows) {
    const {own,row,avatar,bubble,preview,actions,icon,overflow} = item;
    const right = own && !left;
    const report = JSON.stringify(item);
    assert(overflow <= 1,report);
    assert(right ? avatar.left >= bubble.right - 1 : avatar.right <= bubble.left + 1,report);
    if (preview) assert(right ? avatar.left >= preview.right - 1 : avatar.right <= preview.left + 1,report);
    if (!touch) { assert.equal(actions,null); continue; }
    assert(actions && actions.width >= 28 && actions.width < 36 && actions.height >= 32 && actions.height < 40,report);
    assert(icon.width < 19 && icon.height < 19,report);
    assert(actions.left >= row.left - 1 && actions.right <= row.right + 1,report);
    for (const content of [bubble,preview].filter(Boolean)) {
      assert(right ? actions.right <= content.left + 1 : actions.left >= content.right - 1,report);
    }
  }
  for (const i of [2,4]) assert.equal(rows[i].textWidth,rows[i+1].textWidth,JSON.stringify(rows.slice(i,i+2)));
}
async function actionsMenu(page) {
  for (const selector of [".own.has-reply",":not(.own).has-reply"]) {
    await page.locator(messages + selector + " .mobile-message-actions").tap();
    await page.waitForSelector("#msg-menu.open");
    const box = await page.locator("#msg-menu").boundingBox();
    assert(box.x >= -1 && box.x + box.width <= page.viewportSize().width + 1,JSON.stringify(box));
    await page.evaluate(() => ChatApp.closeMsgMenu(true));
  }
}

(async () => {
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome",headless:true});
  try {
    const desktop = await device(browser,1366,768);
    const phone = await device(browser,390,844,true);
    await login(desktop,"P1");
    await login(phone,"P1");
    for (const p of [desktop,phone]) {
      await applied(p,true);
      await geometry(p,true,p === phone);
      await p.fill("#msg-input","Draft wiTh mixed Case");
      await p.evaluate(() => window.originalRow = document.querySelector("#messages-inner > .own.has-reply"));
    }
    await actionsMenu(phone);
    assert.equal(backend.writes.filter(w => w.path === accountKey).length,0,"No migration write for existing users");
    await openPreferences(desktop);
    await openPreferences(phone);
    assert(await desktop.isChecked(alignment));
    const curve="#settings-curved-ui-on-cursor";
    const curveKey="users/P1/settings/curvedUIOnCursor";
    const curveState=async (p,expected,desktopMode=false)=>{
      await p.waitForFunction(({expected,desktopMode})=>{
        const body=document.body;
        const toggle=document.querySelector("#settings-curved-ui-on-cursor");
        return ChatApp.currentSettings.curvedUIOnCursor===expected &&
          body.dataset.curvedUiOnCursor===(expected?"1":"0") &&
          body.hasAttribute("data-monitor-view")===(expected&&desktopMode)&&(!toggle||toggle.checked===expected);
      },{expected,desktopMode});
    };
    const saved=async p=>p.waitForFunction(()=>!ChatApp.settingsSaveTimer&&!ChatApp.settingsSaveInFlight);
    for(const p of [desktop,phone]){
      const switchEl=p.getByRole("switch",{name:"Curved UI on Cursor",exact:true});
      assert.equal(await switchEl.count(),1);
      assert(await switchEl.isEnabled()&&await switchEl.isChecked());
      assert(await p.locator(curve).evaluate(el=>{
        const row=el.closest(".settings-toggle-card");
        return row.previousElementSibling.querySelector("#settings-own-messages-on-left")&&
          !!row.nextElementSibling.querySelector("#btn-typing-indicator-bar");
      }));
    }
    assert.equal(backend.get(curveKey),null);
    await desktop.locator(curve+" + .toggle-track").click();
    await curveState(desktop,false);
    await curveState(phone,false);
    await saved(desktop);
    assert.equal(backend.get(curveKey),false);
    assert(await desktop.isChecked(alignment));
    await closeModal(desktop);
    const depth=()=>desktop.evaluate(()=>{
      const css=s=>getComputedStyle(document.querySelector(s));
      return {flat:[".app>.card","#members-sidebar","#sidebar-nav-surface"].every(s=>
        new DOMMatrix(css(s).transform).isIdentity), glow:document.querySelector("#depth-reflection").classList.contains("lit"),
        points:new DOMMatrix(css("#depth-backdrop>i+i").transform).m41,
        light:new DOMMatrix(css("#depth-reflection").transform).m41};
    });
    await desktop.mouse.move(60,250);await desktop.waitForTimeout(530);
    const a=await depth();
    await desktop.mouse.move(1240,200);await desktop.waitForTimeout(530);
    const b=await depth();
    assert(a.flat&&b.flat&&a.glow&&b.glow&&a.points>0&&b.points<0&&b.light>a.light,JSON.stringify({a,b}));
    assert.equal(await desktop.inputValue("#msg-input"),"Draft wiTh mixed Case");
    await openPreferences(desktop);
    await desktop.fill("#settings-search-input","Curved UI on Cursor");
    await desktop.locator(curve+" + .toggle-track").waitFor({state:"visible"});
    await desktop.fill("#settings-search-input","");
    await desktop.click("#settings-tab-preferences");
    await phone.locator(curve+" + .toggle-track").tap();
    await saved(phone);
    await curveState(desktop,true,true);
    await curveState(phone,true);
    assert.equal(backend.get(curveKey),null);
    // Keep the curve off for reload and cached sign-in coverage below.
    await desktop.locator('label[for="settings-curved-ui-on-cursor"]').click();
    await saved(desktop);
    await curveState(desktop,false);
    await curveState(phone,false);
    console.log("PASS live curve setting, matched controls, default, search, flat layout, wallpaper and glow");

    // A delayed response from a previous switch must not undo the latest choice.
    await desktop.evaluate(() => {
      const original = window.__sharedDbRequest;
      window.__sharedDbRequest = request => {
        if (request.op === "update" && request.path === "users/P1/settings") {
          window.__sharedDbRequest = original;
          return new Promise(resolve => window.releaseAlignment = () => resolve(original(request)));
        }
        return original(request);
      };
    });
    await desktop.click(alignment + " + .toggle-track");
    await desktop.waitForFunction(() => typeof window.releaseAlignment === "function");
    await desktop.click(alignment + " + .toggle-track");
    await desktop.evaluate(() => window.releaseAlignment());
    await desktop.waitForFunction(() => !ChatApp.settingsSaveTimer && !ChatApp.settingsSaveInFlight);
    assert(await desktop.isChecked(alignment),"The second choice wins over a delayed first one");
    assert.equal(backend.get(accountKey),null);
    await applied(phone,true);
    await toggle(desktop,false);
    await applied(phone,false);
    assert.equal(backend.get("users/P1/settings/typingIndicatorMode"),"member-list");
    assert.equal(backend.get("users/P1/settings/autoScroll"),false);
    for (const p of [desktop,phone]) {
      await closeModal(p);
      await geometry(p,false,p === phone);
      assert.equal(await p.inputValue("#msg-input"),"Draft wiTh mixed Case");
      assert(await p.evaluate(() => window.originalRow === document.querySelector("#messages-inner > .own.has-reply")));
    }
    await actionsMenu(phone);
    await phone.setViewportSize({width:320,height:568});
    await geometry(phone,false,true);
    await actionsMenu(phone);
    console.log("PASS equal message widths, reply geometry, mirrored touch menus and draft retention");
    await desktop.reload();
    await enterRoom(desktop,"P1");
    await curveState(desktop,false);
    await applied(desktop,false);
    await geometry(desktop,false,false);
    await desktop.evaluate(() => { ChatApp.openTimeDisplayModal(); ChatApp.toggleTimeDisplayChat(); });
    await desktop.waitForFunction(() => document.body.dataset.companionChat === "1");
    await geometry(desktop,false,false);
    await openPreferences(phone);
    await toggle(phone,true,true);
    await applied(desktop,true);
    await geometry(desktop,true,false);
    await toggle(phone,false,true);
    await applied(desktop,false);
    await closeModal(phone);
    // Simulate a slow session check while the cached room is interactive.
    await desktop.addInitScript(() => {
      const original = window.__sharedDbRequest;
      window.__sharedDbRequest = async request => {
        if (request.op === "get" && request.path === "users/P1") {
          window.__sharedDbRequest = original;
          const snapshot = await original(request);
          await new Promise(resolve => window.allowLogin = resolve);
          return snapshot;
        }
        return original(request);
      };
    });
    await desktop.reload();
    await desktop.waitForFunction(() => ChatApp.currentUser?.code === "P1" && typeof window.allowLogin === "function");
    await applied(desktop,false);
    const before = backend.writes.filter(w => w.path.startsWith("users/P1/settings/")).length;
    await openPreferences(desktop);
    await desktop.locator(curve).press("Space");
    await curveState(desktop,true,true);
    await desktop.locator(alignment).press("Space");
    await applied(desktop,true);
    assert.equal(backend.writes.filter(w => w.path.startsWith("users/P1/settings/")).length,before);
    await desktop.evaluate(() => window.allowLogin());
    await curveState(phone,true);
    await desktop.waitForFunction(() => ChatApp.accountSettingsSync?.code === "P1");
    await applied(phone,true);
    await applied(desktop,true);
    await toggle(desktop,false);
    await applied(phone,false);
    await openPreferences(phone);
    await phone.locator(curve+" + .toggle-track").tap();
    await saved(phone);
    await curveState(desktop,false);
    assert.equal(backend.get(curveKey),false);
    await closeModal(phone);
    await phone.evaluate(() => ChatApp.logoutToLanding());
    await login(phone,"P2");
    await curveState(phone,true);
    await applied(phone,true);
    await geometry(phone,true,true);
    assert.equal(backend.get(accountKey),false);
    assert.equal(backend.get("users/P2/settings/ownMessagesOnLeft"),null);
    assert.deepEqual(errors,[]);
    assert.deepEqual(backend.deliveryErrors,[]);
    console.log("PASS account defaults, save, live sync, side chat, phone switch, reload and account isolation");
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

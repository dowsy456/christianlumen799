"use strict";
// Headless Chromium, local database, synthetic media. Large sizes below are
// metadata fixtures: this test fails on ANY automatic original-body request.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");
const firebase = require("../tests/firebase-mock.js");

async function check(browser, phone) {
  const context = await browser.newContext(phone ? {
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true,
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1"
  } : { viewport: { width: 1280, height: 900 } });
  const requests = [], errors = [];
  try {
    await context.addInitScript(firebase);
    await context.route(/^https?:\/\//, route => {
      if (route.request().url().includes("/objects/")) requests.push(route.request().url());
      return route.fulfill({ status: 200, contentType: "application/json", body: "null" });
    });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve(__dirname, "../index.html")).href);
    await page.waitForFunction(() => document.documentElement.dataset.appReady === "true");
    await page.fill("#login-email", "vincenzo.brogna@students.pittstonarea.com");
    await page.click("#btn-go-login");
    await page.fill("#login-code", "TEST-USER");
    await page.click("#btn-login");
    await page.waitForFunction(() => ChatApp.currentUser?.code === "TEST-USER");
    const metadata = await page.evaluate(async () => {
      const app = ChatApp;
      await app.openRoom("test", { quiet: true });
      app.closeToast(); app.closeMobileDrawers();
      const canvas = document.createElement("canvas");
      canvas.width = 480; canvas.height = 960;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#92cc48"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#1f628f"; ctx.fillRect(90, 260, 340, 600);
      const image = new File([await new Promise(resolve => canvas.toBlob(resolve))], "My.Photo.PNG", { type: "application/octet-stream" });
      window.__legacyPNG = canvas.toDataURL().split(",")[1];

      // A WebP VP8 keyframe in a tiny WebM container avoids timing or
      // hardware encoder dependencies in headless browser MediaRecorder.
      const raw = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", .82));
      const bytes = new Uint8Array(await raw.arrayBuffer());
      let vp8;
      for (let i = 12; i + 8 <= bytes.length;) {
        const length = new DataView(bytes.buffer).getUint32(i + 4, true);
        if (String.fromCharCode(...bytes.slice(i, i + 4)) === "VP8 ") { vp8 = bytes.slice(i + 8, i + 8 + length); break; }
        i += 8 + length + (length % 2);
      }
      if (!vp8) throw new Error("Missing Keyframe");
      const ebml = (id, ...parts) => {
        const data = new Blob(parts);
        if (data.size >= 16383) throw new Error("Unexpected Fixture Size");
        const header = Uint8Array.from(id.match(/../g), pair => parseInt(pair, 16));
        const length = Uint8Array.of(64 | (data.size >> 8), data.size & 255);
        return new Blob([header, length, data]);
      };
      const uint = (id, n) => ebml(id, n > 255 ? Uint8Array.of(n >> 8, n & 255) : Uint8Array.of(n));
      const header = ebml("1a45dfa3", ebml("4282", "webm"), uint("4287", 2), uint("4285", 2));
      const info = ebml("1549a966", ebml("4d80", "Test"), ebml("5741", "Test"));
      const shape = ebml("e0", uint("b0", canvas.width), uint("ba", canvas.height));
      const track = ebml("ae", uint("d7", 1), uint("73c5", 1), uint("83", 1), ebml("86", "V_VP8"), shape);
      const block = ebml("a3", Uint8Array.of(129, 0, 0, 128), vp8);
      const cluster = ebml("1f43b675", uint("e7", 0), block);
      const video = new File([header, ebml("18538067", info, ebml("1654ae6b", track), cluster)], "My.Movie.WebM");
      const preview = file => app.createUploadPreview(file, { kind: app.chatFileKind(file) });
      const [photo, movie] = await Promise.all([preview(image), preview(video)]);
      const file = (id, kind, name, size, uploadPreview = "") => ({
        kind, fileName: name, size, uploadPreview, provider: "b2-worker-v1",
        objectKey: "attachments/test/check/" + id, mimeType: app.getMediaMimeType({ name })
      });
      const files = [
        file("one", "image", image.name, 100 * 1024 * 1024, photo),
        file("two", "video", video.name, 2 * 1024 ** 3, movie),
        file("three", "code", "Raw.bin", 2 * 1024 ** 3),
        file("four", "audio", "Audio.mp3", 100 * 1024 * 1024),
        file("five", "image", "Older.JPG", 100 * 1024 * 1024, "https://example.invalid/danger"),
        file("six", "video", "Older.mp4", 2 * 1024 ** 3),
        file("seven", "image", "Malformed.PNG", 100 * 1024 * 1024, "data:image/jpeg;base64,YQ=="),
        file("eight", "video", "Malformed.mp4", 100 * 1024 * 1024, "data:image/jpeg;base64,YQ==")
      ];
      // Simulate an evicted sender file. No saved action should point at this URL.
      const stale = URL.createObjectURL(image);
      URL.revokeObjectURL(stale);
      app.attachmentURLCache.set(app.attachmentCacheKey(files[0]), { url: stale, usedAt: Date.now(), size: image.size });
      window.__thumbEvents = [];
      app.openMediaModal = (kind, source, options) => __thumbEvents.push({ kind, source, name: options.fileName, key: options.attachment.objectKey });
      app.downloadFileViaObjectURL = (source, name, file, onProgress) => {
        __thumbEvents.push({ kind: "download", source, name, key: file.objectKey });
        onProgress(42.25);
        return new Promise(resolve => { window.__finishThumbDownload = resolve; });
      };
      window.__playersBefore = app.chatAudioPlayers.size;
      const start = performance.now();
      const row = app.appendMessageRow({ userCode: "OTHER", _key: "still-test", createdAt: Date.now(), files });
      row.scrollIntoView();
      return {
        kinds: [image, video].map(f => [app.chatFileKind(f), app.getMediaMimeType(f)]),
        lengths: [photo.length, movie.length], valid: [photo, movie].every(app.isSafeUploadPreview),
        renderMs: +(performance.now() - start).toFixed(2)
      };
    });
    assert.deepEqual(metadata.kinds, [["image", "image/png"], ["video", "video/webm"]]);
    assert(metadata.valid && metadata.lengths.every(n => n > 0 && n <= 4096), JSON.stringify(metadata));
    const row = page.locator('[data-msgkey="still-test"]');
    const tile = index => row.locator(".att-item").nth(index);
    await tile(1).locator("img.att-video-poster").waitFor();
    await tile(6).locator("button.att-file").waitFor();
    await tile(7).locator("button.att-file").waitFor();
    assert.equal(await row.locator("video").count(), 0);
    assert.equal(await tile(2).locator("button").count(), 1, "one download control");
    assert.equal(await tile(4).locator("img").count(), 0, "unsafe remote thumbnail ignored");
    for (const index of [0, 1]) {
      const dimensions = await tile(index).locator("img").evaluate(el => {
        const { width, height } = el.getBoundingClientRect();
        return { width, height, opacity: getComputedStyle(el).opacity, source: el.src.startsWith("data:image/") };
      });
      assert(dimensions.source && dimensions.opacity === "1");
      assert(dimensions.height > 0 && dimensions.height <= 169 && Math.abs(dimensions.width / dimensions.height - .5) < .04, JSON.stringify(dimensions));
    }
    assert.deepEqual(requests, [], "reading chat fetched original bytes");
    await tile(0).locator("img").click();
    await tile(1).locator(".att-video-card").click();
    await tile(4).locator(".att-file").click();
    await tile(5).locator(".att-file").click();
    await tile(6).locator(".att-file").click();
    await tile(2).locator(".att-file").click();
    await tile(2).locator(".att-loading").waitFor();
    assert.equal(await tile(2).locator(".att-loading").textContent(), "Downloading 42.25%");
    assert.equal(await tile(2).locator(".att-file").isDisabled(), true);
    await page.evaluate(() => __finishThumbDownload());
    await tile(2).locator(".att-loading").waitFor({ state: "detached" });
    assert.equal(await tile(2).locator(".att-file").isEnabled(), true);
    await tile(0).locator(".att-dl").evaluate(el => el.click());
    await tile(0).locator(".att-loading").waitFor();
    assert.equal(await tile(0).locator(".att-loading").textContent(), "42.25%");
    assert.equal(await tile(0).locator(".att-loading").evaluate(el => el.scrollWidth <= el.clientWidth), true);
    await page.evaluate(() => __finishThumbDownload());
    const events = await page.evaluate(() => __thumbEvents);
    assert.deepEqual(events.map(e => [e.kind,e.name]), [
      ["image","My.Photo.PNG"], ["video","My.Movie.WebM"], ["image","Older.JPG"],
      ["video","Older.mp4"], ["image","Malformed.PNG"], ["download","Raw.bin"], ["download","My.Photo.PNG"]
    ]);
    assert(events.every(event => event.source.endsWith("/objects/" + event.key)), "original object URLs only");
    assert.equal(await row.evaluate(el => {
      ChatApp.releaseMessageMedia(el);
      return ChatApp.chatAudioPlayers.size === __playersBefore;
    }), true, "audio was released");
    // Older small photos still appear inline. A real delayed HTTP response
    // must not expose partial pixels, and repeat visits can use a tiny still.
    const bytes = Buffer.from(await page.evaluate(() => __legacyPNG), "base64");
    let finish;
    const blocked = new Promise(resolve => { finish = resolve; });
    let reads = 0;
    await page.route("**/objects/attachments/test/check/old", async route => {
      reads++;
      await blocked;
      await route.fulfill({ status: 200, body: bytes, contentType: "image/png", headers: { "Access-Control-Allow-Origin": "*" } });
    });
    await page.evaluate(size => {
      window.__oldPhoto = { fileName: "Old.PNG", kind: "code", size, provider: "b2-worker-v1", objectKey: "attachments/test/check/old" };
      window.__addPhoto = key => ChatApp.appendMessageRow({ _key: key, userCode: "OTHER", createdAt: Date.now(), files: [__oldPhoto] }).scrollIntoView();
      __addPhoto("legacy");
    }, bytes.length);
    const legacy = page.locator('[data-msgkey="legacy"] img.att-media');
    assert.equal(await legacy.evaluate(el => getComputedStyle(el).opacity), "0");
    finish();
    await page.waitForFunction(() => !!ChatApp.getMediaThumbnail(__oldPhoto));
    assert.equal(await legacy.evaluate(el => getComputedStyle(el).opacity), "1");
    await page.evaluate(() => __addPhoto("repeat"));
    assert.match(await page.locator('[data-msgkey="repeat"] img.att-media').getAttribute("src"), /^data:image\//);
    assert.equal(reads, 1);
    assert.deepEqual(errors, []);
    console.log(phone ? "Mobile" : "Desktop", metadata, "original requests before action:", requests.length);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome", headless: true });
  try { await check(browser, false); await check(browser, true); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

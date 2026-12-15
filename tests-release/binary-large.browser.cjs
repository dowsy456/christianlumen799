"use strict";
// node tests-release/binary-large.browser.cjs
// Set LARGE_DOWNLOAD=1 to also transfer exactly 2 GiB. Allow 10 GiB of free
// temporary disk space. The fixture uses loopback only and no cloud accounts.
const assert = require("node:assert/strict");
const { createHash, randomBytes } = require("node:crypto");
const fs = require("node:fs");
const fsp = fs.promises;
const http = require("node:http");
const path = require("node:path");
const { pipeline } = require("node:stream/promises");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, ".."), MiB = 1024 * 1024, partSize = 8 * MiB;
const objectKey = "attachments/room/message/0-test", ticket = "local-fixture";
const partsOrigin = "https://s3.fixture.backblazeb2.com";
const sha256 = () => createHash("sha256");
const elapsed = start => Math.round(performance.now() - start);

async function makeFile(file, size) {
  const full = sha256(), blocks = sha256();
  async function* generate() {
    for (let offset = 0; offset < size; offset += partSize) {
      const data = randomBytes(Math.min(partSize, size - offset));
      full.update(data);
      blocks.update(sha256().update(data).digest());
      yield data;
    }
  }
  await pipeline(generate(), fs.createWriteStream(file, { flags: "wx" }));
  return { hash: full.digest("hex"), blocks: blocks.digest("hex") };
}

async function storage(file, size) {
  const count = Math.ceil(size / partSize), receipts = new Map(), ranges = [], errors = [];
  await fsp.writeFile(file, "", { flags: "wx" });
  let completed = false, batchRequests = 0;
  const batch = first => {
    batchRequests++;
    return Array.from({ length: Math.min(8, count - first + 1) }, (_, i) => ({
      uploadURL: partsOrigin + "/part/" + (first + i)
    }));
  };
  const serve = async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "null");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Range");
    res.setHeader("Access-Control-Expose-Headers", "ETag, Content-Range, Content-Length");
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "OPTIONS") return res.writeHead(204).end();
    const json = data => res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify(data));
    if (req.method === "POST") {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        assert.ok(body.length < MiB, "Control messages must not contain the file");
      }
      const data = JSON.parse(body);
      if (req.url === "/sign") {
        assert.equal(data.path, "attachments/room/message/0");
        assert.equal(data.size, size);
        assert.ok(!data.fallback);
        assert.equal(data.partBatch, 8);
        return json({ objectKey, ticket, uploadId: ticket, partSize, partBatch: 8, batch: batch(1) });
      }
      if (req.url === "/part-sign") {
        assert.equal(data.ticket, ticket);
        assert.ok(Number.isInteger(data.partNumber) && data.partNumber >= 1 && data.partNumber <= count);
        assert.equal(data.partBatch, 8);
        return json({ batch: batch(data.partNumber) });
      }
      if (req.url === "/complete") {
        assert.equal(data.ticket, ticket);
        assert.equal(data.size, size);
        assert.equal(data.objectKey, objectKey);
        assert.equal(batchRequests, Math.ceil(count / 8));
        assert.equal(receipts.size, count);
        assert.deepEqual(data.parts, Array.from({ length: count }, (_, i) => ({
          partNumber: i + 1, etag: receipts.get(i + 1)
        })));
        assert.equal((await fsp.stat(file)).size, size);
        completed = true;
        return json({ complete: true });
      }
      if (req.url === "/abort" || req.url === "/delete") return json({});
    }
    if (req.method === "PUT" && /^\/part\/\d+$/.test(req.url)) {
      const n = Number(req.url.slice(6)), start = (n - 1) * partSize;
      assert.ok(n >= 1 && n <= count && !completed && !receipts.has(n));
      assert.equal(Number(req.headers["content-length"]), Math.min(partSize, size - start));
      await pipeline(req, fs.createWriteStream(file, { flags: "r+", start }));
      const etag = '"' + n.toString(16).padStart(32, "0") + '"';
      receipts.set(n, etag);
      return res.writeHead(200, { ETag: etag }).end();
    }
    if (req.method === "GET" && req.url === "/objects/" + objectKey) {
      assert.ok(completed, "Only committed bytes may be read");
      const match = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range || "");
      assert.ok(match, "A large download must use byte ranges");
      const start = Number(match[1]), end = Number(match[2]);
      assert.ok(start <= end && end < size);
      ranges.push([start, end]);
      res.writeHead(206, {
        "Content-Type": "application/octet-stream", "Accept-Ranges": "bytes",
        "Content-Range": "bytes " + start + "-" + end + "/" + size,
        "Content-Length": end - start + 1, ETag: '"committed"'
      });
      return pipeline(fs.createReadStream(file, { start, end }), res);
    }
    throw Error("Unexpected fixture request " + req.method + " " + req.url);
  };
  const server = http.createServer((req, res) => serve(req, res).catch(error => {
    errors.push(error);
    if (!res.headersSent) res.writeHead(400);
    res.end();
  }));
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  return { server, errors, ranges, origin: "http://127.0.0.1:" + server.address().port };
}

async function client(browser, harness, origin, limit) {
  const page = await browser.newPage({ acceptDownloads: true });
  await page.goto(pathToFileURL(harness).href);
  await page.evaluate(() => {
    window.ChatApp = { register() {}, showToast(message) { throw Error(JSON.stringify(message)); } };
  });
  for (const script of ["core/config", "media/binary-transfer", "media/uploads", "media/viewer"]) {
    await page.addScriptTag({ path: path.join(root, "js", script + ".js") });
  }
  await page.evaluate(({ origin, partsOrigin, limit }) => {
    ChatApp.applyFileUploadLimitMB(limit);
    ChatApp.fileUploadLimitLoaded = true;
    ChatApp.assertExternalStorageConfigured = () => origin;
    // Keep production plan validation, XHR, progress handling and Blob slicing.
    // Only substitute the destination before XHR opens a network connection.
    const open = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url, ...args) {
      const target = new URL(url);
      if (method !== "PUT" || target.origin !== partsOrigin) throw Error("Unexpected upload request");
      return open.call(this, method, origin + target.pathname, ...args);
    };
  }, { origin, partsOrigin, limit });
  return page;
}

async function run(browser, dir, mib) {
  const size = mib * MiB, filename = "Original " + mib + " MiB.bin";
  const source = path.join(dir, filename), saved = path.join(dir, "saved-" + mib);
  const harness = path.join(dir, "client-" + mib + ".html");
  const expected = await makeFile(source, size);
  const fixture = await storage(path.join(dir, "stored-" + mib), size);
  try {
    await fsp.writeFile(harness, '<!doctype html><meta http-equiv="Content-Security-Policy" content="connect-src ' +
      fixture.origin + '"><input type="file">');
    const sender = await client(browser, harness, fixture.origin, mib);
    await sender.locator("input").setInputFiles(source);
    const start = performance.now();
    const descriptor = await sender.evaluate(async () => {
      const file = document.querySelector("input").files[0];
      if (file.size !== ChatApp.CHAT_FILE_MAX_BYTES) throw Error("Incorrect configured limit");
      return ChatApp.uploadExternalBlob(file, { path: "attachments/room/message/0" });
    });
    const uploadMs = elapsed(start);
    assert.equal(descriptor.size, size);
    assert.equal(descriptor.sha256BlocksV1, expected.blocks);
    await sender.context().close();
    await fsp.unlink(source);
    // The receiver has a separate profile and only the published descriptor.
    const receiver = await client(browser, harness, fixture.origin, mib);
    const read = performance.now();
    const [download] = await Promise.all([
      receiver.waitForEvent("download", { timeout: 300000 }),
      receiver.evaluate(({ descriptor, filename }) => ChatApp.downloadFileViaObjectURL(
        ChatApp.getExternalBlobURL(descriptor), filename, descriptor), { descriptor, filename })
    ]);
    assert.match(download.url(), /^blob:null\//);
    assert.equal(download.suggestedFilename(), filename);
    await download.saveAs(saved);
    const downloadMs = elapsed(read);
    assert.equal(await download.failure(), null);
    await receiver.context().close();
    assert.equal((await fsp.stat(saved)).size, size);
    const hash = sha256();
    for await (const bytes of fs.createReadStream(saved)) hash.update(bytes);
    assert.equal(hash.digest("hex"), expected.hash);
    assert.ok(fixture.ranges.length >= 2);
    let next = 0;
    for (const [start, end] of fixture.ranges.sort((a, b) => a[0] - b[0])) {
      assert.equal(start, next, "No missing or duplicate ranges");
      next = end + 1;
    }
    assert.equal(next, size);
    assert.deepEqual(fixture.errors, []);
    console.log(JSON.stringify({ size, uploadMs, downloadMs, parts: Math.ceil(size / partSize),
      ranges: fixture.ranges.length, sha256: expected.hash, verified: true }));
  } catch (error) {
    throw fixture.errors[0] || error;
  } finally {
    fixture.server.closeAllConnections();
    await new Promise(resolve => fixture.server.close(resolve));
  }
}

(async () => {
  const dir = await fsp.mkdtemp(path.join(path.dirname(root), "binary-large-"));
  let browser;
  try {
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome", headless: true, downloadsPath: dir });
    await run(browser, dir, 100);
    if (process.env.LARGE_DOWNLOAD === "1") await run(browser, dir, 2048);
  } finally {
    await browser?.close();
    await fsp.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

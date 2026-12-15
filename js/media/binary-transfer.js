/* Bounded, byte-oriented reads shared by room attachments and HTML Hub. */
(function (App) {
  "use strict";
  const MiB = 1024 * 1024, blockBytes = 8 * MiB;
  const limited = () => Number(globalThis.navigator?.deviceMemory) <= 4 ||
    Number(globalThis.navigator?.hardwareConcurrency) <= 4 || !!globalThis.navigator?.connection?.saveData;
  const cancelled = () => Object.assign(new Error("Transfer Canceled"), {name:"AbortError"});
  const check = signal => { if (signal?.aborted) throw cancelled(); };
  const transient = () => Object.assign(new Error("Incomplete File Transfer"), {transient:true});

  // Cap concurrent I/O across all messages, edits and Hub tasks. Never queue
  // object contents, only functions that acquire a network slot when ready.
  function pool(limit) {
    let active = 0;
    const waiters = [];
    const wake = () => {
      while (active < limit && waiters.length) {
        active++;
        waiters.shift()();
      }
    };
    return async (fn, signal) => {
      check(signal);
      await new Promise((resolve, reject) => {
        const start = () => { signal?.removeEventListener("abort", abort); resolve(); };
        const abort = () => {
          const i = waiters.indexOf(start);
          if (i >= 0) waiters.splice(i, 1);
          reject(cancelled());
        };
        signal?.addEventListener("abort", abort, {once:true});
        waiters.push(start);
        wake();
      });
      try { check(signal); return await fn(); }
      finally { active--; wake(); }
    };
  }
  App.withUploadSlot = pool(limited() ? 2 : 5);
  const readSlot = pool(limited() ? 2 : 4);
  const hashSlot = pool(limited() ? 1 : 2);

  // The digest is SHA-256 over the ordered 32-byte SHA-256 block digests.
  // Its size is constant in the manifest. Only one 8 MiB slice per active
  // hash slot enters JS. File reads and native crypto overlap network I/O.
  App.newFileDigest = function (size) {
    if (!globalThis.crypto?.subtle) return null;
    const blocks = Math.max(1, Math.ceil(size / blockBytes));
    const digests = new Uint8Array(blocks * 32);
    let done = 0;
    return {
      async add(blob, start, signal) {
        if (start % blockBytes || start + blob.size > size) throw transient();
        for (let offset = 0; offset < blob.size || (!size && !offset); offset += blockBytes) {
          const pos = start + offset, length = Math.min(blockBytes, size - pos);
          if (blob.size - offset < length) throw transient();
          await hashSlot(async () => {
            const bytes = await blob.slice(offset, offset + length).arrayBuffer();
            if (bytes.byteLength !== length) throw transient();
            const hash = await crypto.subtle.digest("SHA-256", bytes);
            digests.set(new Uint8Array(hash), pos / blockBytes * 32);
          }, signal);
          done++;
        }
      },
      async finish() {
        if (done !== blocks) throw transient();
        const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", digests));
        return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
      }
    };
  };

  async function readPart(url, start, end, size, signal, retry) {
    const ctrl = new AbortController(), cancel = () => ctrl.abort();
    check(signal);
    signal.addEventListener("abort", cancel, {once:true});
    let timer = setTimeout(cancel, 60000);
    const range = end - start < size;
    try {
      const response = await fetch(url, {
        credentials:"omit", signal:ctrl.signal, cache:retry ? "reload" : "default",
        headers:range ? {Range:"bytes=" + start + "-" + (end - 1)} : {}
      });
      clearTimeout(timer);
      timer = setTimeout(cancel, 15 * 60 * 1000);
      if (!response.ok) {
        let detail;
        if (/application\/json/i.test(response.headers.get("Content-Type") || "")) {
          try { detail = await response.json(); } catch {}
        } else await response.body?.cancel();
        const error = App.createExternalFileError(response.status, detail, response.headers.get("Retry-After"));
        // A new object may still be propagating to this edge.
        if (response.status === 404 && retry < 2) { error.retryable = true; error.transient = true; }
        throw error;
      }
      const partial = response.status === 206;
      const expected = partial ? end - start : size;
      const length = response.headers.get("Content-Length");
      if ((partial && response.headers.get("Content-Range") !== "bytes " + start + "-" + (end-1) + "/" + size) ||
          (!partial && (response.status !== 200 || start !== 0)) || (length != null && Number(length) !== expected)) {
        await response.body?.cancel();
        throw transient();
      }
      const blob = await response.blob();
      if (blob.size !== expected) throw transient();
      return {blob, tag:response.headers.get("ETag")};
    } catch (error) {
      if (signal.aborted) throw cancelled();
      if (ctrl.signal.aborted || error?.name === "TypeError") throw transient();
      throw error;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener("abort", cancel);
    }
  }

  async function readObject(record, url, options, reload) {
    const size = record.size, digest = record.sha256BlocksV1 ? App.newFileDigest(size) : null;
    // Ask for a modest range first. If the origin ignores it and sends a
    // complete 200, use those exact bytes once, without concurrent duplicates.
    const step = (limited() ? 16 : 32) * MiB;
    const parts = [], controller = new AbortController(), signal = controller.signal;
    const stop = () => controller.abort();
    check(options.signal);
    options.signal?.addEventListener("abort", stop, {once:true});
    let next = 0, received = 0, tag = "", failure;
    const read = async index => {
      const start = index * step, end = Math.min(size, start + step);
      const result = await App.retryDesktopFileTransfer(
        attempt => readSlot(() => readPart(url, start, end, size, signal, reload || attempt), signal),
        signal, {backupConsistency:true});
      if (tag && result.tag && tag !== result.tag) throw transient();
      tag ||= result.tag;
      parts[index] = result.blob;
      await digest?.add(result.blob, start, signal);
      received += result.blob.size;
      try { options.onProgress?.(Math.min(99.99, received * 100 / Math.max(1, size))); } catch {}
    };
    try {
      await read(next++);
      if (received < size) {
        const worker = async () => {
          while (!failure && next * step < size) {
            try { await read(next++); }
            catch (error) { failure ||= error; stop(); }
          }
        };
        await Promise.all(Array.from({length:limited() ? 2 : 3}, worker));
        if (failure) throw failure;
      }
      check(signal);
      if (received !== size || (digest && await digest.finish() !== record.sha256BlocksV1)) {
        throw Object.assign(new Error("File Integrity Check Failed"), {code:"FILE_INTEGRITY"});
      }
      const type = record.mimeType || parts[0].type || "application/octet-stream";
      const blob = parts.length === 1 ? parts[0].slice(0,size,type) : new Blob(parts,{type});
      check(signal);
      try { options.onProgress?.(100); } catch {}
      return blob;
    } finally { options.signal?.removeEventListener("abort", stop); }
  }

  // Long plain-text previews page in additional bytes only on scroll.
  // Downloads always take the full integrity-checked path below.
  App.fetchExternalSlice = async function (record, start, end, signal) {
    const url = App.getExternalBlobURL(record);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start >= end || end > record.size) throw transient();
    const result = await App.retryDesktopFileTransfer(
      attempt => readSlot(() => readPart(url, start, end, record.size, signal, attempt), signal),
      signal, {backupConsistency:true});
    return result.blob;
  };
  App.fetchExternalBlob = async function (record, options = {}) {
    const url = App.getExternalBlobURL(record);
    try { return await readObject(record, url, options, false); }
    catch (error) {
      if (options.signal?.aborted || error.code !== "FILE_INTEGRITY") throw error;
      return readObject(record, url, options, true);
    }
  };
  App.register("media/binary-transfer", function () {});
})(globalThis.ChatApp);

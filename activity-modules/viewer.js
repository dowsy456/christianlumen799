/* activities/viewer: methods register before ordered initialization. */
(function (App) {
  "use strict";
App.destroyGamesFrame = function ({
  preserve = false
} = {}) {
  const frame = App.$("games-frame");
  if (frame) {
    const parked = preserve && App.parkCurrentGamesFrame();
    if (parked) {
      return;
    }
    App.resetGamesFrameInput(frame);
    try {
      App.revokeGamesFrameBlobURL(frame);
      frame.removeAttribute("data-games-parked");
      frame.removeAttribute("data-games-parked-key");
      frame.removeAttribute("srcdoc");
      frame.src = "about:blank";
      frame.contentWindow?.stop?.();
      frame.contentWindow?.location?.replace?.("about:blank");
    } catch {}
    try {
      frame.remove();
    } catch {}
  }
  const body = App.$("games-stage-body");
  if (body) {
    try {
      Array.from(body.children).forEach(child => { if (child.id !== "merge-party-paused-frame") child.remove(); });
    } catch {}
    body.classList.remove("game-mode");
  }
};
App.syncGamesStageFullscreenButton = function () {
  const btn = App.$("games-stage-fullscreen");
  const frame = App.$("games-frame");
  if (!btn) {
    return;
  }
  if (!App.gamesStageLoaded || !frame) {
    btn.style.display = "none";
    btn.textContent = "Fullscreen";
    return;
  }
  btn.style.display = "";
  btn.textContent = document.fullscreenElement === frame ? "Exit Fullscreen" : "Fullscreen";
};
App.requestGamesStageFullscreen = async function () {
  const frame = App.$("games-frame");
  if (!App.gamesStageLoaded || !frame) return;
  try {
    if (document.fullscreenElement === frame) {
      await document.exitFullscreen?.();
    } else {
      await frame.requestFullscreen?.();
    }
  } catch {}
  App.syncGamesStageFullscreenButton();
};
App.closeGamesStage = async function ({
  preserve = false
} = {}) {
  if (App.gamesStageClosingPromise) return App.gamesStageClosingPromise;
  App.gamesStageSuppressOverlayCloseUntil = Date.now() + 250;
  const overlay = App.$("games-stage-overlay");
  if (overlay) overlay.classList.remove("open");
  if (!App.selectedGame?.__openingTab) App.selectedGame?.__htmlLoadController?.abort();
  const gameToClose = App.selectedGame ? {
    ...App.selectedGame
  } : null;
  // A networked Bopl match cannot be paused, even by legacy window controls.
  if (gameToClose?.roomActivityId === App.ROOM_ACTIVITY_BOPL_ROYALE) preserve = false;
  App.gamesStageClosingPromise = (async () => {
    if (document.fullscreenElement === App.$("games-frame")) {
      try {
        await document.exitFullscreen?.();
      } catch {}
    }
    if (!preserve && gameToClose?.roomActivityId === App.ROOM_ACTIVITY_BOPL_ROYALE) {
      const controller = App.$("games-frame")?.contentWindow?.__boplRoyale;
      try {
        controller?.resetInput?.();
      } catch {}
      if (controller?.leaveActivity) {
        try {
          await Promise.race([Promise.resolve(controller.leaveActivity()), new Promise(resolve => setTimeout(resolve, 5000))]);
        } catch {}
      }
      await App.releaseBoplRoyaleRoomActivity(gameToClose);
      try {
        delete window.__boplRoyaleLaunchConfig;
      } catch {}
    }
    const mergeParked = preserve && App.parkMergePartyFrame?.(gameToClose);
    if (gameToClose?.roomActivityId === App.ROOM_ACTIVITY_MERGE_PARTY) {
      const controller = App.$("games-frame")?.contentWindow?.__mergeParty;
      if (!mergeParked && controller?.leaveActivity) {
        try {
          await Promise.race([Promise.resolve(controller.leaveActivity()), new Promise(resolve => setTimeout(resolve, 1400))]);
        } catch {}
      }
      await App.releaseMergePartyRoomActivity(gameToClose);
      try {
        delete window.__mergePartyLaunchConfig;
      } catch {}
    }
    if (mergeParked) {
      App.destroyGamesFrame();
    } else if (preserve && !gameToClose?.roomActivityId) {
      App.destroyGamesFrame({
        preserve: true
      });
    } else {
      App.forgetParkedGamesFrame(gameToClose);
      App.destroyGamesFrame();
    }
    App.gamesStageOpen = false;
    App.gamesStageLoaded = false;
    App.gamesStageMaximized = false;
    App.gamesWindowRect = null;
    App.gamesWindowRectBeforeMaximize = null;
    App.selectedGame = null;
    App.leaveRoomActivityMode?.();
    await App.syncMyHtmlActivityPresence();
    await App.syncMyRoomActivityPresence();
    App.syncGamesStageFullscreenButton();
    App.syncHtmlHubSidebarButton();
  })();
  try {
    await App.gamesStageClosingPromise;
  } finally {
    App.gamesStageClosingPromise = null;
  }
};
App.syncHubTabControl = function (game) {
  const button = App.$("games-stage-open-tab");
  if (!button || !game || game !== App.selectedGame) return;
  const android = globalThis.ChatAppNativeInfo?.platform === "android";
  const available = !android || !!(game.hubId && game.hubSchemaVersion >= 4 &&
    App.openAndroidHubTab && (!game.hubDescriptorChecked || game.hubDescriptor));
  button.style.display = game.roomActivityId || !available ? "none" : "";
  button.disabled = !!button.pendingGame || (android && !game.hubDescriptor);
};
App.renderGamesStage = async function (forceReloadFrame = false) {
  if (!App.gamesStageOpen) return;
  const body = App.$("games-stage-body");
  if (!body) return;
  const btnFullscreen = App.$("games-stage-fullscreen");
  const btnOpen = App.$("games-stage-open-tab");
  const btnLoad = App.$("games-stage-load");
  const btnReload = App.$("games-stage-reload");
  const title = App.$("games-stage-title");
  if (!App.selectedGame) {
    App.closeGamesStage();
    return;
  }
  if (title) title.textContent = App.selectedGame.label || "HTML";
  if (btnFullscreen) btnFullscreen.style.display = App.gamesStageLoaded ? "" : "none";
  if (btnLoad) btnLoad.style.display = App.gamesStageLoaded ? "none" : "";
  if (btnReload) btnReload.style.display = App.gamesStageLoaded ? "" : "none";
  for (const button of [btnOpen, btnLoad, btnReload]) {
    if (button?.pendingGame && button.pendingGame !== App.selectedGame) {
      button.disabled = false;
      button.textContent = button.actionLabel;
      delete button.pendingGame;
    }
  }
  App.syncHubTabControl(App.selectedGame);
  App.ensureGamesWindowRect();
  App.applyGamesWindowRect();
  App.updateGamesWindowChrome();
  if (!App.gamesStageLoaded) {
    App.destroyGamesFrame();
    body.classList.remove("game-mode");
    body.insertAdjacentHTML("beforeend", `
      <div class="games-stage-splash">
        <div class="games-stage-splash-card">
          <div class="games-stage-splash-title">${App.escapeHtml(App.selectedGame.label || "HTML")}</div>
        </div>
    `);
    return;
  }
  body.classList.add("game-mode");
  let frame = null;
  if (!forceReloadFrame) {
    frame = App.restoreMergePartyFrame?.(App.selectedGame) || App.takeParkedGamesFrame(App.selectedGame) || App.$("games-frame");
  }
  if (!frame || forceReloadFrame) {
    App.forgetParkedGamesFrame(App.selectedGame);
    App.destroyGamesFrame();
    body.classList.add("game-mode");
    const game = App.selectedGame;
    // The two packaged room activities also set __upload. They require the
    // existing same-origin launch configuration and their direct controllers.
    if (!game.roomActivityId && (game.hubId || game.__upload)) {
      const prepared = await prepareHubPage(game);
      if (game !== App.selectedGame || !App.gamesStageOpen || App.gamesStageClosingPromise) return;
      mountHubPage(body, game, prepared);
    } else {
      body.insertAdjacentHTML("beforeend", `<iframe class="games-frame" id="games-frame" title="${App.escapeAttr(game.label || "Activity")}" src="about:blank" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-pointer-lock allow-popups" allow="fullscreen" allowfullscreen></iframe>`);
      frame = App.$("games-frame");
      await App.writeHtmlIntoIframeSameOrigin(frame, game.html, !!game.__upload);
    }
  }
  if (App.selectedGame?.roomActivityId) App.syncActivityChatLayout?.();
};
App.openGameInNewTab = async function (game) {
  // Reserve the tab on the original click. Waiting for storage first loses
  // transient user activation, especially on phones and slow connections.
  if (!game || game.roomActivityId) return false;
  if (globalThis.ChatAppNativeInfo?.platform === "android") {
    if (game !== App.selectedGame || !game.hubDescriptor) return false;
    const issued = App.openAndroidHubTab?.(game.hubDescriptor, game.label);
    if (!issued) App.showToast({title:"Could Not Open HTML File", duration:2600});
    return !!issued;
  }
  let popup;
  try { popup = window.open("about:blank", "_blank"); } catch {}
  if (!popup || popup === window) {
    App.showToast({ title: "Pop-Up Blocked", duration: 2600 });
    return false;
  }
  const account = App.currentUser?.code;
  let doc;
  game.__openingTab = true;
  try {
    popup.opener = null;
    doc = popup.document;
    doc.title = game.label || "HTML";
    doc.body.style.cssText = "margin:0;display:grid;place-items:center;height:100dvh;background:#11171e;color:white;font:14px system-ui";
    doc.body.textContent = "Loading…";
    const loaded = await App.ensureHtmlHubGameLoaded(game);
    if (popup.closed || popup.document !== doc) return false;
    if (!loaded || account !== App.currentUser?.code) throw new Error("HTML Unavailable");
    const page = await prepareHubPage(loaded);
    if (popup.closed || popup.document !== doc) return false;
    if (account !== App.currentUser?.code) throw new Error("Account Changed");
    doc.body.textContent = "";
    const frame = mountHubPage(doc.body, loaded, page);
    popup.addEventListener("pagehide", () => App.revokeGamesFrameBlobURL(frame), {once:true});
    App.trackHtmlActivityPopup?.(popup, loaded);
    return true;
  } catch {
    try { if (!popup.closed && popup.document === doc) popup.close(); } catch {}
    if (account === App.currentUser?.code) App.showToast({title:"Could Not Open HTML File", duration:2600});
    return false;
  } finally { delete game.__openingTab; }
};
App.escapeAttr = function (s) {
  return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
};
// Sandboxed pages cannot use the app's Storage objects. Give ordinary HTML
// games their own small save area instead. The frame never chooses an app key
// or receives the parent document's storage or account information.
function installPageStorage(entries) {
  for (const name of ["localStorage", "sessionStorage"]) {
    const values = Object.create(null);
    if (name === "localStorage") for (const [key, value] of entries) values[key] = value;
    let pending = false;
    function save() {
      if (pending || name !== "localStorage") return;
      pending = true;
      queueMicrotask(() => {
        pending = false;
        parent.postMessage({type:"chat-hub-save", entries:JSON.stringify(Object.entries(values))}, "*");
      });
    }
    const methods = {
      get length() { return Object.keys(values).length; },
      getItem(key) { return values[key] ?? null; },
      key(index) { return Object.keys(values)[index] ?? null; },
      setItem(key, value) { values[key] = String(value); save(); },
      removeItem(key) { delete values[key]; save(); },
      clear() { for (const key of Object.keys(values)) delete values[key]; save(); }
    };
    const store = new Proxy(values, {
      get: (_, key) => Object.hasOwn(methods, key) ? methods[key] : values[key],
      set: (_, key, value) => { methods.setItem(key, value); return true; },
      deleteProperty: (_, key) => { methods.removeItem(key); return true; }
    });
    Object.defineProperty(window, name, {configurable:true, value:store});
  }
}
function pageStorageKey(game) {
  return game.hubId && App.currentUser?.code ? "chatapp.hub.v1." + JSON.stringify([App.currentUser.code, game.hubId]) : "";
}
function validSave(value) {
  if (typeof value !== "string" || value.length > 262144) return false;
  try {
    const entries = JSON.parse(value);
    return Array.isArray(entries) && entries.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(v => typeof v === "string"));
  } catch { return false; }
}
function pageStorageScript(game) {
  const key = pageStorageKey(game);
  let data;
  try { if (key) data = localStorage.getItem(key); } catch {}
  // Only a validated array of string pairs enters the document. Escape all
  // non-ASCII units for older document encodings and all tag delimiters.
  const seed = validSave(data) ? data.replace(/[<>\u007f-\uffff]/g, ch => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0")) : "[]";
  return "<script>(" + installPageStorage.toString() + ")(" + seed + ");<\/script>";
}
// Read only the prologue. Using a one-character-per-byte view for ASCII-
// compatible documents keeps offsets valid even in a multibyte comment.
// The browser parses the actual source. Never defer, wrap, or search/replace
// the author's scripts (including JSON, import maps and parser-time globals).
async function prepareHubPage(game) {
  const file = game.html instanceof Blob ? game.html : new Blob([String(game.html || "")]);
  const bytes = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
  const little = bytes[0] === 255 && bytes[1] === 254;
  const wide = little || bytes[0] === 254 && bytes[1] === 255;
  const bom = wide ? 2 : bytes[0] === 239 && bytes[1] === 187 && bytes[2] === 191 ? 3 : 0;
  const head = new TextDecoder(wide ? little ? "utf-16le" : "utf-16be" : "windows-1252").decode(bytes.subarray(bom));
  // Respect quoted '>' characters, optional tags, comments and HTML fragments.
  const prefix = /^\s*(?:<!--[\s\S]*?-->\s*)*(?:<!doctype\s+html\b(?:[^>"']|"[^"]*"|'[^']*')*>\s*)?(?:<html(?=[\s>])(?:[^>"']|"[^"]*"|'[^']*')*>\s*)?(?:<head(?=[\s>])(?:[^>"']|"[^"]*"|'[^']*')*>)?/i.exec(head)[0];
  const offset = bom + prefix.length * (wide ? 2 : 1);
  const base = (document.baseURI || location.href).split("#")[0];
  const baseTag = /<base(?=[\s>])/i.test(head) ? "" : `<base href="${App.escapeAttr(base)}">`;
  let charset = wide ? little ? "utf-16le" : "utf-16be" : "utf-8";
  if (!bom) {
    const declared = head.slice(0, 1024).match(/<meta\s[^>]*\bcharset\s*=\s*["']?([\w.-]+)/i)?.[1];
    if (declared) try { charset = new TextDecoder(declared).encoding; } catch {}
  }
  const setup = baseTag + pageStorageScript(game) + (App.callSandboxAudioScript?.() || "") + App.getGamesStageLifecycleScript();
  let insert = setup;
  if (wide) {
    insert = new Uint8Array(setup.length * 2);
    const view = new DataView(insert.buffer);
    for (let i = 0; i < setup.length; i++) view.setUint16(i * 2, setup.charCodeAt(i), little);
  }
  return new Blob([file.slice(0, offset), insert, file.slice(offset)], {type:`text/html;charset=${charset}`});
}
function mountHubPage(body, game, blob) {
  const doc = body.ownerDocument;
  const frame = doc.createElement("iframe");
  frame.title = game.label || "HTML";
  frame.setAttribute("data-hub-frame", "");
  frame.setAttribute("sandbox", "allow-scripts allow-forms allow-modals allow-pointer-lock allow-popups allow-downloads");
  frame.allow = "fullscreen";
  frame.allowFullscreen = true;
  if (doc === document) {
    frame.id = "games-frame";
    frame.className = "games-frame";
  } else {
    frame.style.cssText = "display:block;position:fixed;inset:0;border:0;width:100%;height:100%;background:white";
  }
  // Make the tab itself own the URL so it can finish parsing independently.
  const url = doc.defaultView.URL.createObjectURL(blob);
  frame.setAttribute("data-games-blob-url", url);
  frame.addEventListener("load", () => {
    if (frame.hasAttribute("data-games-parked")) App.pauseGamesFrameMedia(frame);
  });
  const key = pageStorageKey(game);
  if (key) {
    const receive = event => {
      if (event.source !== frame.contentWindow || event.origin !== "null" || event.data?.type !== "chat-hub-save") return;
      const data = event.data.entries;
      try { if (validSave(data)) localStorage.setItem(key, data); } catch {}
    };
    doc.defaultView.addEventListener("message", receive);
    frame.stopHubStorage = () => doc.defaultView?.removeEventListener("message", receive);
  }
  // The audio receiver accepts a one-way port only from its own parent.
  // In a separate tab that parent is the blank popup, not the Chat App tab.
  let audioFrame = frame;
  if (doc !== document && globalThis.chatDesktopCapture && App.callShareSandboxAudio) {
    const relay = doc.createElement("script");
    relay.textContent = "window.sendHubAudioPort = (frame, port) => frame.contentWindow.postMessage('chat-preview-audio', '*', [port]);";
    doc.head.appendChild(relay);
    relay.remove();
    audioFrame = {
      addEventListener: frame.addEventListener.bind(frame),
      removeEventListener: frame.removeEventListener.bind(frame),
      contentWindow: {postMessage: (_message, _target, [port]) => doc.defaultView?.sendHubAudioPort?.(frame, port)}
    };
  }
  frame.stopHubAudio = App.callShareSandboxAudio?.(audioFrame);
  frame.src = url;
  body.appendChild(frame);
  return frame;
}
App.injectIntoHead = function (html, snippet) {
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + snippet);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, m => m + "<head>" + snippet + "</head>");
  return "<head>" + snippet + "</head>" + html;
};
App.getGamesStageLifecycleScript = function () {
  return `<script>
(() => {
  if (window.__gamesStageLifecycle) return;

  const nativeRAF = typeof window.requestAnimationFrame === "function"
    ? window.requestAnimationFrame.bind(window)
    : null;
  const nativeCAF = typeof window.cancelAnimationFrame === "function"
    ? window.cancelAnimationFrame.bind(window)
    : null;

  let paused = false;
  let nextRafId = 1;
  const rafCallbacks = new Map();
  const rafNativeIds = new Map();
  const audioContexts = new Set();

  function scheduleRaf(id){
    if (!nativeRAF || !rafCallbacks.has(id)) return;
    const cb = rafCallbacks.get(id);
    const nativeId = nativeRAF((ts) => {
      if (!rafCallbacks.has(id)) return;
      if (paused){
        rafNativeIds.set(id, 0);
        return;
      }
      rafNativeIds.delete(id);
      rafCallbacks.delete(id);
      try{ cb(ts); }catch(err){ setTimeout(() => { throw err; }, 0); }
    });
    rafNativeIds.set(id, nativeId);
  }

  if (nativeRAF && nativeCAF){
    window.requestAnimationFrame = function(cb){
      const id = nextRafId++;
      rafCallbacks.set(id, cb);
      scheduleRaf(id);
      return id;
    };
    window.cancelAnimationFrame = function(id){
      const nativeId = rafNativeIds.get(id);
      if (nativeId) nativeCAF(nativeId);
      rafNativeIds.delete(id);
      rafCallbacks.delete(id);
    };
  }

  function trackAudioContext(ctx){
    if (ctx && typeof ctx === "object") audioContexts.add(ctx);
    return ctx;
  }

  function wrapAudioContext(name){
    const NativeCtor = window[name];
    if (typeof NativeCtor !== "function") return;

    function WrappedAudioContext(...args){
      return trackAudioContext(Reflect.construct(NativeCtor, args, WrappedAudioContext));
    }

    WrappedAudioContext.prototype = NativeCtor.prototype;
    Object.setPrototypeOf(WrappedAudioContext, NativeCtor);
    window[name] = WrappedAudioContext;
  }

  wrapAudioContext("AudioContext");
  wrapAudioContext("webkitAudioContext");

  window.__gamesStageLifecycle = {
    pause(){
      paused = true;
      try{ document.documentElement.dataset.gamesStagePaused = "1"; }catch{}
      audioContexts.forEach((ctx) => {
        try{
          const shouldResume = ctx.state === "running";
          ctx.__gamesStageResumeOnRestore = shouldResume ? "1" : "";
          if (shouldResume) ctx.suspend?.();
        }catch{}
      });
    },
    resume(){
      paused = false;
      try{ delete document.documentElement.dataset.gamesStagePaused; }catch{}
      rafCallbacks.forEach((_, id) => {
        if (!rafNativeIds.get(id)) scheduleRaf(id);
      });
      audioContexts.forEach((ctx) => {
        try{
          if (ctx.__gamesStageResumeOnRestore === "1"){
            ctx.__gamesStageResumeOnRestore = "";
            if (ctx.state !== "closed") ctx.resume?.();
          }
        }catch{}
      });
    },
    clear(){
      paused = false;
      try{ delete document.documentElement.dataset.gamesStagePaused; }catch{}
      if (nativeCAF){
        rafNativeIds.forEach((nativeId) => {
          if (nativeId) nativeCAF(nativeId);
        });
      }
      rafNativeIds.clear();
      rafCallbacks.clear();
      audioContexts.forEach((ctx) => {
        try{ ctx.__gamesStageResumeOnRestore = ""; }catch{}
      });
    }
  };
  window.addEventListener("message", event => {
    if (event.source !== parent || parent === window || event.data?.type !== "chat-hub-lifecycle") return;
    const action = event.data.action;
    if (action !== "pause" && action !== "resume") return;
    window.__gamesStageLifecycle[action]();
    for (const media of document.querySelectorAll("audio,video")) {
      if (action === "pause" && !media.paused && !media.ended) {
        media.dataset.gamesResumeOnRestore = "1";
        media.pause();
      } else if (action === "resume" && media.dataset.gamesResumeOnRestore === "1") {
        delete media.dataset.gamesResumeOnRestore;
        media.play()?.catch?.(() => {});
      }
    }
  });
})();
</script>`;
};
App.patchUploadedHtmlToSameOrigin = function (html, sharePlayback = false) {
  // The SVG launcher supplies the real app base inside its srcdoc frame.
  const baseHref = (document.baseURI || location.href).split("#")[0];
  let out = String(html || "");
  const baseTag = /<base\b/i.test(out) ? "" : `<base href="${App.escapeAttr(baseHref)}">`;
  const playback = sharePlayback && globalThis.chatDesktopCapture
    ? '<script>try{(window.parent===window?window.opener:window.parent)?.ChatApp?.callInstallHubPlayback?.(window)}catch{}<\/script>'
    : '';
  const setup = baseTag + playback + App.getGamesStageLifecycleScript();
  out = out.replace(/(<script\b[^>]*\bsrc\s*=\s*["'])([^"']*build\/three(?:\.min)?\.js)(["'][^>]*>\s*<\/script>)/gi, `$1https://unpkg.com/three@0.149.0/build/three.min.js$3`);

  // Fast path: for large HTML, avoid heavy regex work that can stall/crash the UI.
  if (out.length > 300000) {
    return App.injectIntoHead(out, setup);
  }
  out = out.replace(/<head\b[^>]*>([\s\S]*?)<\/head>/i, (full, headContent) => {
    let nextHead = String(headContent || "");

    // Defer external scripts (cheap regex, avoids catastrophic backtracking).
    nextHead = nextHead.replace(/<script\b([^>]*?)\bsrc=(["'][^"']+["'])([^>]*)>\s*<\/script>/gi, (m, beforeSrc, srcValue, afterSrc) => {
      const attrs = `${beforeSrc}src=${srcValue}${afterSrc}`;
      if (/\bdefer\b/i.test(attrs)) return m;
      if (/\basync\b/i.test(attrs)) return m;
      if (/\btype\s*=\s*["']module["']/i.test(attrs)) return m;
      return `<script${beforeSrc}src=${srcValue}${afterSrc} defer></script>`;
    });

    // Wrap inline scripts to run after DOMContentLoaded (skip module/ld+json).
    nextHead = nextHead.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (m, attrs, code) => {
      const a = String(attrs || "");
      if (/\bsrc\s*=/i.test(a)) return m;
      if (/\btype\s*=\s*["'](?:module|application\/ld\+json)["']/i.test(a)) return m;
      const c = String(code || "");
      if (!c.trim()) return m;
      return `<script${a}>
document.addEventListener("DOMContentLoaded", () => {
${c}
}, { once:true });
</script>`;
    });
    return full.replace(headContent, nextHead);
  });
  out = App.injectIntoHead(out, setup);
  return out;
};
App.revokeGamesFrameBlobURL = function (frame) {
  if (!frame) return;
  frame.stopHubAudio?.();
  delete frame.stopHubAudio;
  frame.stopHubStorage?.();
  delete frame.stopHubStorage;
  const url = frame.getAttribute("data-games-blob-url");
  if (url && url.startsWith("blob:")) {
    try {
      (frame.ownerDocument?.defaultView?.URL || URL).revokeObjectURL(url);
    } catch {}
  }
  frame.removeAttribute("data-games-blob-url");
};
App.writeHtmlIntoIframeSameOrigin = async function (iframe, html, sharePlayback = false) {
  if (!iframe) return;
  App.revokeGamesFrameBlobURL(iframe);
  const patched = App.patchUploadedHtmlToSameOrigin(html || "", sharePlayback);

  // Let the UI paint "Loading..." before we hand a big document to the iframe.
  await App.sleep();
  const useSrcdocDirectly = location.protocol === "file:" || location.origin === "null";
  if (useSrcdocDirectly) {
    try {
      iframe.removeAttribute("srcdoc");
      iframe.srcdoc = patched;
      return;
    } catch {}
  }
  try {
    const blob = new Blob([patched], {
      type: "text/html;charset=utf-8"
    });
    const url = URL.createObjectURL(blob);
    iframe.setAttribute("data-games-blob-url", url);
    try {
      iframe.removeAttribute("srcdoc");
    } catch {}
    iframe.src = url;
  } catch {
    try {
      iframe.removeAttribute("srcdoc");
      iframe.srcdoc = patched;
    } catch {
      try {
        const doc = iframe.contentDocument || iframe.contentWindow.document;
        doc.open();
        doc.write(patched);
        doc.close();
      } catch {}
    }
  }
};

App.register("activities/viewer", function initializeFeature() {
App.syncHtmlHubSidebarButton();
});
})(globalThis.ChatApp);

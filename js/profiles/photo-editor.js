/* profiles/photo-editor: methods register before ordered initialization. */
(function (App) {
  "use strict";
App.clipSizePx = function () {
  const r = App.pfpClip.getBoundingClientRect();
  return Math.max(1, Math.round(r.width || 84));
};
App.packTransformForStorage = function () {
  const size = App.clipSizePx();
  return {
    unit: "rel",
    scale: App.pfpState.scale,
    x: (App.pfpState.x || 0) / size,
    y: (App.pfpState.y || 0) / size
  };
};
App.normalizeTransformToRel = function (t, legacySizePx = 84) {
  if (!t) return {
    unit: "rel",
    scale: 1,
    x: 0,
    y: 0
  };
  if (t.unit === "rel") return {
    unit: "rel",
    scale: Number(t.scale) || 1,
    x: Number(t.x) || 0,
    y: Number(t.y) || 0
  };
  // Legacy: pixel offsets were saved from the editor surface that created them.
  const assumed = Math.max(1, Number(legacySizePx) || 84);
  return {
    unit: "rel",
    scale: Number(t.scale) || 1,
    x: (Number(t.x) || 0) / assumed,
    y: (Number(t.y) || 0) / assumed
  };
};
App.transformToPixels = function (t, sizePx, legacySizePx = 84) {
  const size = Math.max(1, Number(sizePx) || 1);
  const tr = App.normalizeTransformToRel(t, legacySizePx);
  return {
    scale: tr.scale,
    x: tr.x * size,
    y: tr.y * size,
    unit: "px"
  };
};
App.applyPfpTransformPreview = function () {
  App.applyCroppedImage(App.pfpImg, App.pfpState.dataURL, App.packTransformForStorage(), App.clipSizePx());
};
App.setDefaultPfp = function () {
  App.pfpState.usingDefault = true;
  App.pfpState.dataURL = App.defaultStickmanDataURL();
  App.pfpState.scale = 1.0;
  App.pfpState.x = 0;
  App.pfpState.y = 0;
  App.zoomSlider.value = String(App.pfpState.scale);
  App.cropControls.hidden = false;
  App.pfpImg.src = App.pfpState.dataURL;
  App.applyPfpTransformPreview();
};
App.setUploadedPfp = function (dataURL) {
  App.pfpState.usingDefault = false;
  App.pfpState.dataURL = dataURL;
  App.pfpState.scale = 1.0;
  App.pfpState.x = 0;
  App.pfpState.y = 0;
  App.zoomSlider.value = String(App.pfpState.scale);
  App.cropControls.hidden = false;
  App.pfpImg.src = App.pfpState.dataURL;
  App.applyPfpTransformPreview();
};
// The picker is a hint. Decode the actual file even when the OS omits its
// MIME type. Preserve familiar raster bytes (including animated WebP/GIF)
// and flatten other decodable formats for older clients and tray artwork.
App.readPhoto = async function (file, maxBytes) {
  const bytes = new Uint8Array(await file.slice(0,16).arrayBuffer());
  const header = String.fromCharCode(...bytes);
  const type = header.startsWith("\x89PNG\r\n\x1a\n") ? "image/png" :
    header.startsWith("\xff\xd8\xff") ? "image/jpeg" :
    /^GIF8[79]a/.test(header) ? "image/gif" :
    /^RIFF[\s\S]{4}WEBP/.test(header) ? "image/webp" : "";
  const source = type || (/\.svg$/i.test(file.name) ? "image/svg+xml" : file.type);
  const blob = source === file.type ? file : file.slice(0,file.size,source);
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("Empty Image");
    if (type) return await App.readFileAsDataURL(blob);
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
    const result = canvas.toDataURL("image/png");
    if (!result.startsWith("data:image/png;base64,")) throw new Error("Image Too Large");
    // A compact source such as AVIF can expand beyond the Music record
    // budget when rasterized. Try WebP before reporting a size error.
    if (maxBytes && result.length > Math.ceil(maxBytes/3)*4) {
      const compressed = canvas.toDataURL("image/webp", .92);
      if (compressed.startsWith("data:image/webp;base64,")) return compressed;
    }
    return result;
  } finally { URL.revokeObjectURL(url); }
};
// Bind all photo editors to the same race-safe read. Reset, close and a
// newer selection supersede pending work without replacing the last preview.
App.bindPhotoPicker = function (input, apply, {submit, reset, error, maxBytes, beforeRead} = {}) {
  if (!input) return;
  const tooLarge = "Choose an Image Under 6 MB";
  let request = 0, held = false;
  const unlock = () => {
    if (held) submit.disabled = false;
    held = false;
  };
  reset?.addEventListener("click", () => { ++request; unlock(); });
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const current = ++request, session = App.accountSessionGeneration;
    const active = () => current === request && input.isConnected && session === App.accountSessionGeneration &&
      !input.closest('.is-closing, [data-active="false"].auth-view');
    beforeRead?.();
    if (submit && !submit.disabled) { submit.disabled = true; held = true; }
    try {
      if (maxBytes && file.size > maxBytes) throw new Error(tooLarge);
      const url = await App.readPhoto(file, maxBytes);
      if (maxBytes && url.length > Math.ceil(maxBytes/3)*4) throw new Error(tooLarge);
      if (active()) apply(url);
    } catch (cause) {
      if (!active()) return;
      const message = cause.message === tooLarge ? tooLarge : "Could Not Open Image";
      if (error) error(message);
      else App.showToast({title:message, duration:2600});
    } finally { if (current === request) unlock(); }
  });
};
App.chatFileKind = function (file) {
  const t = App.getMediaMimeType(file).split(";", 1)[0].trim();
  const n = String(file.name || file.fileName || "").toLowerCase();
  if (/^image\/(png|apng|jpeg|jpg|gif|webp|avif|bmp)$/.test(t)) return "image";
  if (/^video\/(mp4|webm|ogg|quicktime|x-m4v)$/.test(t) || n.endsWith(".mov")) return "video";
  if (t.startsWith("audio/") || n.endsWith(".mp3") || n.endsWith(".wav") || n.endsWith(".ogg") || n.endsWith(".m4a") || n.endsWith(".aac") || n.endsWith(".flac")) return "audio";
  if (t === "text/html" || t === "application/xhtml+xml" || n.endsWith(".html") || n.endsWith(".htm")) return "html";

  // Any other/unknown/custom type -> download-only
  return "code";
};
// Some file pickers supply no MIME type, or the generic octet-stream type.
// Only infer known media extensions. Never turn arbitrary text into markup.
const mediaExtensions = new Map(Object.entries({
  jpg: "image/jpeg", jpeg: "image/jpeg", jfif: "image/jpeg", png: "image/png",
  apng: "image/apng", gif: "image/gif", webp: "image/webp", avif: "image/avif", bmp: "image/bmp",
  mov: "video/quicktime", qt: "video/quicktime", mp4: "video/mp4", webm: "video/webm",
  m4v: "video/mp4", ogv: "video/ogg", mp3: "audio/mpeg", wav: "audio/wav",
  m4a: "audio/mp4", aac: "audio/aac", flac: "audio/flac", oga: "audio/ogg", opus: "audio/ogg"
}));
App.getMediaMimeType = function (item) {
  const raw = String(item?.mimeType || item?.type || item?.sub || "").trim().toLowerCase();
  if (raw && !/^(?:application|binary)\/octet-stream(?:;|$)/.test(raw)) return raw;
  const name = String(item?.fileName || item?.name || "").trim().toLowerCase();
  if (name.endsWith(".ogg")) return item?.kind === "video" ? "video/ogg" : "audio/ogg";
  return mediaExtensions.get(name.match(/\.([a-z0-9]+)$/)?.[1]) || raw;
};
App.canInlineVideoMedia = function (item) {
  const mimeType = App.getMediaMimeType(item);
  const fileName = String(item?.fileName || item?.name || "").trim().toLowerCase();
  const looksQuickTime = mimeType === "video/quicktime" || fileName.endsWith(".mov") || fileName.endsWith(".qt");
  if (!looksQuickTime) return true;
  if (!mimeType) return false;
  try {
    const probe = document.createElement("video");
    const support = String(probe.canPlayType(mimeType) || "").toLowerCase();
    if (support === "probably" || support === "maybe") return true;
  } catch {}
  return false;
};
App.shouldDeferInlineVideoPreview = function (item) {
  return Number(item?.size || 0) >= App.INLINE_VIDEO_LIGHTBOX_THRESHOLD_BYTES;
};
App.videoSourceMarkup = function (src, mimeType = "") {
  const safeSrc = App.escapeHtml(String(src || ""));
  const safeType = App.escapeHtml(String(mimeType || "").trim());
  return safeType ? `<source src="${safeSrc}" type="${safeType}" />` : `<source src="${safeSrc}" />`;
};

App.register("profiles/photo-editor", function initializeFeature() {
App.pfpImg = App.$("pfp-img");
App.pfpClip = App.$("pfp-clip");
App.pfpInput = App.$("create-pfp");
App.cropControls = App.$("crop-controls");
App.zoomSlider = App.$("zoom");
App.pfpState = {
  usingDefault: true,
  dataURL: App.defaultStickmanDataURL(),
  scale: 1.0,
  x: 0,
  y: 0,
  dragging: false,
  dragStartX: 0,
  dragStartY: 0,
  startX: 0,
  startY: 0
};
App.INLINE_VIDEO_LIGHTBOX_THRESHOLD_BYTES = 80 * 1024 * 1024;
App.pfpClip.addEventListener("pointerdown", e => {
  App.pfpState.dragging = true;
  App.pfpState.dragStartX = e.clientX;
  App.pfpState.dragStartY = e.clientY;
  App.pfpState.startX = App.pfpState.x;
  App.pfpState.startY = App.pfpState.y;
  App.pfpClip.setPointerCapture(e.pointerId);
});
App.pfpClip.addEventListener("pointermove", e => {
  if (!App.pfpState.dragging) return;
  const dx = e.clientX - App.pfpState.dragStartX;
  const dy = e.clientY - App.pfpState.dragStartY;
  App.pfpState.x = App.pfpState.startX + dx;
  App.pfpState.y = App.pfpState.startY + dy;
  App.applyPfpTransformPreview();
});
App.pfpClip.addEventListener("pointerup", () => {
  App.pfpState.dragging = false;
});
App.zoomSlider.addEventListener("input", () => {
  App.pfpState.scale = Number(App.zoomSlider.value);
  App.applyPfpTransformPreview();
});
App.$("btn-create-choose-pfp").addEventListener("click", () => {
  try {
    App.pfpInput.click();
  } catch {}
});
App.$("btn-create-use-default").addEventListener("click", () => {
  try {
    App.pfpInput.value = "";
  } catch {}
  App.setDefaultPfp();
});
App.$("btn-center").addEventListener("click", () => {
  App.pfpState.x = 0;
  App.pfpState.y = 0;
  App.applyPfpTransformPreview();
});
App.$("btn-reset").addEventListener("click", () => {
  App.pfpState.scale = 1.0;
  App.pfpState.x = 0;
  App.pfpState.y = 0;
  App.zoomSlider.value = String(App.pfpState.scale);
  App.applyPfpTransformPreview();
});
App.bindPhotoPicker(App.pfpInput, App.setUploadedPfp, {
  submit:App.$("btn-create-account"), reset:App.$("btn-create-use-default"),
  beforeRead:() => App.hideError("create"), error:message => App.setError("create",message)
});
});
})(globalThis.ChatApp);

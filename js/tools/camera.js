/* tools/camera: methods register before ordered initialization. */
(function (App) {
  "use strict";
App.openCameraModal = async function () {
  App.stopCameraModalStream();
  App.openModal({
    title: "Camera",
    size: "camera",
    bodyHTML: `
      <div class="camera-app">
        <button class="btn primary camera-toggle" id="btn-camera-toggle" type="button" aria-pressed="false">Turn Camera On</button>
        <div class="muted small camera-status" id="camera-permission-status" aria-live="polite">Camera Off</div>
        <div class="camera-preview-shell">
          <video id="camera-preview" autoplay playsinline muted hidden></video>
          <div class="camera-off-state" id="camera-off-state" aria-hidden="true"><svg viewBox="0 0 24 24" width="42" height="42" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M6 6H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1m0-5V8a2 2 0 0 0-2-2h-2m4 4 6-3v10l-1.5-.75"/></svg></div>
        </div>
      </div>
    `,
    onBeforeClose: App.stopCameraModalStream
  });
  const button = App.$("btn-camera-toggle");
  const statusEl = App.$("camera-permission-status");
  const videoEl = App.$("camera-preview");
  const offStateEl = App.$("camera-off-state");
  const syncOff = (message = "Camera Off") => {
    App.stopCameraModalStream();
    if (videoEl) {
      try {
        videoEl.pause();
      } catch {}
      videoEl.srcObject = null;
      videoEl.hidden = true;
    }
    if (offStateEl) offStateEl.hidden = false;
    if (button) {
      button.disabled = false;
      button.textContent = "Turn Camera On";
      button.setAttribute("aria-pressed", "false");
    }
    if (statusEl) statusEl.textContent = message;
  };
  button?.addEventListener("click", async () => {
    if (window.__cameraModalStream) {
      syncOff();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      syncOff("Camera Unavailable in This Browser");
      return;
    }
    button.disabled = true;
    button.textContent = "Starting Camera…";
    if (statusEl) statusEl.textContent = "Waiting for Camera Permission…";
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user"
        },
        audio: false
      });
      if (App.modalEl.hidden || App.modalClosing || !App.modalEl.classList.contains("is-open") || App.$("btn-camera-toggle") !== button) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      window.__cameraModalStream = stream;
      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl.hidden = false;
        try {
          await videoEl.play();
        } catch {}
      }
      if (offStateEl) offStateEl.hidden = true;
      button.disabled = false;
      button.textContent = "Turn Camera Off";
      button.setAttribute("aria-pressed", "true");
      if (statusEl) statusEl.textContent = "Camera On";
      stream.getVideoTracks().forEach(track => {
        track.addEventListener("ended", () => {
          if (window.__cameraModalStream === stream) syncOff("Camera Stopped");
        }, {
          once: true
        });
      });
    } catch (error) {
      const denied = error?.name === "NotAllowedError" || error?.name === "PermissionDeniedError";
      syncOff(denied ? "Camera Permission Denied" : "Could Not Start Camera");
    }
  });
};

App.register("tools/camera", function initializeFeature() {

});
})(globalThis.ChatApp);

/* Signed-in workspace. Project the actual UI so children, their frame, and
 * browser hit testing use the same geometry. No copies of chats or controls. */
(function (App) {
  "use strict";
  App.register("ui/depth", function () {
    const body = document.body;
    const wall = document.createElement("div");
    wall.id = "depth-backdrop";
    wall.setAttribute("aria-hidden", "true");
    wall.innerHTML = "<i></i><i></i>";
    const [light, points] = wall.children;
    const glow = document.createElement("div");
    glow.id = "depth-reflection";
    glow.setAttribute("aria-hidden", "true");
    body.prepend(wall);
    body.append(glow);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(any-hover:hover) and (any-pointer:fine)");
    const sheet = document.querySelector(".app > .card");
    const modal = document.getElementById("modal");
    const dialog = modal.querySelector(".modal-card");
    // Recover some edge contrast after the browser resamples projected text.
    // This small cross kernel keeps the weight at flat colors exactly one.
    const defs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    defs.setAttribute("aria-hidden", "true");
    defs.setAttribute("width", "0");
    defs.setAttribute("height", "0");
    defs.style.position = "absolute";
    defs.innerHTML = '<defs><filter id="depth-edge" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB"><feConvolveMatrix order="3" kernelMatrix="0 -0.16 0 -0.16 1.64 -0.16 0 -0.16 0" preserveAlpha="true"/></filter></defs>';
    body.append(defs);
    let music;
    let width, height, enabled, custom, tracking = false, monitor = false;
    let frame = 0, previous = 0, moved = false, hold = false;
    let mouseX = 0, mouseY = 0, aimX = 0, aimY = 0, viewX = 0, viewY = 0;
    const position = (x,y) => "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0)";

    // Homogeneous perspective about the centre of the viewport. The outer
    // edges stay at least flush, and the maximum displacement is bounded in
    // CSS pixels even on a wide monitor. No measurements in the frame loop.
    function project() {
      if (!monitor || hold) return;
      const x = -2 * viewX * Math.min(.0075, 5.6 / height, 13 / width);
      const y = -2 * viewY * Math.min(.004, 4.3 / width);
      const matrix = "matrix3d(" + [
        1 + Math.abs(y),0,0,2*x/width,
        0,1 + Math.abs(x),0,2*y/height,
        0,0,1,0,
        x*width/2,y*height/2,0,1
      ].join(",") + ")";
      if (music && !music.hidden) music.style.transform = matrix;
      else sheet.style.transform = matrix;
      if (!modal.hidden) {
        // Keep the dialog's open/close transform and its backdrop independent.
        const angle = Math.hypot(viewX,viewY);
        dialog.style.rotate = angle ? viewY + " " + (-viewX) + " 0 " + (angle * 2) + "deg" : "";
      }
    }
    function setMonitor(value) {
      if (monitor === value) return;
      monitor = value;
      body.toggleAttribute("data-monitor-view",value);
      if (!value) {
        sheet.style.removeProperty("transform");
        dialog.style.removeProperty("rotate");
        music?.style.removeProperty("transform");
        hold = false;
      }
    }
    function paint(time) {
      frame = 0;
      if (tracking && moved) {
        moved = false;
        glow.style.transform = position(mouseX,mouseY);
      }
      const dt = previous ? Math.min(55, time - previous) : 15;
      const fraction = 1 - Math.exp(-dt / 62);
      viewX += (aimX - viewX) * fraction;
      viewY += (aimY - viewY) * fraction;
      const moving = Math.abs(aimX - viewX) + Math.abs(aimY - viewY) > .0015;
      if (!moving) {
        viewX = aimX;
        viewY = aimY;
      }
      if (!custom) {
        light.style.transform = position(-viewX * 10, -viewY * 7);
        points.style.transform = position(-viewX * 32, -viewY * 22);
      }
      project();
      previous = moving ? time : 0;
      if (moving) frame = requestAnimationFrame(paint);
    }
    function release() {
      const held = hold;
      hold = false;
      if (!tracking && !held) return;
      tracking = false;
      aimX = aimY = 0;
      glow.classList.remove("lit");
      if (enabled && !frame) frame = requestAnimationFrame(paint);
    }
    function resize() {
      width = Math.max(1, innerWidth);
      height = Math.max(1, innerHeight);
      const normal = !body.dataset.companionMode || body.dataset.companionMode === "none";
      setMonitor(enabled && body.dataset.curvedUiOnCursor !== "0" && normal && fine.matches && width > 820 &&
        body.dataset.mobileUi !== "1" && !document.fullscreenElement);
      project();
    }
    function sync() {
      const active = body.dataset.mode === "chat" && !document.hidden;
      if (active && !music) {
        music = document.getElementById("music-screen");
        if (music) screenChange.observe(music,{attributes:true,attributeFilter:["hidden"]});
      }
      custom = body.dataset.hasBg === "1";
      enabled = active && !reduced.matches;
      wall.hidden = !active || custom;
      if (!enabled) {
        release();
        if (frame) cancelAnimationFrame(frame);
        previous = frame = viewX = viewY = aimX = aimY = 0;
        for (const el of [light,points]) el.style.removeProperty("transform");
      }
      resize();
    }
    function move(event) {
      if (!enabled || event.buttons || event.pointerType === "touch" || event.isPrimary === false) return;
      moved = true;
      mouseX = Math.round(event.clientX);
      mouseY = Math.round(event.clientY);
      if (!hold) {
        aimX = Math.max(-.5, Math.min(.5, mouseX / width - .5));
        aimY = Math.max(-.5, Math.min(.5, mouseY / height - .5));
      }
      if (!tracking) {
        tracking = true;
        glow.classList.add("lit");
      }
      if (!frame) frame = requestAnimationFrame(paint);
    }
    // Preserve the current plane under precision controls and detached menus.
    // Test the target on entry only, never on each frame of pointer travel.
    function stationary(event) {
      if (!monitor || event.buttons || event.pointerType === "touch") return;
      const wasHeld = hold;
      hold = !!event.target.closest?.(".chat-popup,.msg-menu,.user-profile-popover,.custom-select-dd,[role=menu],[role=slider],input[type=range],.image-editor-viewport,.call-view-body,video,canvas,iframe");
      if (hold) {
        aimX = viewX;
        aimY = viewY;
      } else if (wasHeld && tracking) move(event);
    }
    // Opening and closing a separate screen can happen from the keyboard
    // while the pointer is at rest. Reapply its current view on the switch.
    const screenChange = new MutationObserver(project);
    screenChange.observe(modal,{attributes:true,attributeFilter:["hidden"]});
    new MutationObserver(sync).observe(body,{attributes:true,attributeFilter:["data-mode","data-has-bg","data-companion-mode","data-mobile-ui","data-curved-ui-on-cursor"]});
    reduced.addEventListener?.("change",sync);
    fine.addEventListener?.("change",resize);
    document.addEventListener("visibilitychange",sync);
    document.addEventListener("fullscreenchange",resize);
    window.addEventListener("resize",resize,{passive:true});
    document.addEventListener("pointermove",move,{passive:true,capture:true});
    document.addEventListener("pointerover",stationary,{passive:true,capture:true});
    document.addEventListener("pointerdown",event=>{
      if (event.pointerType === "touch") release();
      else if (monitor) {
        hold = true;
        aimX = viewX;
        aimY = viewY;
      }
    },{passive:true,capture:true});
    document.addEventListener("pointerup",stationary,{passive:true,capture:true});
    document.addEventListener("pointercancel",release,{passive:true,capture:true});
    document.addEventListener("pointerleave",release,{passive:true});
    window.addEventListener("blur",release);
    document.addEventListener("keydown",event=>{if(event.key === "Tab") release();},true);
    sync();
  });
})(globalThis.ChatApp);


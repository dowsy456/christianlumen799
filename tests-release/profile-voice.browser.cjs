/* Local Firebase + oscillator track. Does not access microphone hardware. */
const {chromium} = require("playwright");
const path = require("node:path");
const assert = require("node:assert/strict");
const {pathToFileURL} = require("node:url");
const mock = require("../tests/firebase-mock.js");

(async () => {
  const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome",headless:true});
  try {
    for (const mobile of [false,true]) {
      const context = await browser.newContext({viewport:mobile ? {width:390,height:844} : {width:1280,height:810}, isMobile:mobile, hasTouch:mobile});
      await context.addInitScript(mock);
      await context.route(/^https?:\/\//, route => route.fulfill({status:200,contentType:"application/json",body:"null",headers:{"access-control-allow-origin":"*"}}));
      const page = await context.newPage(), errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      page.setDefaultTimeout(10000);
      await page.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
      await page.waitForFunction(()=>document.documentElement.dataset.appReady==="true");
      await page.fill("#login-email","vincenzo.brogna@students.pittstonarea.com");
      await page.click("#btn-go-login");
      await page.fill("#login-code","TEST-USER");
      await page.click("#btn-login");
      await page.waitForFunction(()=>ChatApp.currentUser);
      await page.evaluate(()=>ChatApp.openRoom("test",{quiet:true}));
      await page.waitForFunction(()=>ChatApp.currentRoomId==="test"&&!ChatApp.bulkLoading);
      await page.evaluate(()=>{
        const A=ChatApp;
        A.closeMobileDrawers();A.closeToast();
        A.$("msg-input").value="miXeD Case";
        const audio=window.testAudio=new AudioContext();
        const source=audio.createOscillator();
        source.start();
        A.ensureVoiceRecorderStream=async()=>{
          await audio.resume();
          const destination=audio.createMediaStreamDestination();
          source.connect(destination);
          window.recordingTrack=destination.stream.getAudioTracks()[0];
          return destination.stream;
        };
      });
      for (const how of (mobile?["Back","X"]:["X","Escape","Other Popup","Cancel"])) {
        await page.evaluate(()=>ChatApp.openVoicePopover());
        await page.click("#btn-voice-start");
        await page.waitForFunction(()=>ChatApp.voiceRecorder?.state==="recording"&&ChatApp.getVoiceRecordingElapsedMs()>=400);
        if (how==="Back" || how==="Escape") await page.click("#btn-voice-pause");
        if (how==="Back") await page.evaluate(()=>window.dispatchEvent(new Event("chatapp:nativeback",{cancelable:true})));
        if (how==="X") await page.click("#btn-voice-close");
        if (how==="Escape") await page.keyboard.press("Escape");
        if (how==="Other Popup") await page.evaluate(()=>ChatApp.openPollComposer());
        if (how==="Cancel") await page.click("#btn-voice-clear");
        await page.waitForFunction(()=>!ChatApp.voiceRecorder&&!ChatApp.voiceDraftBusy&&recordingTrack.readyState==="ended");
        assert.equal(await page.inputValue("#msg-input"),"miXeD Case");
        assert.equal(await page.evaluate(()=>ChatApp.pendingFiles.length),0);
        if(how==="Cancel"){
          assert.equal(await page.evaluate(()=>ChatApp.voicePreviewBlob),null);
          await page.click("#btn-voice-close");
        } else {
          await page.waitForSelector("#voice-popover",{state:"hidden"});
          if (how==="Other Popup") await page.click("#poll-menu-close");
          await page.evaluate(()=>ChatApp.openVoicePopover());
          await page.waitForSelector("#voice-preview-player");
          assert.equal(await page.textContent("#btn-voice-stop"),"Attach Clip");
          assert(await page.evaluate(async()=> (await testAudio.decodeAudioData(await ChatApp.voicePreviewBlob.arrayBuffer())).duration>0.1));
          await page.click("#btn-voice-clear");
          await page.click("#btn-voice-close");
        }
        await page.waitForSelector("#voice-popover",{state:"hidden"});
        console.log("PASS",mobile?"Phone":"Desktop",how,"mic stopped, draft preserved");
      }
      await page.evaluate(async()=>{
        const A=ChatApp;
        A.openVoicePopover();
        A.ensureVoiceRecorderStream=()=>new Promise(resolve=>window.releaseStream=resolve);
        const pending=A.startVoiceRecording();
        A.closeVoicePopover();
        const stream=testAudio.createMediaStreamDestination().stream;
        releaseStream(stream);
        await pending;
        window.lateTrack=stream.getAudioTracks()[0];
        await testAudio.close();
      });
      assert(await page.evaluate(()=>lateTrack.readyState==="ended"&&!ChatApp.voiceRecorder));
      await page.waitForSelector("#voice-popover",{state:"hidden"});
      await page.evaluate(()=>{
        const A=ChatApp;
        A.statusSelectionAvailable=()=>true;
        A.openUserProfileAt(A.$("msg-input"),"TEST-USER");
      });
      await page.waitForSelector("#user-profile-popover.is-open");
      await page.click("#user-profile-card .user-profile-avatar");
      await page.waitForSelector("#profile-status-menu.open");
      if (mobile) await page.evaluate(()=>window.dispatchEvent(new Event("chatapp:nativeback",{cancelable:true})));
      else await page.keyboard.press("Escape");
      await page.waitForSelector("#profile-status-menu",{state:"hidden"});
      assert(await page.isVisible("#user-profile-card"));
      await page.click("#user-profile-card .user-profile-close");
      assert.equal(await page.inputValue("#msg-input"),"miXeD Case");
      await page.evaluate(()=>ChatApp.showToast({title:"Status Not Saved"}));
      assert.equal(await page.getAttribute("#toast","data-tone"),"danger");
      await page.evaluate(()=>ChatApp.showToast({title:"Sticker Created",body:"error in my LOWERcase name"}));
      assert.equal(await page.getAttribute("#toast","data-tone"),"success");
      assert.equal(await page.textContent("#toast-body"),"error in my LOWERcase name");
      assert.deepEqual(errors,[]);
      console.log("PASS late mic release, nested profile close and toast tone",mobile?"phone":"desktop");
      await context.close();
    }
  } finally {await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});

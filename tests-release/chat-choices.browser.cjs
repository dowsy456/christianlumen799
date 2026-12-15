/* Run with node tests-release/chat-choices.browser.cjs. No network or physical microphone. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {chromium} = require('playwright');
const {bootstrap} = require('../tests/screen-focus.browser.cjs');
const captures = process.env.CHAT_CHOICES_CAPTURES;
const snap = async (page,name) => {
  if (captures) await page.screenshot({path:path.join(captures,name+'-'+page.viewportSize().width+'.png')});
};
async function run(browser, mobile) {
  const viewport = mobile ? {width:390,height:844} : {width:1440,height:900};
  const {page, context, errors} = await bootstrap(browser,viewport,mobile);
  page.setDefaultTimeout(8000);
  const press = selector => mobile ? page.tap(selector) : page.click(selector);
  const back = () => mobile ? page.evaluate(()=>window.dispatchEvent(new Event('chatapp:nativeback',{cancelable:true}))) : page.keyboard.press('Escape');
  const portal = '.custom-select-pop.portal';
  try {
    await page.evaluate(()=>{
      const app = ChatApp;
      app.closeMobileDrawers();
      window.chatDesktopCapture = {windowPlayback:true, listSources: async () => [
        {id:'screen:0',name:'Display'},{id:'window:1',name:'Recorder'}
      ]};
      app.callCaptureAnchor = document.getElementById('btn-call-share');
      app.callOpenCapturePicker('screen');
      document.getElementById('msg-input').value = 'unsent';
    });
    const audio = '#call-capture-picker .custom-select-btn';
    const screen = page.locator('[data-source-id="screen:0"]');
    for (const [mode,label] of [['system','System Audio'],['app','Selected App Only'],['off','Off'],['app','Selected App Only']]) {
      await press(audio);
      await press(portal+' button[data-value="'+mode+'"]');
      await page.waitForSelector(portal,{state:'detached'});
      assert.equal(await page.locator(portal).count(),0);
      assert(await page.locator('#call-capture-picker.open').isVisible());
      assert.equal(await page.locator(audio).textContent(),label);
      assert.equal(await screen.isDisabled(),mode==='app');
      assert.equal(await page.evaluate(()=>ChatApp.callCapturePicker.audioMode),mode);
    }
    await press(audio); await page.waitForSelector(portal); await back();
    assert.equal(await page.locator(portal).count(),0);
    assert(await page.locator('#call-capture-picker.open').isVisible());
    await press(audio); await page.waitForSelector(portal); await snap(page,'audio'); await back();
    await page.evaluate(()=>{ChatApp.callToggleShareScreen = opts => {window.selected = opts;};});
    await press('[data-source-id="window:1"]');
    assert.deepEqual(await page.evaluate(()=>window.selected),{sourceId:'window:1',shareAudio:true,audioMode:'app',pickerConfirmed:true});
    await page.evaluate(()=>{
      ChatApp.callSharing=true;
      ChatApp.callScreenAudioMode='system';
      ChatApp.callCaptureAnchor=document.getElementById('btn-call-share');
      ChatApp.callOpenCapturePicker('screen');
    });
    await press(audio); await press(portal+' button[data-value="app"]'); await press(audio);
    await page.evaluate(()=>ChatApp.callCloseCapturePicker({immediate:true}));
    assert.equal(await page.locator(portal).count(),0);
    assert.equal(await page.evaluate(()=>ChatApp.callScreenAudioMode),'system');
    console.log('Passed Share Screen and Change Shared Source',viewport.width);

    await page.evaluate(()=>{
      const a=ChatApp;
      a.callSharing=false; a.closeCallMenu(); a.currentCallRoomId=null;
      a.callActive=true; a.observedCallRoomId=a.currentRoomId; a.syncCallButton();
      const gum=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      window.testTracks=[];
      navigator.mediaDevices.getUserMedia=async opts=>{
        const stream=await gum(opts);testTracks.push(...stream.getTracks()); return stream;
      };
    });
    const arrow='.call-join-split [aria-label="Test Microphone"]';
    await press(arrow);
    const mic=page.locator('.call-mic-test.open');
    assert.equal(await mic.locator('.chat-popup-close svg').count(),1);
    assert.equal(await mic.locator('.poll-menu-actions button:visible').count(),1);
    await page.waitForFunction(()=>document.querySelector('#call-mic-input')?.options.length>1);
    await press('.call-mic-test .custom-select-btn');
    await press(portal+' button[data-custom-select-index="1"]');
    assert(await mic.isVisible());
    assert(await page.evaluate(()=>!!ChatApp.callPreferredAudioInputId));
    await snap(page,'mic');
    await press('.call-mic-test [data-sample]');
    await page.waitForSelector('.call-mic-test progress:visible');
    assert(await page.evaluate(()=>{
      const field=document.getElementById('msg-input'),draft=field.value;
      field.value='';
      try {return ChatApp.callMicTestBusy()&&ChatApp.hasWorkBlockingNativeUpdate();}
      finally {field.value=draft;}
    }));
    await page.waitForFunction(()=>document.querySelector('[data-sample]')?.textContent==='Play Sample');
    assert(await page.evaluate(()=>testTracks.length && testTracks.every(t=>t.readyState==='ended')));
    await press('.call-mic-test [data-sample]');
    await page.waitForFunction(()=>document.querySelector('[data-sample]')?.textContent==='Stop Playback');
    await snap(page,'playback');
    await press('.call-mic-test [data-sample]'); await press('.call-mic-test [data-again]');
    await page.waitForSelector('.call-mic-test progress:visible');
    await back();
    assert.equal(await mic.count(),0);
    assert.equal(await page.evaluate(()=>ChatApp.callMicTestBusy()),false);
    assert(await page.evaluate(()=>ChatApp.callMenuOpen && !ChatApp.currentCallRoomId && testTracks.every(t=>t.readyState==='ended')));
    await press(arrow); await press('.call-mic-test .custom-select-btn');
    await page.waitForSelector(portal); await back(); assert(await mic.isVisible()); await back();
    assert.equal(await page.locator(portal).count(),0);
    assert.equal(await page.inputValue('#msg-input'),'unsent');
    await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Blocked','NotAllowedError');};});
    await press(arrow);await press('.call-mic-test [data-sample]');
    await mic.getByText('Microphone Access Denied').waitFor();
    assert(await mic.locator('[data-sample]').isEnabled());
    await page.evaluate(()=>{ChatApp.callJoinPending=true;ChatApp.callSyncJoinControl();});
    assert.equal(await mic.count(),0);assert.equal(await page.locator(arrow).isVisible(),false);
    await page.evaluate(()=>{ChatApp.callJoinPending=false;ChatApp.callActive=false;ChatApp.closeCallMenu();});
    console.log('Passed microphone device, recording, playback, close, draft',viewport.width);
    const styles=await page.evaluate(async()=>{
      await __testDatabase.ref('messages/test/probe').set({userCode:'TEST-USER',username:'Tester',text:'Normal\n### Heading\n-# small\n**bold** *italic* ***both***',createdAt:Date.now()});
      for(let i=0;i<90 && !ChatApp.msgElByKey.get('probe');i++)await new Promise(requestAnimationFrame);
      const row=ChatApp.msgElByKey.get('probe'), body=row.querySelector('.bubble-text');
      const computed=node=>getComputedStyle(node);
      return {weight:computed(body).fontWeight,size:parseFloat(computed(body).fontSize),
        heading:parseFloat(computed(body.querySelector('.message-heading-3')).fontSize),
        small:parseFloat(computed(body.querySelector('.message-subtext')).fontSize),
        bold:computed(body.querySelector('strong')).fontWeight,italic:computed(body.querySelector('em')).fontStyle,
        both:computed(body.querySelector('strong em')).fontStyle,ui:computed(document.body).fontWeight};
    });
    assert.equal(styles.weight,'440');assert.equal(styles.ui,'550');
    assert(styles.heading>styles.size&&styles.small<styles.size&&Number(styles.bold)>=700);
    assert.equal(styles.italic,'italic');assert.equal(styles.both,'italic');
    await page.waitForTimeout(200); await snap(page,'message');
    console.log('Passed formatting',styles);
    await page.evaluate(async()=>{
      await __testDatabase.ref('stickers/meta/chat-test').set({name:'Sticker',state:'ready',kind:'image',creatorCode:'TEST-USER'});
      ChatApp.showToast({title:'Existing Notice'});
      if(!await ChatApp.saveSticker('chat-test')||!await ChatApp.unsaveSticker('chat-test')) throw Error('Could not update sticker');
    });
    assert.equal(await page.textContent('#toast-title'),'Existing Notice');
    await page.evaluate(()=>{
      ChatApp.closeToast(); ChatApp.closeMobileDrawers();
      if(document.body.dataset.mobileUi==='1') ChatApp.setMobileDrawer('navigation');
    });
    await page.waitForTimeout(350);
    const row='.room-row[data-room-row="test"]';
    await page.click(row,{button:'right'});
    const leave='[data-act="leaveRoom"]';
    if (!await page.locator(leave).isVisible()) {
      await page.locator(leave).evaluate(el=>el.closest('.msg-menu-group').querySelector('[aria-expanded]').click());
    }
    await press(leave);
    await page.waitForSelector('.control-layer-card[aria-label="Leave Room"]');
    assert.equal(await page.locator('.control-layer-card button').count(),2);
    await page.waitForTimeout(180); await snap(page,'leave');
    await back();
    assert.equal(await page.locator('.control-layer').count(),0);
    assert(await page.evaluate(()=>ChatApp.membershipMap.has('test')));
    assert.equal(await page.inputValue('#msg-input'),'unsent');
    await page.evaluate(()=>{
      ChatApp.closeMobileDrawers();
      let count=0;
      for(let i=0;i<2;i++) ChatApp.showPingToast({roomId:'test',messageKey:'probe',fromUsername:'CaseTest',onClose:()=>window.cleaned=++count});
      ChatApp.showToast({title:'Independent'});
    });
    await page.waitForSelector('.ping-popup.open');
    assert.equal(await page.locator('.ping-popup .mention-toast-entry').count(),2);
    await page.waitForTimeout(330);
    assert(await page.evaluate(()=>document.querySelector('.ping-popup').getBoundingClientRect().top>=document.querySelector('#toast').getBoundingClientRect().bottom || innerWidth>800));
    await snap(page,'mentions'); await back();
    assert.equal(await page.evaluate(()=>window.cleaned),2);
    assert.equal(await page.textContent('#toast-title'),'Independent');
    assert.deepEqual(errors,[]);
    console.log('Passed sticker save/unsave, room popup and mention dismissal',viewport.width);
  } catch(error) {
    console.error('Page errors',errors);
    await snap(page,'failure');
    throw error;
  } finally {await context.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true,
    args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
  try {for (const mobile of [false,true]) await run(browser,mobile);}
  finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

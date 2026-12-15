/* Real file inputs and decoded pixels, with local-only account and room fixtures. */
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const mock=require('../tests/firebase-mock');
const vector={name:'Case.SVG',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="33" height="17"><rect width="33" height="17" fill="#3388bb"/></svg>')};
const broken={name:'broken.jpg',mimeType:'image/jpeg',buffer:Buffer.from('text is not an image')};
async function run(browser,mobile) {
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,isMobile:mobile});
  await context.addInitScript(mock);
  await context.route(/^https?:\/\//,r=>r.fulfill({status:200,contentType:'application/json',body:'null'}));
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  const upload=async(id,payload)=>{
    assert.equal(await page.getAttribute('#'+id,'accept'),'image/*');
    await page.setInputFiles('#'+id,payload);
  };
  const image=async(id,format,width)=>{
    await page.waitForFunction(([id,format,width])=>{
      const img=document.getElementById(id);
      return img?.src.startsWith('data:image/'+format+';base64,')&&img.complete&&img.naturalWidth===width;
    },[id,format,width]);
  };
  const close=async()=>{await page.evaluate(()=>ChatApp.closeModal());await page.waitForSelector('#modal',{state:'hidden'});};
  try {
    await page.goto(pathToFileURL(path.join(__dirname,'../index.html')).href);
    await page.waitForFunction(()=>document.documentElement.dataset.appReady==='true');
    const encoded=await page.evaluate(()=>{
      const canvas=document.createElement('canvas');canvas.width=51;canvas.height=29;
      canvas.getContext('2d').fillRect(0,0,51,29);
      return canvas.toDataURL('image/webp').split(',')[1];
    });
    const webp={name:'My.Icon.webp',mimeType:'image/webp',buffer:Buffer.from(encoded,'base64')};
    await page.click('#btn-go-create');await page.click('.auth-avatar-options summary');
    await upload('create-pfp',vector);await image('pfp-img','png',33);
    await upload('create-pfp',broken);
    await page.waitForFunction(()=>document.querySelector('#create-error').textContent==='Could Not Open Image');
    await image('pfp-img','png',33);
    await page.click('#btn-back-from-create');
    await page.fill('#login-email','vincenzo.brogna@students.pittstonarea.com');
    await page.click('#btn-go-login');await page.fill('#login-code','TEST-USER');await page.click('#btn-login');
    await page.waitForFunction(()=>ChatApp.currentUser?.code==='TEST-USER' && ChatApp.membershipMap.has('test'));
    await page.evaluate(async()=>{await ChatApp.openRoom('test',{quiet:true});ChatApp.closeMobileDrawers();ChatApp.closeToast();document.getElementById('btn-side-settings').click();});
    await upload('settings-pfp',{...webp,name:'picture',mimeType:'application/octet-stream'});
    await image('settings-pfp-img','webp',51);
    await upload('settings-banner',vector);await image('settings-banner-img','png',33);
    await page.waitForFunction(()=>{
      const u=__testDatabase.values.users['TEST-USER'];
      return u.photoDataURL?.startsWith('data:image/webp;')&&u.bannerDataURL?.startsWith('data:image/png;');
    });
    await upload('settings-pfp',broken);
    await page.waitForFunction(()=>document.querySelector('#toast-title').textContent==='Could Not Open Image');
    await image('settings-pfp-img','webp',51);
    await page.evaluate(()=>ChatApp.closeToast());await close();
    console.log('Passed account, settings persistence and invalid files',mobile);
    await page.evaluate(()=>ChatApp.openRoomComposerModal('create'));
    await upload('room-create-icon-file',vector);await image('room-create-icon-img','png',33);
    await close();
    await page.evaluate(()=>ChatApp.openRoomIconEditor('test'));
    await upload('room-icon-editor-file',webp);await image('room-icon-editor-img','webp',51);
    await page.click('#btn-room-icon-save');
    await page.waitForFunction(()=>__testDatabase.values.rooms.test.photoDataURL?.startsWith('data:image/webp;'));
    await page.waitForSelector('#modal',{state:'hidden'});
    await page.evaluate(()=>ChatApp.openMusicPlaylistEditor());
    const bmp=Buffer.alloc(62);
    bmp.write('BM');bmp.writeUInt32LE(62,2);bmp.writeUInt32LE(54,10);bmp.writeUInt32LE(40,14);
    bmp.writeUInt32LE(2,18);bmp.writeUInt32LE(1,22);bmp.writeUInt16LE(1,26);bmp.writeUInt16LE(24,28);
    bmp.fill(127,54);
    await upload('music-icon-file',{name:'cover.bmp',mimeType:'image/bmp',buffer:bmp});
    await image('music-icon-image','png',2);
    await upload('music-icon-file',vector);await image('music-icon-image','png',33);
    await upload('music-icon-file',webp);await image('music-icon-image','webp',51);
    await close();
    console.log('Passed create and edit room icons and Music artwork',mobile);
    await page.evaluate(async()=>{
      const a=ChatApp;
      a.isVinny=()=>true;
      const btn=document.createElement('button');
      btn.dataset.panelAct='delete';btn.dataset.roomId='test';btn.textContent='Delete';document.body.append(btn);
      window.deletions=window.retries=0;
      a.deleteRoomEverywhere=async()=>{deletions++;const err=new Error('Fixture failure');err.retryFileCleanup=async()=>{if(++retries===1)throw Error('Retry');};throw err;};
      await a.deleteRoomFromPanel('test');
    });
    await page.click('.control-layer-card [type=submit]');
    const retry = page.getByRole('button',{name:'Retry File Cleanup'});
    await retry.click();await page.waitForSelector('.control-layer-error:not(:empty)');
    await retry.click();await page.waitForSelector('.control-layer',{state:'detached'});
    assert.deepEqual(await page.evaluate(()=>[deletions,retries]),[1,2]);
    await page.evaluate(()=>{
      const app=ChatApp;
      app.currentCallRoomId='test';
      app.leaveCall=async()=>{app.currentCallRoomId=null;window.leftCall=true;};
      app.confirmLeaveRoom('test');
    });
    await page.getByText('You Will Also Leave the Call').waitFor();
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(()=>ChatApp.currentCallRoomId),'test');
    await page.evaluate(()=>ChatApp.confirmLeaveRoom('test'));
    await page.getByRole('button',{name:'Leave',exact:true}).click();
    await page.waitForFunction(()=>!ChatApp.membershipMap.has('test')&&!ChatApp.currentRoomId);
    assert.equal(await page.evaluate(()=>window.leftCall),true);
    assert.deepEqual(errors,[]);
    console.log('Passed admin cleanup retry and membership removal',mobile);
  } catch(e) {console.error('Browser errors',errors); throw e;}
  finally {await context.close();}
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try{for(const mobile of [false,true])await run(browser,mobile);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

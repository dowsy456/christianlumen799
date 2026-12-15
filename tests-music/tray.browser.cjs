'use strict';
const assert=require('node:assert/strict'), path=require('node:path'), {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:320,height:364}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>{
      window.trayCommands=[];
      window.chatTray={onState:cb=>window.setTrayState=cb,command:value=>window.trayCommands.push(value)};
    });
    await page.goto(pathToFileURL(path.resolve(__dirname,'../music/tray.html')).href);
    await page.evaluate(()=>{
      setTrayState({roomName:'Chat App',status:'',controls:[],extraIcons:{},music:{
        trackId:'t',title:'Test track',artist:'Artist',volume:90,playing:true,position:1,duration:60,repeat:'off',
        photoDataURL:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXuoAAAAASUVORK5CYII=',
        jamState:'shared',jamPeople:[{displayName:'Listener'}]
      }});
    });
    const dock=page.locator('#sidebar-music-player');
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.evaluate(()=>Array.from(document.fonts).some(face=>face.family.includes('DM Sans') && face.status==='loaded')),true,'The shared tray can load its local font under CSP');
    assert.equal(await dock.locator('.spotify-player-title').textContent(),'Test track','Song casing survives the tray bridge');
    await dock.locator('[data-music-control="pause"]').click();
    await dock.locator('.media-volume-button').click();
    await dock.locator('[data-music-seek]').evaluate(el=>{el.value='5';el.dispatchEvent(new Event('input',{bubbles:true}));});
    await dock.locator('[data-music-control="jam"]').hover();
    await page.getByText('Listener',{exact:true}).waitFor({state:'visible'});
    await dock.locator('.music-art').click({button:'right'});
    const menu=page.locator('#music-context-menu');
    assert.deepEqual(await menu.locator('.msg-menu-label').allTextContents(),['Copy Audio','Download','Copy Address']);
    await menu.getByRole('menuitem',{name:'Copy Audio'}).click();
    await dock.locator('.music-art').click({button:'right'});
    await page.keyboard.press('Escape');
    await menu.waitFor({state:'hidden'});
    assert.equal(await dock.locator('.music-open-track').evaluate(el=>el===document.activeElement),true,'Escape restores the playable track control');
    assert.deepEqual(await page.evaluate(()=>trayCommands.map(v=>[v.command,v.value,v.trackId])),[['pause',undefined,'t'],['volume',0,'t'],['seek',5,'t'],['copy-audio',undefined,'t']]);
    assert.deepEqual(errors,[]);
    console.log('Shared tray page passed playback, seek, mute, Jam tooltip, artwork copy and action routing.');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

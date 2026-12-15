// Offline regression for the reserved typing line, including the original
// animation-only states. Run with node tests-release/typing-bar.browser.cjs.
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const mock = require('../tests/firebase-mock.js');

async function check(browser, mobile) {
  const viewport = mobile ? {width:320,height:740} : {width:1260,height:860};
  const context = await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile});
  await context.addInitScript(mock);
  await context.route(/^https?:/,route=>route.fulfill({status:200,contentType:'application/json',body:'null'}));
  const page = await context.newPage(), errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(15000);
  await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
  await page.waitForFunction(()=>document.documentElement.dataset.appReady==='true');
  await page.fill('#login-email','vincenzo.brogna@students.pittstonarea.com');
  await page.click('#btn-go-login');
  await page.fill('#login-code','TEST-USER');
  await page.click('#btn-login');
  await page.waitForFunction(()=>ChatApp.currentUser?.code==='TEST-USER');
  await page.evaluate(async()=>{
    await ChatApp.openRoom('test',{quiet:true});
    ChatApp.closeToast();
    await __testDatabase.ref('roomMembers/test/A').set(true);
    await __testDatabase.ref('rooms/test/online/A').set({username:'Unverified',typing:true});
    ChatApp.appPresenceCache.set('A','online');
  });
  const bar=page.locator('#typing-bar'), users=page.locator('#typing-bar-users');
  await page.waitForFunction(()=>ChatApp.roomRosterMembershipsReady && ChatApp.onlinePresenceCache.get('A')?.typing);
  await page.evaluate(()=>ChatApp.renderOnlineIndicator());
  assert.equal(await bar.evaluate(el=>el.hidden),true,'No dots for unverified room presence');
  await page.evaluate(async()=>{
    await __testDatabase.ref('users/A').set({username:'sKy',displayName:' \u200B  '});
    for(const code of ['B','C','D','E']) {
      await __testDatabase.ref('users/'+code).set({username:code});
      await __testDatabase.ref('roomMembers/test/'+code).set(true);
    }
  });
  await page.waitForFunction(()=>ChatApp.onlineTiles.has('E') && !ChatApp.typingBarEl.hidden);
  assert.equal(await users.textContent(),'sKy Is Typing...','Invisible display name uses the verified username');
  await page.evaluate(()=>__testDatabase.ref('users/A/displayName').set('aLiCe <3 & Co'));
  await page.waitForFunction(()=>ChatApp.typingBarUsersEl.textContent.includes('aLiCe'));
  const expected='aLiCe <3 & Co Is Typing...';
  assert.equal(await users.textContent(),expected);
  await page.waitForTimeout(240);
  const repairs = await page.evaluate(()=>{
    const app=ChatApp, results=[];
    // Keep the old cache key while clearing or remounting each text node.
    for (const remove of [el=>el.firstChild.replaceChildren(),el=>el.replaceChildren(),el=>el.remove()]) {
      remove(app.typingBarUsersEl);
      const suffix=document.querySelector('.typing-bar-suffix');
      const dots=getComputedStyle(suffix).visibility;
      app.renderOnlineIndicator();
      results.push([dots,app.typingBarUsersEl.textContent,getComputedStyle(suffix).visibility]);
    }
    return results;
  });
  for(const result of repairs) assert.deepEqual(result,['hidden',expected,'visible']);
  const rapid = await page.evaluate(async()=>{
    const app=ChatApp, frames=[];
    const profile=app.getRosterProfile('A');
    for(let i=0;i<10;i++) {
      await new Promise(requestAnimationFrame);
      profile.displayName='aLiCe'+i;
      app.renderOnlineIndicator();
      const inner=app.typingBarUsersEl.firstElementChild;
      frames.push([inner.textContent,getComputedStyle(inner).opacity]);
    }
    return frames;
  });
  rapid.forEach(([text,opacity],i)=>assert.deepEqual([text,opacity],['aLiCe'+i+' Is Typing...','1']));
  const lists = await page.evaluate(()=>{
    const app=ChatApp;
    window.setTypists = codes=>{
      app.onlinePresenceCache.clear();
      for(const code of codes) {
        app.onlinePresenceCache.set(code,{typing:true});
        app.appPresenceCache.set(code,'online');
      }
      app.renderOnlineIndicator();
      return app.typingBarUsersEl.textContent;
    };
    return [['B','TEST-USER'],['B','C'],['B','C','D'],['B','C','D','E'],['A','B','C','D','E']].map(setTypists);
  });
  assert.deepEqual(lists,['B Is Typing...','B and C Are Typing...','B, C, and D Are Typing...',
    'B, C, D, and E Are Typing...','Several People Are Typing...']);
  const member=await page.evaluate(()=>{
    setTypists(['B']);
    ChatApp.applyTypingIndicatorMode('member-list');
    return [ChatApp.typingBarEl.hidden,ChatApp.onlineTiles.get('B').wrap.classList.contains('typing')];
  });
  assert.deepEqual(member,[true,true],'Members List continues to mark its own tiles');
  await page.evaluate(()=>{
    ChatApp.applyTypingIndicatorMode('bar');
    setTypists([]);
    setTypists(['C']);
  });
  await page.waitForTimeout(250);
  assert.equal(await users.textContent(),'C Is Typing...','An old fade cannot clear a new name');
  await page.evaluate(()=>{
    document.getElementById('msg-input').value='Retained draft';
    ChatApp.openTimeDisplayModal();
  });
  await page.locator('#btn-time-display-chat').click();
  await page.waitForFunction(()=>document.body.dataset.companionChat==='1');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{
    ChatApp.activityChatWidth=15;
    ChatApp.syncActivityChatLayout();
    ChatApp.getRosterProfile('A').displayName='sKy'+'longName'.repeat(14);
    setTypists(['A']);
  });
  await page.waitForTimeout(240);
  const layout=await bar.evaluate(el=>{
    const label=el.querySelector('.typing-bar-users-inner'), text=label.querySelector('strong').firstChild;
    const range=document.createRange(); range.setStart(text,0); range.setEnd(text,1);
    const glyph=range.getBoundingClientRect(), bounds=label.getBoundingClientRect();
    return {line:el.getBoundingClientRect().height,firstVisible:glyph.left>=bounds.left-1 && glyph.right<=bounds.right && glyph.width>0,
      opacity:getComputedStyle(label).opacity,ellipsis:getComputedStyle(label).textOverflow,clipped:label.scrollWidth>label.clientWidth};
  });
  assert.deepEqual(layout,{line:24,firstVisible:true,opacity:'1',ellipsis:'ellipsis',clipped:true});
  assert.equal(await page.locator('#msg-input').inputValue(),'Retained draft');
  const cleared=await page.evaluate(()=>{
    const app=ChatApp, empty=()=>app.typingBarEl.hidden && !app.typingBarUsersEl.textContent;
    app.roomRosterMembershipsReady=false; app.renderOnlineIndicator();
    const waiting=empty();
    app.roomRosterMembershipsReady=true; setTypists(['B']);
    app.detachOnlineIndicator();
    return [waiting,empty()];
  });
  assert.deepEqual(cleared,[true,true],'Membership loading and detaching clear stale names and dots together');
  assert.deepEqual(errors,[]);
  await context.close();
  console.log('PASS',viewport.width,'typing line hydration, remount, ten swaps, lists, mode changes, rapid restart, narrow companion and stale cleanup');
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',headless:true});
  try { await check(browser,false); await check(browser,true); } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});

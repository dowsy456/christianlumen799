/* Offline appearance and input checks. Use the bundled test account only. */
"use strict";
const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const {chromium}=require("playwright");
const mock=require("../tests/firebase-mock.js");

(async()=>{
 const b=await chromium.launch({channel:process.env.BROWSER_CHANNEL||"chrome",headless:true});
 try {
  for(const [width,height,touch] of [[1440,900,false],[1366,768,false],[390,844,true],[320,480,true],[740,390,true]]) {
   const c=await b.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch});
   await c.addInitScript(mock);
   await c.route(/^https?:/,r=>r.fulfill({body:"null",contentType:"application/json"}));
   const p=await c.newPage(),errors=[];
   p.on("pageerror",e=>errors.push(e.message));
   p.setDefaultTimeout(10000);
   await p.goto(pathToFileURL(path.resolve(__dirname,"../index.html")).href);
   await p.waitForFunction(()=>document.documentElement.dataset.appReady==="true");
   assert.equal(await p.isVisible("#depth-backdrop"),false);
   await p.evaluate(()=>{
    const s=__testDatabase.values,now=Date.now();
    s.users.peer={code:"peer",username:"Kai",displayName:"Kai"};
    s.roomMembers.test.peer=true;
    const text="mIXed cAse and café";
    s.messages={test:{
     a:{userCode:"peer",username:"Kai",text,createdAt:now-50000},
     b:{userCode:"TEST-USER",username:"Test",text:"Ok!",createdAt:now-40000},
     c:{userCode:"TEST-USER",username:"Test",text:"I am replying to a message.",replyTo:{key:"a",text,userCode:"peer",username:"Kai"},createdAt:now-30000},
     d:{userCode:"TEST-USER",username:"Test",text:"A very long message in this conversation. ".repeat(8),createdAt:now-20000}
    }};
   });
   await p.fill("#login-email","vincenzo.brogna@students.pittstonarea.com");
   await p.click("#btn-go-login");await p.fill("#login-code","TEST-USER");await p.click("#btn-login");
   await p.waitForFunction(()=>ChatApp.currentUser&&document.querySelector(".room-row"));
   if (!touch) {
    await p.waitForSelector(".home-dashboard[data-compact='0'] .home-tool-card");
    for (const [x,y] of [[4,height-4],[width-4,4]]) {
     await p.mouse.move(x,y);
     await p.waitForTimeout(510);
     const result=await p.evaluate(()=>{
      const cards=[...document.querySelectorAll(".home-tool-card")];
      return cards.map((panel,i)=>{
       const rect=panel.getBoundingClientRect(),angle=new DOMMatrix(getComputedStyle(panel).transform).m14;
       const title=panel.querySelector(".home-card-title").getBoundingClientRect();
       const input=panel.querySelector("button:not([hidden]),input");
       const fits=title.left>=rect.left+8&&title.right<rect.right-5&&title.top>rect.top+6;
       let hit=true;
       if (input&&input.offsetWidth) {
        const b=input.getBoundingClientRect();
        hit=b.left>rect.left+4&&b.right<rect.right-4&&input.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
       }
       return {fits,hit,bent:i%2?angle<0:angle>0,visible:rect.top>0&&rect.bottom<innerHeight&&rect.right<innerWidth};
      });
     });
     assert.ok(result.length===4&&result.every(row=>Object.values(row).every(Boolean)),JSON.stringify(result));
    }
   }
   await p.evaluate(async()=>{await ChatApp.openRoom("test",{quiet:true});ChatApp.closeToast();await document.fonts.ready});
   await p.waitForFunction(()=>document.querySelectorAll("#messages-inner .msg-row.own").length===3);
   await p.waitForTimeout(590);
   const audit=await p.evaluate(()=>{
    const q=s=>document.querySelector(s),box=e=>e.getBoundingClientRect(),css=e=>getComputedStyle(e);
    const rows=Array.from(document.querySelectorAll("#messages-inner>.msg-row"));
    const senderColors=rows.map(r=>css(r.querySelector(".bubble-name")).color);
    return {
     fits:rows.map(r=>{
      const a=box(r.querySelector(".msg-avatar")),b=box(r.querySelector(".bubble"));
      const rect=box(r);
      return [b.left>=a.right-1,b.left>=rect.left-1,b.right<=rect.right+1,r.scrollWidth<=r.clientWidth+3];
     }), senderColors, text:q(".bubble-text").textContent,
     font:css(q(".bubble-text")).fontFamily,face:document.fonts.check('440 15px "DM Sans"'),
     layers:[...q("#depth-backdrop").children].every(n=>css(n).backgroundImage.includes("data:image/webp")&&css(n).pointerEvents==="none"),
     width:document.documentElement.scrollWidth,
     bar:box(q("#room-toolbar")).width,
     ownReply:box(q(".own .reply-preview")).left>=box(q(".own.has-reply .msg-avatar")).right-1
    }
   });
   assert.equal(new Set(audit.senderColors).size,1);
   assert.equal(audit.text,"mIXed cAse and café");
   assert.ok(audit.face&&audit.font.startsWith('"DM Sans"')&&audit.layers&&audit.ownReply&&audit.fits.flat().every(Boolean)&&audit.bar<=width+1&&audit.width===width,JSON.stringify(audit));
   await p.fill("#msg-input","Do Not Lose Me");
   if(touch) {
    assert.equal(await p.locator("[data-monitor-view]").count(),0);
    await p.tap("#room-search-input");
    assert(await p.evaluate(()=>document.activeElement.id==="room-search-input"));
    await p.evaluate(()=>{ChatApp.closeRoomSearch();document.activeElement.blur()});
    assert.equal(await p.locator("#depth-reflection.lit").count(),0);
   }else{
    assert.match(await p.locator("body > .app").evaluate(el=>getComputedStyle(el).filter), /#depth-edge/);
    const rect=await p.locator("#btn-send").boundingBox();
    await p.mouse.move(50,height/2);
    await p.waitForTimeout(590);
    const coords=()=>p.evaluate(()=>[...document.querySelector("#depth-backdrop").children].map(n=>new DOMMatrix(n.style.transform).m41));
    const projected=()=>p.evaluate(()=>{
     const matrix=new DOMMatrix(getComputedStyle(document.querySelector(".app > .card")).transform);
     const targets=["#btn-send","#btn-side-settings","#btn-room-plus","#rooms-mode-toggle","#btn-members"];
     const hit=targets.filter(id=>document.querySelector(id)?.offsetWidth).map(id=>{
      const el=document.querySelector(id),r=el.getBoundingClientRect();
      return [id,el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))];
     });
     const edges=["#sidebar-nav-surface","#members-sidebar"].map(id=>{
      const el=document.querySelector(id);
      return new DOMMatrix(getComputedStyle(el).transform).m14;
     });
     return {hit,edges,x:matrix.m14,overflow:document.documentElement.scrollWidth-innerWidth};
    });
    const left=await coords(),start=await projected();
    await p.mouse.move(width-35,height/2);
    await p.waitForTimeout(590);
    const right=await coords();
    assert.ok(left[0]>0&&left[1]>left[0]&&right[0]<0&&right[1]<right[0]);
    const end=await projected(),send=await p.locator("#btn-send").boundingBox();
    assert.ok(start.x>0&&end.x<0&&Math.abs(rect.x-send.x)<=12&&Math.abs(rect.y-send.y)<=12);
    for (const v of [start,end]) {
     assert.ok(v.edges[0]>0&&v.edges[1]<0&&v.overflow===0&&v.hit.length>=4&&v.hit.every(row=>row[1]),JSON.stringify(v));
    }
    await p.waitForTimeout(80);assert.deepEqual(await coords(),right);
    await p.emulateMedia({reducedMotion:"reduce"});
    await p.mouse.move(44,33);
    await p.waitForTimeout(130);
    assert.deepEqual(await coords(),[0,0]);
    assert.equal(await p.locator("[data-monitor-view]").count(),0);
    assert.equal(await p.locator(".app>.card").evaluate(e=>e.style.transform),"");
    assert.equal(await p.locator("#depth-reflection.lit").count(),0);
    await p.emulateMedia({reducedMotion:"no-preference"});
   }
   await p.evaluate(()=>{
    const t=document.createElement("canvas");t.width=8;t.height=8;
    const g=t.getContext("2d");g.fillStyle="#467837";g.fillRect(0,0,8,8);
    ChatApp.applyAppBackground({dataURL:t.toDataURL()},{persist:false});
   });
   await p.waitForFunction(()=>document.body.dataset.hasBg==="1"&&document.getElementById("depth-backdrop").hidden);
   if(!touch) {
    await p.mouse.move(width-20,50);
    await p.waitForTimeout(390);
    assert.equal(await p.locator("[data-monitor-view]").count(),1);
    await p.evaluate(()=>ChatApp.applyCursorCurve(false));
    await p.waitForFunction(()=>!document.body.hasAttribute("data-monitor-view"));
    assert.equal(await p.locator("body > .app").evaluate(el=>getComputedStyle(el).filter),"none");
    assert.equal(await p.locator("#depth-reflection.lit").count(),1);
    assert(await p.locator("#depth-backdrop").isHidden());
    await p.evaluate(()=>ChatApp.applyCursorCurve(true));
    await p.waitForFunction(()=>document.body.hasAttribute("data-monitor-view"));
   }
   await p.evaluate(()=>ChatApp.clearAppBackground());
   await p.waitForSelector("#depth-backdrop",{state:"visible"});
   assert.equal(await p.inputValue("#msg-input"),"Do Not Lose Me");
   assert.deepEqual(errors,[]);
   console.log("Passed",width,height,touch?"touch":"mouse");
   await c.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});


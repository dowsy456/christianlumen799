"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const {webcrypto,createHash,createHmac} = require("node:crypto");
const read = file => fs.readFileSync(path.join(__dirname, "..", file), "utf8").replace(/\r/g,"");
const MiB = 1048576, endpoint = "https://files.example", origin = "https://chat.example";
const descriptor = size => ({provider:"b2-worker-v1", objectKey:"attachments/a/b/0-fixture",size});
const globals = {URL,crypto:webcrypto,TextEncoder,TextDecoder,Blob,Response,Headers,Request,AbortController,clearTimeout,
  setTimeout:(cb,ms)=>setTimeout(cb,ms < 10000 ? 1 : ms)};
function client(fetch, extra = {}) {
  const app = {register(){},fileUploadLimitLoaded:true};
  const ctx = vm.createContext({...globals, ChatApp:app, CHAT_FILE_CONFIG:{endpoint}, fetch, ...extra});
  for (const script of ["core/config","media/binary-transfer","media/viewer"]) vm.runInContext(read("js/"+script+".js"), ctx);
  return app;
}
test("transient GET, incomplete 200 and equal-length corruption retry without saving an error payload",async()=>{
  let requests=0;
  const app=client(async (url,options)=>{
    requests++;
    if (requests===1) return new Response(null,{status:503});
    if (requests===2) return new Response("abc");
    if (requests===3) return new Response("abcd");
    assert.equal(options.cache,"reload");
    return new Response("abce");
  });
  const digest=app.newFileDigest(4);
  await digest.add(new Blob(["abce"]),0);
  const file={...descriptor(4),sha256BlocksV1:await digest.finish()};
  const blob=await app.fetchExternalBlob(file);
  assert.equal(await blob.text(),"abce");assert.equal(requests,4);
  const wrong=client(async()=>new Response("abcd"));
  await assert.rejects(wrong.fetchExternalBlob(file), {code:"FILE_INTEGRITY"});
  const empty=client(async()=>new Response(new Blob([])));
  assert.equal((await empty.fetchExternalBlob(descriptor(0))).size,0);
});
test("range mismatches, abort and missing completion receipts fail closed", async()=>{
  let attempts=0;
  const app=client(async()=>{attempts++;return new Response("x",{status:206,headers:{"Content-Range":"bytes 1-1/2"}});});
  await assert.rejects(app.fetchExternalBlob(descriptor(40*MiB)), /Incomplete/);
  assert.equal(attempts,4);
  const controller=new AbortController();controller.abort();
  await assert.rejects(app.fetchExternalBlob(descriptor(10),{signal:controller.signal}),{name:"AbortError"});
  assert.equal(attempts,4);
  let cleanup=false;
  app.transferExternalPart=async()=>{};
  app.externalFileRequest=async route=>{
    if(route==="/sign")return {objectKey:"attachments/a/b/0-fixture"};
    if(route==="/delete")cleanup=true;
    return {};
  };
  await assert.rejects(app.uploadExternalBlob(new Blob(["test"]),{path:"attachments/a/b/0"}), /Confirmation/);
  assert.ok(cleanup);
});
test("private Firebase Storage fallback after B2 and KV caps uses the same Worker and verifies multipart, playback, Android and delete",async()=>{
  const source=read("backend/storage-worker.mjs");
  assert.ok(read("README.md").includes(source.trim()), "deployable and documented Workers must agree");
  const env={B2_KEY_ID:"fixture",B2_APP_KEY:"not-a-real-key",B2_BUCKET:"fixture-bucket",B2_REGION:"us-west-004",
    FIREBASE_BUCKET:"test.firebasestorage.app",FIREBASE_HMAC_ID:"test-id",FIREBASE_HMAC_SECRET:"test-only",
    FILE_BACKUP:{get(){throw Error("daily quota reached");},put(){},delete(){},list(){}},ALLOWED_ORIGINS:origin};
  const parts=new Map(), signs=[];let bytes,removed=false,googleRequests=0,failGoogle=false;
  const backend=async(raw, options={})=>{
    const u=new URL(raw), q=u.searchParams;
    if (u.pathname==="/admin/fileUploadLimitMB.json") return Response.json(2048);
    if (u.hostname.endsWith(".backblazeb2.com")) return new Response("<Error><Code>transaction_cap_exceeded</Code></Error>",{status:403});
    assert.equal(u.hostname,"storage.googleapis.com");googleRequests++;
    assert.match(u.pathname,/^\/test\.firebasestorage\.app\/chat-backup\/(?:attachments\/a\/b\/0|html\/a\/file)-fb1-/);
    const date=q.get("X-Goog-Date"),scope=date.slice(0,8)+"/auto/storage/goog4_request";
    assert.equal(q.get("X-Goog-Credential"), "test-id/"+scope);
    const sig=q.get("X-Goog-Signature");
    const query=u.search.slice(1).split("&X-Goog-Signature=")[0];
    let key="GOOG4"+env.FIREBASE_HMAC_SECRET;
    for(const value of scope.split("/"))key=createHmac("sha256",key).update(value).digest();
    const type=options.headers["Content-Type"];
    const canonical=[options.method,u.pathname,query,(type?"content-type:"+type+"\n":"")+"host:storage.googleapis.com\n",type?"content-type;host":"host","UNSIGNED-PAYLOAD"].join("\n");
    assert.equal(sig,createHmac("sha256",key).update(["GOOG4-HMAC-SHA256",date,scope,createHash("sha256").update(canonical).digest("hex")].join("\n")).digest("hex"));
    if(failGoogle)return new Response(null,{status:403});
    if(q.has("uploads"))return new Response("<UploadId>test-upload</UploadId>");
    if(options.method==="HEAD")return bytes?new Response(null,{headers:{"Content-Length":bytes.length}}):new Response(null,{status:404});
    if(options.method==="PUT"){
      const number=Number(q.get("partNumber"));
      const buf=Buffer.from(await new Response(options.body).arrayBuffer());
      parts.set(number,buf);
      return new Response(null,{headers:{ETag:number===1?'"provider_Tag-1"':'"'+createHash("md5").update(buf).digest("hex")+'"'}});
    }
    if(options.method==="POST"){
      assert.match(options.body,/<PartNumber>1<\/PartNumber>.*<PartNumber>2<\/PartNumber>/);
      assert.ok(options.body.includes("<ETag>&quot;provider_Tag-1&quot;</ETag>"));
      bytes=Buffer.concat([parts.get(1),parts.get(2)]);
      return new Response("<CompleteMultipartUploadResult/>");
    }
    if(options.method==="GET"){
      if(options.headers.Range)return new Response(bytes.subarray(0,3),{status:206,headers:{"Content-Range":"bytes 0-2/"+bytes.length}});
      return new Response(bytes);
    }
    if(options.method==="DELETE"){removed=true;return new Response(null,{status:204});}
    throw Error("Unexpected request");
  };
  const worker=vm.runInNewContext(source.replace("export default {","globalThis.worker = {"),{...globals,fetch:backend});
  const go=async (url,options={})=>{
    const req=new Request(url,{...options,headers:{...options.headers,Origin:origin}});
    if(url.endsWith("/sign"))signs.push(JSON.parse(options.body).storageBackend || "b2");
    return worker.fetch(req,env);
  };
  const app=client(go);
  app.transferExternalPart=async (url,blob,type,signal,progress,relay)=>{
    assert.equal(relay,true);assert.ok(url.startsWith("/transfer?ticket="));
    const response=await go(endpoint+url,{method:"POST",body:blob,signal});
    assert.equal(response.status,200);progress(blob.size);
    return response.headers.get("ETag");
  };
  const file=new Blob([new Uint8Array(8*MiB).fill(77),"tail"],{type:"video/mp4"});
  const stored=await app.uploadExternalBlob(file,{path:"attachments/a/b/0"});
  assert.deepEqual(signs,["b2","kv","firebase"]);assert.match(stored.objectKey,/-fb1-/);
  assert.ok(!JSON.stringify(stored).includes("test-only"));
  assert.deepEqual(await (await app.fetchExternalBlob(stored)).arrayBuffer(),await file.arrayBuffer());
  const url=app.getExternalBlobURL(stored);
  const partial=await go(url,{headers:{Range:"bytes=0-2"}});
  assert.equal(partial.status,206);assert.equal(await partial.text(),"MMM");
  const handoff=await go(url+"?download="+encodeURIComponent("Mý Photo.mp4"));
  assert.match(handoff.headers.get("Content-Disposition"),/^attachment;.*filename\*=UTF-8''M%C3%BD%20Photo.mp4$/);
  assert.equal(handoff.headers.get("Content-Type"),"application/octet-stream");
  await app.deleteExternalBlob(stored);assert.ok(removed);assert.ok(googleRequests>=8);
  failGoogle=true;
  await assert.rejects(app.uploadExternalBlob(file,{path:"html/a/file"}), {code:"FILE_STORAGE_UNAVAILABLE"});
  assert.equal(signs.length,6, "no provider loops");
});
test("Android WebView hands off only large external files to the configured Worker", async()=>{
  const links=[];
  const app=client(null,{ChatAppNativeInfo:{platform:"android"},document:{createElement(){return {click(){links.push(this.href);},remove(){}};},body:{appendChild(){}}}});
  assert.equal(app.openAndroidFileDownload(descriptor(20*MiB),"a.bin"),false);
  assert.equal(app.openAndroidFileDownload({...descriptor(20*MiB+1),downloadURL:"https://invalid.example"},"d & ö.bin"),true);
  assert.equal(new URL(links[0]).origin,endpoint);assert.equal(new URL(links[0]).searchParams.get("download"),"d & ö.bin");
});

/* Real Chromium, isolated temp profile, CDP over loopback, no dependencies. */
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),{spawn}=require("node:child_process"),{pathToFileURL}=require("node:url"),assert=require("node:assert/strict");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<250;i++){try{const r=await fn();if(r)return r}catch{}await sleep(100)}throw Error("timed out")}
(async()=>{
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"investlab-ai-"));const downloads=path.join(tmp,"downloads");await fs.mkdir(downloads);
const chrome=spawn("google-chrome",["--headless=new","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--no-first-run","--remote-debugging-port=0","--user-data-dir="+path.join(tmp,"profile"),"about:blank"],{stdio:["ignore","ignore","pipe"]});
let stderr="";chrome.stderr.on("data",b=>{stderr=(stderr+b.toString()).slice(-4000)});
let ws;
try{
const port=await until(async()=> (await fs.readFile(path.join(tmp,"profile","DevToolsActivePort"),"utf8")).split("\n")[0]).catch(e=>{throw Error("Chromium startup: "+e.message+"; exit="+chrome.exitCode+"; stderr="+stderr)});
const target=await until(async()=> (await (await fetch("http://127.0.0.1:"+port+"/json/list")).json()).find(x=>x.type==="page"));
ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener("open",r,{once:true});ws.addEventListener("error",j,{once:true})});
let id=0;const pending=new Map(),requests=[],exceptions=[];
ws.addEventListener("message",e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [r,j]=pending.get(m.id);pending.delete(m.id);m.error?j(Error(JSON.stringify(m.error))):r(m.result)}if(m.method==="Network.requestWillBeSent")requests.push(m.params.request.url);if(m.method==="Runtime.exceptionThrown")exceptions.push(m.params.exceptionDetails.text)});
const call=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,[r,j]);ws.send(JSON.stringify({id:n,method,params}))});
const ev=async expression=>{const r=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value};
const click=async selector=>{assert.equal(await ev("document.querySelector("+JSON.stringify(selector)+").disabled === true"),false);await ev("document.querySelector("+JSON.stringify(selector)+").click()")};
const input=async raw=>ev("(()=>{const x=document.getElementById('raw');x.value="+JSON.stringify(raw)+";x.dispatchEvent(new Event('input',{bubbles:true}));})()");
await call("Runtime.enable");await call("Network.enable");await call("Page.enable");
await call("Page.setDownloadBehavior",{behavior:"allow",downloadPath:downloads});
await call("Page.navigate",{url:pathToFileURL(path.resolve("long-risk-research.html")).href});
await until(()=>ev("document.getElementById('riskCounts').textContent.includes('판단 불가')"));
await click("#riskSample");assert.match(await ev("document.getElementById('riskStatus').textContent"),/가상 예제/);
assert.match(await ev("document.getElementById('riskCounts').textContent"),/미확인 13/);
const {root}=await call("DOM.getDocument");const {nodeId}=await call("DOM.querySelector",{nodeId:root.nodeId,selector:"#riskFile"});
await call("DOM.setFileInputFiles",{nodeId,files:[path.resolve(process.env.RISK_SUMMARY)]});
await until(()=>ev("document.getElementById('riskStatus').textContent.includes('과거 연구 요약')"));
assert.match(await ev("document.getElementById('riskCounts').textContent"),/미확인 13/);
assert.match(await ev("document.getElementById('riskDynamics').textContent"),/정기수집 준비 0 \/ 7/);
await call("DOM.setFileInputFiles",{nodeId,files:[path.resolve(process.env.RISK_DOMAIN_SUMMARY)]});
await until(()=>ev("document.querySelectorAll('#riskDomains article').length===10"));
assert.match(await ev("document.getElementById('riskDomains').textContent"),/직전 기록일 없음/);
assert.equal(await ev("document.querySelectorAll('#riskHistory article').length"),1);
assert.match(await ev("document.getElementById('riskHistory').textContent"),/2회/);
for(const width of [360,390,768,1280]){await call("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:width<600});await sleep(100);assert.equal(await ev("document.documentElement.scrollWidth<=innerWidth+1"),true)}
const invalid=path.join(tmp,"invalid.json");await fs.writeFile(invalid,'{"format":"invalid"}');
await call("DOM.setFileInputFiles",{nodeId,files:[invalid]});
await until(()=>ev("document.getElementById('riskStatus').textContent.includes('가져오기 실패')"));
assert.match(await ev("document.getElementById('riskCounts').textContent"),/판단 불가/);
await click("#riskClear");assert.match(await ev("document.getElementById('riskStatus').textContent"),/연구 요약 없음/);
assert.deepEqual(requests.filter(u=>/^https?:/i.test(u)),[]);assert.deepEqual(exceptions,[]);
console.log("Risk dashboard E2E OK: synthetic, actual pinned aggregate, invalid import, reset, 4 viewport widths, no external page requests");
}finally{if(ws)ws.close();chrome.kill();await sleep(300);await fs.rm(tmp,{recursive:true,force:true}).catch(()=>{})}
})().catch(e=>{console.error(e);process.exitCode=1});

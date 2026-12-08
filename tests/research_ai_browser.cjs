/* Real Chromium, isolated temp profile, CDP over loopback, no dependencies. */
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),{spawn}=require("node:child_process"),{pathToFileURL}=require("node:url"),assert=require("node:assert/strict");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){try{const r=await fn();if(r)return r}catch{}await sleep(100)}throw Error("timed out")}
(async()=>{
const tmp=await fs.mkdtemp(path.join(os.tmpdir(),"investlab-ai-"));const downloads=path.join(tmp,"downloads");await fs.mkdir(downloads);
const chrome=spawn("google-chrome",["--headless","--no-sandbox","--disable-gpu","--disable-background-networking","--no-first-run","--remote-debugging-port=0","--user-data-dir="+path.join(tmp,"profile"),"about:blank"],{stdio:"ignore"});
let ws;
try{
const port=await until(async()=> (await fs.readFile(path.join(tmp,"profile","DevToolsActivePort"),"utf8")).split("\n")[0]);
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
await call("Page.navigate",{url:pathToFileURL(path.resolve("research-ai.html")).href});
await until(()=>ev("Boolean(window.INVESTLAB_RESEARCH&&document.getElementById('prompt').textContent)"));
assert.equal(await ev("document.getElementById('export').disabled"),true);
await click("#sample");await click("#preview");assert.equal(await ev("document.querySelectorAll('.claim').length"),2);assert.equal(await ev("document.querySelector('.match').textContent"),"수치 일치");
const raw=await ev("document.getElementById('raw').value");const packet=JSON.parse(raw);
await click("[data-claim-id='example-1']");await click("#export");
const notePath=path.join(downloads,"investlab-research-note.json");const note=await until(async()=>JSON.parse(await fs.readFile(notePath,"utf8")));
assert.equal(note.claims.length,1);assert.equal(note.claims[0].id,"note-1");assert.equal(note.claims[0].claim,undefined);assert.equal(note.claims[0].eligible_for_risk_signal,false);
await input(raw+" ");assert.equal(await ev("document.getElementById('export').disabled"),true);assert.equal(await ev("document.querySelectorAll('.claim').length"),0);
packet.claims[0].numeric.value++;packet.claims[1].claim="<img src=x onerror=alert(1)>";await input(JSON.stringify(packet));await click("#preview");assert.equal(await ev("document.querySelector('.mismatch').textContent"),"수치 불일치");assert.equal(await ev("document.querySelectorAll('.claim img').length"),0);
await click("[data-claim-id='example-2']");await click("#includeRaw");await fs.unlink(notePath);await click("#export");const rawNote=await until(async()=>JSON.parse(await fs.readFile(notePath,"utf8")));assert.equal(rawNote.claims[0].original_id,"example-2");assert.equal(rawNote.claims[0].claim,packet.claims[1].claim);
await input('{"format":"a","format":"b"}');await click("#preview");assert.equal(await ev("document.getElementById('export').disabled"),true);assert.match(await ev("document.getElementById('status').textContent"),/검증 실패/);
const file=path.join(tmp,"sample.json");await fs.writeFile(file,raw);
const {root}=await call("DOM.getDocument");const {nodeId}=await call("DOM.querySelector",{nodeId:root.nodeId,selector:"#file"});await call("DOM.setFileInputFiles",{nodeId,files:[file]});
await until(()=>ev("document.getElementById('raw').value.length>100"));await click("#preview");assert.equal(await ev("document.querySelectorAll('.claim').length"),2);
for(const width of [360,390,768,1280]){await call("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:width<600});await sleep(100);assert.equal(await ev("document.documentElement.scrollWidth<=innerWidth+1"),true,"horizontal overflow "+width)}
await click("[data-claim-id='example-1']");await click("#addLibrary");assert.match(await ev("document.getElementById('libraryStatus').textContent"),/추가 1개/);
await click("#addLibrary");assert.match(await ev("document.getElementById('libraryStatus').textContent"),/동일 파일 내용 1개/);
await click("#libraryBackup");const libraryPath=path.join(downloads,"investlab-research-library.json");const libraryFile=await until(async()=>JSON.parse(await fs.readFile(libraryPath,"utf8")));assert.equal(libraryFile.notes.length,1);
const tree=await call("DOM.getDocument");const lid=(await call("DOM.querySelector",{nodeId:tree.root.nodeId,selector:"#libraryFile"})).nodeId;
await click("[data-library-remove='0']");await call("DOM.setFileInputFiles",{nodeId:lid,files:[libraryPath]});
await until(()=>ev("document.getElementById('libraryStatus').textContent.includes('추가 1개')"));
assert.match(await ev("document.getElementById('libraryResults').textContent"),/재검증 불가/);
await click("#includeRaw");await click("#addLibrary");assert.match(await ev("document.getElementById('libraryResults').textContent"),/현재: 수치 일치/);
await fs.unlink(libraryPath);await click("#libraryBackup");assert.match(await ev("document.getElementById('libraryStatus').textContent"),/동의해야/);
await click("#libraryRawConsent");await click("#libraryBackup");assert.equal((await until(async()=>JSON.parse(await fs.readFile(libraryPath,"utf8")))).notes.length,2);
await click("#librarySummary");const summaryPath=path.join(downloads,"investlab-research-storage-summary.json");const summary=await until(async()=>JSON.parse(await fs.readFile(summaryPath,"utf8")));assert.equal(summary.notes.length,1);assert.equal(summary.notes[0].claims[0].claim,undefined);assert.equal(summary.notes[0].claims[0].original_id,undefined);assert.match(await ev("document.getElementById('libraryStatus').textContent"),/서버 전송 없음/);
await click("#clear");assert.equal(await ev("document.getElementById('raw').value"),"");assert.equal(await ev("document.getElementById('export').disabled"),true);
await click("#scenarioSample");await click("#scenarioCalc");assert.match(await ev("document.getElementById('scenarioResults').textContent"),/-14.50%/);
assert.equal(await ev("document.getElementById('scenarioExport').disabled"),true);await click("#scenarioConsent");await click("#scenarioExport");
const scenarioPath=path.join(downloads,"investlab-hypothetical-result.json");const scenario=await until(async()=>JSON.parse(await fs.readFile(scenarioPath,"utf8")));assert.equal(scenario.return_bps,-1450);assert.equal(scenario.portfolio_writes,0);
await ev("(()=>{const e=document.getElementById('scenarioRaw');e.value='{}';e.dispatchEvent(new Event('input',{bubbles:true}));})()");assert.equal(await ev("document.getElementById('scenarioExport').disabled"),true);await click("#scenarioCalc");assert.match(await ev("document.getElementById('scenarioStatus').textContent"),/계산 실패/);
await click("#scenarioClear");assert.equal(await ev("document.getElementById('scenarioRaw').value"),"");
assert.deepEqual(requests.filter(u=>/^https?:/i.test(u)),[]);assert.deepEqual(exceptions,[]);
console.log("Chromium E2E OK: sample, validation, selected file download, raw opt-in, edit invalidation, mismatch, inert text, duplicate rejection, file import, 4 viewport widths, reset, library duplicate/backup/restore/raw opt-in, storage summary download, hypothetical calculation/consent/export/invalidation, no external page requests");
}finally{if(ws)ws.close();chrome.kill();await sleep(300);await fs.rm(tmp,{recursive:true,force:true}).catch(()=>{})}
})().catch(e=>{console.error(e);process.exitCode=1});

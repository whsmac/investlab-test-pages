import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readStatementFile,buildStatementPreview,TEMPLATE_CSV,createStatementPreviewUi} from '../src/ui/pilot-statement-preview-ui.mjs';
const data=()=>({version:1,accounts:[{id:'a',name:'A'}],entries:[],watchlist:[]});
const row={reference:'D1',sequence:'1',date:'20261201',type:'DEPOSIT',currency:'USD',postCash:'100',page:'1',amount:'100',symbol:'',qty:'',price:'',settlementAmount:'',postQty:'',commissionUsd:'',toCurrency:'',toAmount:'',toPostCash:''};
const csv=TEMPLATE_CSV+Object.keys(row).map(k=>row[k]).join(',')+'\r\n';
const file=(name='source.csv',text=csv)=>({name,size:Buffer.byteLength(text),arrayBuffer:async()=>new TextEncoder().encode(text).buffer});
test('reads UTF-8 locally and refuses unvalidated native formats',async()=>{assert.equal((await readStatementFile(file()))[0].reference,'D1');for(const name of ['a.pdf','a.xlsx','a.xls','a.exe'])await assert.rejects(()=>readStatementFile(file(name)));await assert.rejects(()=>readStatementFile({...file(),size:8000001}));});
test('preview compares cash and holdings, no mutation',async()=>{const db=data(),rows=await readStatementFile(file());const p=buildStatementPreview(db,rows,{broker:'samsung',accountId:'a',accountVerified:true});assert.equal(p.before.cash.USD,0);assert.equal(p.after.cash.USD,100);assert.equal(p.result.addedCount,1);assert.equal(db.entries.length,0);assert.throws(()=>buildStatementPreview(db,[{...rows[0],postCash:'99'}],{broker:'samsung',accountId:'a',accountVerified:true}),/잔고/);});
function setup(){
 const ids=['statementRows','statementHoldings','statementResult','statementCounts','statementCash','statementLimit','statementStatus','statementAnalyze','statementFile','statementVerified','statementAccount','statementBroker','statementClear','statementTemplate'];
 const elem=()=>({value:'',checked:false,hidden:false,disabled:false,textContent:'',children:[],handlers:{},replaceChildren(){this.children=[];},append(o){this.children.push(o);},addEventListener(k,f){this.handlers[k]=f;}});
 const nodes=Object.fromEntries(ids.map(k=>[k,elem()]));
 let owner='u',db=data(),authorize=async()=>owner;
 const ui=createStatementPreviewUi({getLedger:()=>db,authorize:()=>authorize(),getOwner:()=>owner,doc:{getElementById:id=>nodes[id],createElement:elem}});
 ui.refresh();nodes.statementFile.files=[file()];nodes.statementBroker.value='samsung';nodes.statementVerified.checked=true;
 return {nodes,ui,db,setOwner:v=>owner=v,setAuthorize:v=>authorize=v,click:()=>nodes.statementAnalyze.handlers.click()};
}
test('preview shown after authorization, change clears, no mutation',async()=>{const a=setup();await a.click();assert.equal(a.nodes.statementResult.hidden,false);assert.match(a.nodes.statementCash.textContent,/USD 0 → 100/);assert.equal(a.db.entries.length,0);a.nodes.statementBroker.handlers.change();assert.equal(a.nodes.statementResult.hidden,true);assert.equal(a.nodes.statementVerified.checked,false);});
test('stale asynchronous work after account change cannot show data',async()=>{const a=setup();let resolve;a.setAuthorize(()=>new Promise(r=>resolve=r));const pending=a.click();a.setOwner('other');a.ui.invalidate({clearFile:true});resolve('u');await pending;assert.equal(a.nodes.statementResult.hidden,true);assert.equal(a.nodes.statementRows.children.length,0);});
test('account confirmation mandatory, authorization failure cannot reveal preview',async()=>{const a=setup();a.nodes.statementVerified.checked=false;await a.click();assert.equal(a.nodes.statementResult.hidden,true);a.nodes.statementVerified.checked=true;a.setAuthorize(async()=>{throw Error('denied');});await a.click();assert.match(a.nodes.statementStatus.textContent,/denied/);assert.equal(a.nodes.statementResult.hidden,true);});
test('ledger integrates inside existing entry panel and no write action exists',()=>{const s=readFileSync(new URL('../pilot-ledger.html',import.meta.url),'utf8');assert.match(s,/id="statementPanel"/);assert.match(s,/원장 일괄등록 \(원본 검증 후 활성화\)/);assert.match(s,/statementUi\.refresh\(\)/);assert.match(s,/requireLocalLedgerOwner\(owner\)/);});

test('both PDF entrypoints use the same versioned dispatch, registration remains locked',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const version='20261206-r4';
 const ledger=read('pilot-ledger.html'),diag=read('statement-pdf-test.html'),ui=read('src/ui/pilot-statement-preview-ui.mjs'),diagnostic=read('src/ui/pilot-pdf-diagnostic.mjs'),dispatch=read('src/ledger/pilot-samsung-pdf-dispatch.mjs');
 assert.ok(ledger.includes('pilot-statement-preview-ui.mjs?v='+version));assert.ok(diag.includes('pilot-pdf-diagnostic.mjs?v='+version));
 for(const s of [ui,diagnostic]){assert.ok(s.includes('pilot-samsung-pdf-dispatch.mjs?v='+version));assert.ok(s.includes('SAMSUNG_DISPATCH_VERSION'));assert.ok(s.includes('extractSamsungStatementPdf(pages)'));}
 assert.ok(dispatch.includes("SAMSUNG_DISPATCH_VERSION='"+version+"'"));assert.ok(dispatch.includes('extractSamsungClippedLayout(pages)'));assert.ok(ledger.includes('const STATEMENT_REGISTRATION_ENABLED=false;'));
});

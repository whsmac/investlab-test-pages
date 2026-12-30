import test from 'node:test';
import assert from 'node:assert/strict';
import {readIssues,evaluate} from '../src/phase25/records.mjs';
const issued={symbol:'SPX',model:'legacy',created:'2026-01-06T09:00:00.000Z',date:'2026-01-05',values:[100,101,103]};
const rows=issued.values.map((close,i)=>({close,date:'2026-01-0'+(i+5)}));
test('retain dated legacy records, exclude missing timestamps, invalid values and evidence available after issue',()=>{
 const invalid=[{created:null},{created:'bad'},{created:'2026-01-04T09:00:00.000Z'},
  {reviewed:'2026-01-07'},{availableAt:'2026-01-06T12:00:00.000Z'},{values:[100,0]}].map(p=>({...issued,...p}));
 for(const r of invalid)assert.deepEqual(evaluate(r,rows),[]);
 assert.deepEqual(readIssues(JSON.stringify([null,issued,...invalid])),{records:[issued],rejected:7});
 assert.deepEqual(readIssues('{'),{records:[],rejected:1});
 assert.equal(evaluate(issued,rows).length,2);
});
test('corrected bases and invalid or repeated sessions cannot be scored as future outcomes',()=>{
 assert.deepEqual(evaluate(issued,[{...rows[0],close:101},...rows.slice(1)]),[]);
 for(const patch of [{date:rows[0].date},{close:NaN},{date:'invalid'},{close:-5}])
  assert.deepEqual(evaluate(issued,[rows[0],{...rows[1],...patch},rows[2]]),[]);
});

test('v3 is the single UI default and compares only issued outcomes against the same base close',async()=>{
 const {chosenModel,models}=await import('../src/analysis/phase25-market-forecast.mjs');
 const {issuedBins}=await import('../src/phase25/records.mjs');
 assert.equal(chosenModel(null),'consensus');
 assert.equal(chosenModel('median'),'median');
 const model=models.consensus,entry={...issued,model};
 const bins=history=>issuedBins([entry,entry],history,{symbol:'SPX',model,compareHold:true});
 assert.deepEqual(bins(rows.slice(0,1)),[]);
 const [[i,b]]=bins(rows.slice(0,2));
 assert.equal(i,1);
 assert.equal(b.count,1);
 assert.equal(b.error,0);
 assert.equal(b.holdError,100*Math.abs(100/101-1));
 assert.deepEqual(bins([rows[0],{...rows[1],breakBefore:true}]),[]);
});

test('v3 retains first public display evidence across recalculations without storing raw fields',async t=>{
 const {record,archiveKey}=await import('../src/phase25/records.mjs');
 const storage=new Map();
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)
 }});
 t.after(()=>original?Object.defineProperty(globalThis,'localStorage',original):delete globalThis.localStorage);
 const input={id:'us10y',fields:[5.064],unit:'%',source:'Yahoo Finance',estimated:false,date:issued.date};
 const result={model:'consensus',actual:[rows[0]],estimates:rows.slice(1),coverage:{used:[input]}};
 const save=()=>record('SPX',[rows[0]],new Date(issued.created),result);
 save();
 const frozen=storage.get(archiveKey);
 const [entry]=readIssues(frozen).records;
 assert.equal(entry.evidence[0].display,'5.064 %');
 assert.ok(!('fields' in entry.evidence[0]));
 result.estimates=[{close:102},{close:103}];
 assert.equal(save(),'recalculated');
 assert.equal(storage.get(archiveKey),frozen);
});

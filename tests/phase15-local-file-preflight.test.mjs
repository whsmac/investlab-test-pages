import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {LOCAL_FILE_PLAN,filePreflight} from '../tools/phase15-local-file-preflight.mjs';
import {priorityBatch} from '../tools/phase15-priority-batch.mjs';
import {loadCurrentReviewPlan} from '../tools/phase15-review-plan.mjs';
const asOf='2026-12-29';
const temp=fn=>{const d=mkdtempSync(join(tmpdir(),'phase15-preflight-'));try{return fn(d);}finally{rmSync(d,{recursive:true,force:true});}};
test('B171 exact manifest covers all 15 history gaps and contract references, distinguishes actual saved vs temporary and user-held files',()=>{
 const plan=LOCAL_FILE_PLAN,ids=[...new Set(plan.flatMap(x=>x.ids))].sort(),expected=[...priorityBatch(loadCurrentReviewPlan()).history.map(x=>x.id),'contracts_table','contracts_band'].sort();
 assert.equal(plan.length,38);assert.equal(new Set(plan.map(x=>x.name)).size,38);assert.deepEqual(ids,expected);
 assert.equal(plan.filter(x=>x.storage==='library-saved').length,29);assert.equal(plan.filter(x=>x.storage==='prior-temporary-read').length,7);assert.equal(plan.filter(x=>x.storage==='existing-user-file').length,2);
 assert.ok(plan.filter(x=>x.storage!=='existing-user-file').every(x=>/^[a-f0-9]{64}$/.test(x.sha)&&x.bytes>0));
 assert.ok(plan.filter(x=>x.storage==='existing-user-file').every(x=>x.sha===null&&x.bytes===null));
});
test('B159 missing, size/hash mismatch and directory are explicit; no unrelated file output',()=>temp(d=>{
 const r0=filePreflight(d,{asOf});assert.equal(r0.counts.missing,38);assert.equal(r0.libraryExact,0);
 const [a,b,c]=LOCAL_FILE_PLAN.filter(r=>r.storage==='library-saved');
 writeFileSync(join(d,a.name),'wrong-size');writeFileSync(join(d,b.name),Buffer.alloc(b.bytes));mkdirSync(join(d,c.name));
 writeFileSync(join(d,'unrelated-user-secret.txt'),'do not read');
 const r=filePreflight(d,{asOf});
 assert.equal(r.files.find(x=>x.name===a.name).state,'different-size-edition');assert.equal(r.files.find(x=>x.name===b.name).state,'different-hash-edition');assert.equal(r.files.find(x=>x.name===c.name).state,'not-regular-file');
 assert.equal(r.libraryExact,0);assert.ok(!JSON.stringify(r).includes('unrelated-user-secret'));assert.ok(!JSON.stringify(r).includes(d));
}));
test('B159 VIX pair uses existing parser, partial pair and newer/different aggregate cannot imply prior hash or acceptance',()=>temp(d=>{
 writeFileSync(join(d,'VIX_History.csv'),'DATE,OPEN,HIGH,LOW,CLOSE\n12/07/2026,10,12,9,11\n12/08/2026,11,13,10,12\n');
 let r=filePreflight(d,{asOf});assert.equal(r.vixPair.state,'pair-missing-or-unreadable');assert.equal(r.files.find(x=>x.name==='VIX_History.csv').state,'pair-comparison-required');
 writeFileSync(join(d,'VIXCLS.csv'),'observation_date,VIXCLS\n2026-12-07,11\n2026-12-08,12\n');
 r=filePreflight(d,{asOf});assert.equal(r.vixPair.state,'different-or-partial-pair');assert.equal(r.vixPair.matchingCloses,2);assert.equal(r.vixPair.differentCloses,0);assert.equal(r.libraryExact,0);
 assert.ok(r.files.filter(x=>x.ids.includes('vix')).every(x=>x.state==='different-or-partial-pair'));
 writeFileSync(join(d,'VIXCLS.csv'),'bad');r=filePreflight(d,{asOf});assert.equal(r.vixPair.state,'pair-format-or-date-failed');
}));
test('B186 B125 and B185 aggregate receipts are separately labelled, never hash or formal acceptance',async()=>{
 const {classifyVixPair}=await import('../tools/phase15-local-file-preflight.mjs');
 const periods=Object.fromEntries(['1d','1w','1m','6m','1y','3y'].map(x=>[x,{available:true}]));
 const a={overlap:{first:'1990-01-02',last:'2026-12-24',matchingCloses:9345,differentCloses:0,cboeOnly:0,fredOnly:1},periods};
 assert.equal(classifyVixPair(a),'b185-source-aggregate-match-not-hash');
 assert.equal(classifyVixPair({...a,overlap:{...a.overlap,last:'2026-12-08',matchingCloses:9333}}),'prior-aggregate-match-not-hash');
 assert.equal(classifyVixPair({...a,overlap:{...a.overlap,differentCloses:1}}),'different-or-partial-pair');
 assert.equal(classifyVixPair({...a,overlap:{...a.overlap,fredOnly:2}}),'different-or-partial-pair');
});

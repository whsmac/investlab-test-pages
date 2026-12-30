// Offline cross-check only. Keep tracker acceptance and research usage separate.
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {igSettlement} from '../src/phase25/reference-evidence.mjs';
import {audit} from './phase25-tracker-audit.mjs';

export function sourceReview(ledger,overlay){
 assert.ok(['B234','B246'].includes(overlay.batch));
 assert.equal(ledger.cells.length,354);
 assert.equal(overlay.rows.length,61);
 const cells=new Map(ledger.cells.map(r=>[r.itemId+'@'+r.criterion,r]));
 const notes=new Map(overlay.rows.map(r=>[r.key,r]));
 assert.equal(cells.size,354);
 assert.equal(notes.size,61);
 for(const row of overlay.rows)assert.equal(cells.get(row.key)?.decision,row.formalDecision);
 return trackerDefinitions.map(({id,label})=>{
  const key=id+'@value_source',cell=cells.get(key),note=notes.get(key);
  assert.ok(cell&&['pass','fail','blocked'].includes(cell.decision));
  assert.equal(!!note,cell.decision!=='pass');
  return {id,label,decision:cell.decision,reason:note?.originalCause??cell.note,
   references:note?.refs.map(r=>r.batch+'/'+r.pointer)??[]};
 });
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const ref='4082b03635ebf9a3f839eaa292722b6feed7ba70';
 const ledger=JSON.parse(await readFile(new URL('../docs/phase15-b192-live-acceptance-20261229.json',import.meta.url)));
 const read=name=>JSON.parse(execFileSync('git',['show',ref+':docs/phase15-'+name+'-20261229.json']));
 const previous=read('b234-evidence-overlay'),overlay=read('b246-evidence-overlay');
 assert.equal(overlay.batch,'B246');
 assert.equal(overlay.rows.flatMap(r=>r.refs).length,41);
 for(const row of previous.rows){
  const updated=overlay.rows.find(r=>r.key===row.key);
  assert.equal(updated.originalCause,row.originalCause);
  for(const p of row.refs)assert.ok(updated.refs.some(v=>v.batch===p.batch&&v.pointer===p.pointer));
 }
 const cdx=read('b248-cdx-source-review');
 const [ig]=cdx.notes;
 assert.equal(ig.status,'separate-settlement-reference');
 for(const key of ['instrument','asOf','source','url','maturity','unit','kind'])assert.equal(ig[key],igSettlement[key]);
 assert.equal(ig.rawPrice,igSettlement.value);
 assert.equal(ig.publishedAt.slice(0,10),igSettlement.published);
 const sources=sourceReview(ledger,overlay);
 for(const [i,n] of cdx.notes.entries()){
  const row=sources.find(r=>r.id+'@value_source'===n.key);
  row.references.push('B248/notes/'+i+' ('+n.status+')');
 }
 const fngRef='6c955a1f66bfbb54c5a4691b3558c026ab5c77ba';
 const fng=JSON.parse(execFileSync('git',['show',fngRef+':docs/phase15-b250-fng-public-20261229.json']));
 assert.equal(fng.key,'fear_greed@value_source');
 sources.find(r=>r.id===fng.id).references.push('B250/rows/0 (Alternative.me 공개 보고)');
 const {results,reads,date,etfs}=await audit(process.argv[2],new Date(process.argv[3]??Date.now()));
 const rows=sources.map(r=>({...r,usage:Object.fromEntries(Object.entries(results).map(([symbol,v])=>{
  const item=v.definitions.find(d=>d.id===r.id);
  return [symbol,{model:v.model,asOf:v.asOf,role:item.role,used:item.used,observation:item.observation,reference:item.reference,reason:item.reason}];
 }))}));
 console.log(JSON.stringify({ref,fngRef,date,reads,rows,etfs},null,2));
}

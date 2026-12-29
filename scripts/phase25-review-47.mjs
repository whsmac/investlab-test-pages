// Offline cross-check only. Keep tracker acceptance and research usage separate.
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {audit} from './phase25-tracker-audit.mjs';

export function sourceReview(ledger,overlay){
 assert.equal(overlay.batch,'B234');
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
 const ref='ad0976b5646028e2cb2d5a7dee1637a7b0eaf770';
 const ledger=JSON.parse(await readFile(new URL('../docs/phase15-b192-live-acceptance-20261229.json',import.meta.url)));
 const overlay=JSON.parse(execFileSync('git',['show',ref+':docs/phase15-b234-evidence-overlay-20261229.json']));
 const sources=sourceReview(ledger,overlay);
 const {results,reads,date}=await audit(process.argv[2],new Date(process.argv[3]??Date.now()));
 const rows=sources.map(r=>({...r,usage:Object.fromEntries(Object.entries(results).map(([symbol,v])=>{
  const item=v.definitions.find(d=>d.id===r.id);
  return [symbol,{model:v.model,asOf:v.asOf,role:item.observation?.role??'보류',reason:item.reason}];
 }))}));
 console.log(JSON.stringify({ref,date,reads,rows},null,2));
}

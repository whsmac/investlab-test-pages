// Reuse the user's already integrated B224 handoff; never fetch the links.
// All results are source metadata, not new observations or independent proof.
import {pathToFileURL} from 'node:url';
import {readCollectorJson} from './phase15-local-input.mjs';
import {inventoryReferences,pcCorroboration,leadTimeSource,ndxReferences,cdxSettlement} from '../src/market/phase15-muse-b224-evidence.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {parsePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
const key=r=>JSON.stringify([r.id,r.sourceUrl,r.asOf,r.kind,r.outcome,r.reason]);
const basis=Object.freeze({'micron-accounting':'2026-12-03','samsung-accounting':'2026-09-30','sk-accounting':'2026-09','distribution-dram':'2026-04'});
export function prepareMuseReferenceNotes({completedAt,publicHistory=null}={}){
 const rows=[],push=(id,sourceUrl,asOf,kind,outcome,reason)=>rows.push({id,sourceUrl,asOf,kind,outcome,reason,checkedAt:completedAt,origin:'archive-review'});
 for(const r of inventoryReferences)push('inventory',r.url,basis[r.id]??null,r.kind.startsWith('보고')?'보고':'추정','different-definition','wrong-metric');
 // Same PC OEM range was already represented. Corroboration only.
 push('inventory',pcCorroboration.url,null,'보고/추정','existing-reference','prior-edition');
 push('inventory',leadTimeSource,null,'보고','different-definition','wrong-metric');
 for(const r of ndxReferences)push('nasdaq100_growth_margin',r.url,null,'전망 추정','different-definition','wrong-metric');
 push('cdx_hy',cdxSettlement.url,cdxSettlement.valuation,'보고','different-definition','wrong-metric');
 const day=new Date(Date.parse(completedAt)+9*3600000).toISOString().slice(0,10);
 const h=publicHistory===null?null:parsePublicResearchHistory(publicHistory,Date.parse(completedAt));
 const old=new Set(h?.references.filter(r=>r.archiveDays.includes(day)).map(key)??[]);
 const distinct=[...new Map(rows.map(r=>[key(r),r])).values()];
 const items=distinct.filter(r=>!old.has(key(r)));
 return {notes:preparePublicResearchNotes({completedAt,items}),duplicateReferences:rows.length-distinct.length,sameDayAlreadyRecorded:distinct.length-items.length,collectionExecuted:false,stored:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{const [path]=process.argv.slice(2);console.log(JSON.stringify(prepareMuseReferenceNotes({completedAt:new Date().toISOString(),publicHistory:path?await readCollectorJson(path):null}),null,2));}
 catch{console.error('기존 Muse 참고자료 점검 오류');process.exitCode=1;}
}

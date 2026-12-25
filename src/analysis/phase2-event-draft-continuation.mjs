// Private unregistered research draft editions, deliberately separate from registered notebook records.
import {revisionArchiveBodyText} from './phase2-event-revision-archive.mjs';
export const EVENT_DRAFT_ARCHIVE='event-notebook-draft-v1';
export const EVENT_DRAFT_FIELDS=Object.freeze(['nbId','nbTitle','nbReason','nbEvidenceId','nbUrl','nbSourceVersion','nbPublished','nbAvailable','nbEconomicTurningDate','nbPeriodFrom','nbPeriodTo','nbClaim','nbRelated','nbNoteKind','nbNoteText','nbNoteDomain','nbNoteRelatedDate','nbNoteAuthor','nbReferenceType','nbReferenceUrl','nbStance','nbClaimType','nbDeclaredOrigin','nbDomain','nbEditorLabel']);
const FORMAT='INVESTLAB_PRIVATE_EVENT_DRAFT_V1';
const check=ok=>{if(!ok)throw Error('연구 초안 판본 또는 대상 불일치');};
const plain=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const text=(x,n=5000)=>typeof x==='string'&&x.length<=n&&!x.includes('\u0000');
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const instant=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const json=x=>JSON.stringify(canonical(x));
const digest=async str=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str))),b=>b.toString(16).padStart(2,'0')).join('');
export const eventDraftEqual=(a,b)=>json(a)===json(b);
export function validateEventDraft(d){
 check(plain(d,['context','fields','officialRelease'])&&typeof d.officialRelease==='boolean');
 const c=d.context;
 check(plain(c,['event','action','recordId','recordVersion'])&&plain(c.event,['id','ticker','date'])&&text(c.event.id,300)&&c.event.id.length>0&&['NDX','SPX'].includes(c.event.ticker)&&day(c.event.date));
 check(['create','append','annotate','complete','reopen'].includes(c.action));
 check(c.action==='create'?c.recordId===null&&c.recordVersion===null:text(c.recordId,300)&&c.recordId.length>0&&Number.isInteger(c.recordVersion)&&c.recordVersion>0&&c.recordVersion<=500);
 check(plain(d.fields,EVENT_DRAFT_FIELDS)&&EVENT_DRAFT_FIELDS.every(k=>text(d.fields[k],k==='nbNoteText'||k==='nbClaim'?20000:5000)));
 check(d.fields.nbNoteKind!=='attachment'&&d.fields.nbStance!==''&&d.fields.nbDomain!=='' && (d.officialRelease||EVENT_DRAFT_FIELDS.filter(k=>!['nbDomain','nbStance','nbEditorLabel'].includes(k)).some(k=>d.fields[k].trim())));
 check(new TextEncoder().encode(json(d)).length<=64000);
 return structuredClone(d);
}
function entryCheck(entry,i,prior,now){
 check(plain(entry,['researchId','version','status','recordedAt','draft'])&&entry.researchId===EVENT_DRAFT_ARCHIVE&&entry.version===i&&instant(entry.recordedAt)&&Date.parse(entry.recordedAt)<=Date.parse(now)&&(!prior||entry.recordedAt>=prior.recordedAt));
 check(['draft','retired'].includes(entry.status));
 if(entry.status==='draft'){validateEventDraft(entry.draft);check(!prior||prior.status!=='draft'||!eventDraftEqual(prior.draft,entry.draft));}
 else check(entry.draft===null&&prior?.status==='draft');
}
async function rowFor(entry,ordinal,previousHash,owner){
 const key='evrev_'+await digest(JSON.stringify(EVENT_DRAFT_ARCHIVE))+'_v'+ordinal;
 const body_text=revisionArchiveBodyText({ordinal,number:FORMAT,previousHash,entry});
 return {user_id:owner,archive_id:EVENT_DRAFT_ARCHIVE,ordinal,row_key:key,previous_hash:previousHash,row_hash:await digest(body_text),body_text};
}
export async function reviewEventDraftRows(rows,{owner,asOf,checkpoint}={}){
 check(typeof owner==='string'&&owner.length>0&&instant(asOf)&&Array.isArray(rows)&&rows.length<=500);
 let previousHash=null,prior=null;
 for(let j=0;j<rows.length;j++){
  const r=rows[j],i=j+1;
  check(r?.user_id===owner&&r.archive_id===EVENT_DRAFT_ARCHIVE&&r.ordinal===i&&typeof r.body_text==='string'&&r.body_text.length<=70000);
  const body=JSON.parse(r.body_text);entryCheck(body.entry,i,prior,asOf);
  check(eventDraftEqual(r,await rowFor(body.entry,i,previousHash,owner)));
  prior=body.entry;previousHash=r.row_hash;
 }
 if(checkpoint!==undefined){
  check(plain(checkpoint,['count','headHash'])&&Number.isInteger(checkpoint.count)&&checkpoint.count>=0&&checkpoint.count<=rows.length);
  check(checkpoint.count===0?checkpoint.headHash===null:rows[checkpoint.count-1].row_hash===checkpoint.headHash);
 }
 return {count:rows.length,checkpoint:{count:rows.length,headHash:previousHash},latest:prior?structuredClone(prior):null,ready:prior?.status==='draft',registered:false,modelEligible:false};
}
export async function nextEventDraftRow(rows,{owner,asOf,checkpoint,draft,retire=false}={}){
 check(checkpoint!==undefined);
 const previous=await reviewEventDraftRows(rows,{owner,asOf,checkpoint});
 check(eventDraftEqual(previous.checkpoint,checkpoint)&&rows.length<500);
 const entry={researchId:EVENT_DRAFT_ARCHIVE,version:rows.length+1,status:retire?'retired':'draft',recordedAt:asOf,draft:retire?null:validateEventDraft(draft)};
 if(!retire&&previous.latest?.status==='draft'&&eventDraftEqual(previous.latest.draft,entry.draft))return null;
 entryCheck(entry,entry.version,previous.latest,asOf);
 return rowFor(entry,entry.version,previous.checkpoint.headHash,owner);
}

// Compact cumulative index of already generated, sanitized diagnostic files.
// Does not contain market values, private account identifiers or write receipts.
import {parseIntakeRunHistory,compareIntakeRunHistory} from '../src/market/phase15-intake-run-index.mjs';
export {parseIntakeRunHistory,compareIntakeRunHistory};
import {createHash} from 'node:crypto';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {intakeRoutePlan,SECTION_AUDIT_FEEDS} from '../src/market/phase15-intake-route-plan.mjs';
const ids=intakeRoutePlan().map(r=>r.id),sections=Object.keys(SECTION_AUDIT_FEEDS);
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const kst=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,10);
const check=x=>{if(!x)throw Error('invalid-intake-run-history');};
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
function row(id,checks,omitted=0){
 const m=new Map();
 for(const c of checks)m.set(c.status,(m.get(c.status)??0)+1);
 return {id,checks:checks.length,omitted,sources:new Set(checks.map(c=>c.sourceUrl).filter(Boolean)).size,
  httpFailures:checks.filter(c=>c.httpStatus!==null).length,statusCounts:[...m].sort(([a],[b])=>a.localeCompare(b))};
}
export function intakeRunRecord(audit){
 check(audit?.format==='P15_TRACKER_INTAKE_AUDIT_1'&&utc(audit.completedAt));
 const p=parseIntakeAuditPreview(audit,Date.parse(audit.completedAt));
 const items=ids.map(id=>row(id,p.items.get(id),p.itemOmitted.get(id)));
 const sectionRows=sections.map(id=>row(id,p.sectionChecks.get(id)??[],p.sectionOmitted.get(id)??0));
 const normalized={completedAt:p.completedAt,items:ids.map(id=>[id,p.items.get(id),p.itemOmitted.get(id)]),
  sections:sections.map(id=>[id,p.sectionChecks.get(id)??[],p.sectionOmitted.get(id)??0])};
 const projectionDigest=createHash('sha256').update(JSON.stringify(canonical(normalized))).digest('hex');
 return {completedAt:p.completedAt,checkedOn:kst(p.completedAt),projectionDigest,items,sections:sectionRows};
}
export function appendIntakeRunHistory(previous,audit,{knownAt=audit?.completedAt}={}){
 check(utc(knownAt));
 const h=previous===null?{format:'P15_INTAKE_RUN_HISTORY_1',tracked:47,runs:[],stored:false,formalOutcome:null}:parseIntakeRunHistory(previous,Date.parse(knownAt));
 const r=intakeRunRecord(audit);check(r.completedAt<=knownAt);
 const found=h.runs.find(x=>x.completedAt===r.completedAt);
 if(found){check(same(found,r));return h;}
 h.runs.push(r);h.runs.sort((a,b)=>a.completedAt.localeCompare(b.completedAt));
 return parseIntakeRunHistory(h,Date.parse(knownAt));
}

// Union validated cumulative diagnostics from registered run artifacts. An
// identical timestamp is not enough: the complete projected record must agree.
// Never discard older runs or relax the existing size/count limits.
export function mergeIntakeRunHistories(histories,{knownAt}={}){
 check(utc(knownAt)&&Array.isArray(histories)&&histories.length<=130);
 const runs=new Map();
 for(const raw of histories){
  if(raw===null)continue;
  for(const r of parseIntakeRunHistory(raw,Date.parse(knownAt)).runs){
   const previous=runs.get(r.completedAt);
   if(previous)check(same(previous,r));else runs.set(r.completedAt,r);
  }
 }
 return parseIntakeRunHistory({format:'P15_INTAKE_RUN_HISTORY_1',tracked:47,runs:[...runs.values()].sort((a,b)=>a.completedAt.localeCompare(b.completedAt)),stored:false,formalOutcome:null},Date.parse(knownAt));
}

// Persistence boundary contract, not a database migration, collector or storage implementation.
// Keep a chosen canonical route per item; allow versioned corrections, reject conflicting re-use of an identity.
import {byId} from './phase15-registry.mjs';
import {validDay} from './phase15-model.mjs';
const text=s=>typeof s==='string'&&s.trim().length>0;
const utc=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(s)&&Number.isFinite(Date.parse(s))&&validDay(s.slice(0,10))&&Number(s.slice(11,13))<24&&Number(s.slice(14,16))<60&&Number(s.slice(17,19))<60;
const safeUrl=s=>{try{const x=new URL(s);return x.protocol==='https:'&&!x.username&&!x.password;}catch{return false;}};
const clone=x=>structuredClone(x);
const kindOf=id=>byId.get(id)?.kind;
function validValue(kind,v){
 if(kind==='range')return v&&Number.isFinite(v.lower)&&Number.isFinite(v.upper)&&v.lower<=v.upper;
 if(kind==='multi')return v&&Number.isFinite(v.growth)&&Number.isFinite(v.margin);
 return Number.isFinite(v)&&(!(kind==='price'||kind==='multiple')||v>0);
}
export function validateSnapshot(row,canonicalRouteById,{asOfNow=new Date(),schema=null}={}){
 const id=row?.itemId,def=byId.get(id);
 if(!def||id==='vix'||id==='vxn')throw Error('미등록 또는 오프라인 한정 항목');
 const allowed=canonicalRouteById.get(id);
 if(!allowed||row.route!==allowed)throw Error('허용된 단일 경로 없음 또는 불일치');
 if(!validValue(kindOf(id),row.value)||!text(row.unit)||row.unit!==(schema?.unit??def.unit)||!validDay(row.asOf)||!utc(row.collectedAt)||!text(row.source)||!safeUrl(row.sourceUrl)||typeof row.estimated!=='boolean'||!text(row.method)||!text(row.version))throw Error('관측값/필수 출처·판본·시각 필드 오류');
 if(schema&&(row.itemId!==schema.id||row.route!==schema.route||row.source!==schema.source||row.sourceUrl!==schema.sourceUrl||row.method!==schema.method||row.basis!==schema.basis))throw Error('확정 원천·단위·산식 계약 불일치');
 const collected=Date.parse(row.collectedAt);
 if(!Number.isFinite(asOfNow.getTime())||collected>asOfNow.getTime()||row.asOf>row.collectedAt.slice(0,10))throw Error('미래 관측/수집 금지');
 if(def.kind==='multi'){
  // Target date is not the issue/observation date. Preserve several quarters in one edition.
  if(typeof row.forecast!=='boolean'||!validDay(row.targetDate)||!text(row.basis)||(!row.forecast&&row.targetDate>row.asOf)||row.forecast&&!row.estimated)throw Error('실적·전망 목표일/기준/추정 구분 오류');
 }else if(def.estimate===true&&!row.estimated)throw Error('추정 표시 누락');
 if(def.kind==='range'&&(row.estimated||row.forecast===true))throw Error('목표범위 실제 효력일만 허용');
 return clone(row);
}
const same=(a,b)=>JSON.stringify(Object.keys(a).sort().map(k=>[k,a[k]]))===JSON.stringify(Object.keys(b).sort().map(k=>[k,b[k]]));
export function appendSnapshot(log,row,canonicalRouteById,options){
 const next=validateSnapshot(row,canonicalRouteById,options);
 const prior=log.find(r=>r.itemId===next.itemId&&r.asOf===next.asOf&&r.version===next.version&&(kindOf(next.itemId)!=='multi'||r.targetDate===next.targetDate));
 if(prior){if(!same(prior,next))throw Error('동일 판본 충돌 — 정정은 새 판본');return log.slice();}
 return [...log, next];
}
export function latestSnapshot(log,itemId,knownAt){
 if(!utc(knownAt))throw Error('가용 시각 오류');
 if(kindOf(itemId)==='multi')return {status:'복합형 판본별 투영 필요',row:null};
 const rows=log.filter(r=>r.itemId===itemId&&Date.parse(r.collectedAt)<=Date.parse(knownAt)).sort((a,b)=>b.asOf.localeCompare(a.asOf)||Date.parse(b.collectedAt)-Date.parse(a.collectedAt));
 if(rows.length>1&&rows[0].asOf===rows[1].asOf&&Date.parse(rows[0].collectedAt)===Date.parse(rows[1].collectedAt)&&rows[0].version!==rows[1].version)return {status:'판본 충돌',row:null};
 return {status:rows.length?'조회 가능':'자료 없음',row:rows[0]?clone(rows[0]):null};
}
const reasonCodes=new Set(['NO_DATA','LATE','TIMEOUT','NETWORK','RATE_LIMIT','SCHEMA_MISMATCH','PARSE_ERROR','VALIDATION_ERROR','SOURCE_UNAVAILABLE','AUTH_REQUIRED','PERMISSION_DENIED','ERROR','UNKNOWN']);
export function safeCollectionReason(status,code){
 if(status==='success')return null;
 return typeof code==='string'&&(reasonCodes.has(code)||/^HTTP_[45][0-9]{2}$/.test(code))?code:'UNKNOWN';
}
export function appendCollectionEvent(events,event,canonicalRouteById,{asOfNow=new Date()}={}){
 const {itemId,route,at,status}=event||{};
 if(itemId==='vix'||itemId==='vxn'||!canonicalRouteById.has(itemId)||canonicalRouteById.get(itemId)!==route||!utc(at)||Date.parse(at)>asOfNow.getTime()||!['success','failed','delayed'].includes(status))throw Error('수집 이벤트 오류');
 if(status!=='success'&&!text(event.reasonCode))throw Error('실패·지연 원인 코드 필요');
 // Log status only; no response body, credentials, account or private data.
 return [...events,{itemId,route,at,status,reasonCode:safeCollectionReason(status,event.reasonCode)}];
}
export function collectionState(events,itemId,knownAt){
 if(!utc(knownAt))throw Error('가용 시각 오류');
 const rows=events.filter(r=>r.itemId===itemId&&Date.parse(r.at)<=Date.parse(knownAt)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 return {latest:rows[0]||null,lastSuccessAt:rows.find(r=>r.status==='success')?.at||null};
}

// Source eligibility remains caller-controlled via explicit approved canonical route.
// Preserve current actuals per target, and select one complete issue vintage for forward points.
// Never expose future collection or mix distinct method/basis/forecast editions.
export function structuredSnapshotRows(log,itemId,knownAt,canonicalRouteById){
 if(!utc(knownAt)||!['range','multi'].includes(kindOf(itemId)))throw Error('구조형 조회 기준 오류');
 const candidates=log.filter(r=>r.itemId===itemId&&utc(r.collectedAt)&&Date.parse(r.collectedAt)<=Date.parse(knownAt));
 const verified=candidates.map(r=>validateSnapshot(r,canonicalRouteById,{asOfNow:new Date(knownAt)}));
 const def=byId.get(itemId),kind=def.kind;
 const choose=(rows,key)=>{
  const grouped=new Map();
  for(const r of rows){const k=key(r),old=grouped.get(k);
   if(!old||Date.parse(r.collectedAt)>Date.parse(old.collectedAt)){grouped.set(k,r);continue;}
   if(Date.parse(r.collectedAt)===Date.parse(old.collectedAt)&&!same(r,old))throw Error('동시 가용 판본 충돌');
  }
  return [...grouped.values()];
 };
 const actual=choose(verified.filter(r=>r.forecast!==true),r=>kind==='range'?r.asOf:r.targetDate);
 let forecast=[];
 if(kind==='multi'){
  const forecasts=verified.filter(r=>r.forecast===true);
  if(forecasts.length){
   const newest=forecasts.map(r=>r.asOf).sort().at(-1),issues=forecasts.filter(r=>r.asOf===newest);
   // One issue/version only; if multiple editions at same issue date, pick a single latest collected edition.
   const last=issues.slice().sort((a,b)=>Date.parse(b.collectedAt)-Date.parse(a.collectedAt))[0];
   if(issues.some(r=>r.version!==last.version&&Date.parse(r.collectedAt)===Date.parse(last.collectedAt)))throw Error('전망 판본 충돌');
   forecast=choose(issues.filter(r=>r.version===last.version),r=>r.targetDate);
  }
 }
 const project=r=>({date:kind==='range'?r.asOf:r.targetDate,value:clone(r.value),asOf:r.asOf,collectedAt:r.collectedAt,source:r.source,sourceUrl:r.sourceUrl,version:r.version,estimated:r.estimated,forecast:r.forecast===true,basis:r.basis||null});
 const rows=actual.map(project).sort((a,b)=>a.date.localeCompare(b.date)),last=rows.at(-1);
 const forward=forecast.map(project).sort((a,b)=>a.date.localeCompare(b.date));
 if(kind==='multi'&&new Set([...rows,...forward].map(r=>r.basis)).size>1)throw Error('실적·전망 정의 혼합 금지');
 return {rows:[...rows,...forward],latestActual:last||null,forecastEdition:forward[0]?.version??null};
}

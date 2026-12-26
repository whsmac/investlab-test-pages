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
export function validateSnapshot(row,canonicalRouteById,{asOfNow=new Date()}={}){
 const id=row?.itemId,def=byId.get(id);
 if(!def||id==='vix'||id==='vxn')throw Error('미등록 또는 오프라인 한정 항목');
 const allowed=canonicalRouteById.get(id);
 if(!allowed||row.route!==allowed)throw Error('허용된 단일 경로 없음 또는 불일치');
 if(!validValue(kindOf(id),row.value)||!text(row.unit)||row.unit!==def.unit||!validDay(row.asOf)||!utc(row.collectedAt)||!text(row.source)||!safeUrl(row.sourceUrl)||typeof row.estimated!=='boolean'||!text(row.method)||!text(row.version))throw Error('관측값/필수 출처·판본·시각 필드 오류');
 const collected=Date.parse(row.collectedAt);
 if(!Number.isFinite(asOfNow.getTime())||collected>asOfNow.getTime()||row.asOf>row.collectedAt.slice(0,10))throw Error('미래 관측/수집 금지');
 if(def.estimate===true&&!row.estimated)throw Error('추정 표시 누락');
 return clone(row);
}
const same=(a,b)=>JSON.stringify(Object.keys(a).sort().map(k=>[k,a[k]]))===JSON.stringify(Object.keys(b).sort().map(k=>[k,b[k]]));
export function appendSnapshot(log,row,canonicalRouteById,options){
 const next=validateSnapshot(row,canonicalRouteById,options);
 const prior=log.find(r=>r.itemId===next.itemId&&r.asOf===next.asOf&&r.version===next.version);
 if(prior){if(!same(prior,next))throw Error('동일 판본 충돌 — 정정은 새 판본');return log.slice();}
 return [...log, next];
}
export function latestSnapshot(log,itemId,knownAt){
 if(!utc(knownAt))throw Error('가용 시각 오류');
 const rows=log.filter(r=>r.itemId===itemId&&Date.parse(r.collectedAt)<=Date.parse(knownAt)).sort((a,b)=>b.asOf.localeCompare(a.asOf)||Date.parse(b.collectedAt)-Date.parse(a.collectedAt));
 if(rows.length>1&&rows[0].asOf===rows[1].asOf&&Date.parse(rows[0].collectedAt)===Date.parse(rows[1].collectedAt)&&rows[0].version!==rows[1].version)return {status:'판본 충돌',row:null};
 return {status:rows.length?'조회 가능':'자료 없음',row:rows[0]?clone(rows[0]):null};
}
export function appendCollectionEvent(events,event,canonicalRouteById,{asOfNow=new Date()}={}){
 const {itemId,route,at,status}=event||{};
 if(!canonicalRouteById.has(itemId)||canonicalRouteById.get(itemId)!==route||!utc(at)||Date.parse(at)>asOfNow.getTime()||!['success','failed','delayed'].includes(status))throw Error('수집 이벤트 오류');
 if(status!=='success'&&!text(event.reasonCode))throw Error('실패·지연 원인 코드 필요');
 // Log status only; no response body, credentials, account or private data.
 return [...events,{itemId,route,at,status,reasonCode:status==='success'?null:event.reasonCode}];
}
export function collectionState(events,itemId,knownAt){
 if(!utc(knownAt))throw Error('가용 시각 오류');
 const rows=events.filter(r=>r.itemId===itemId&&Date.parse(r.at)<=Date.parse(knownAt)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
 return {latest:rows[0]||null,lastSuccessAt:rows.find(r=>r.status==='success')?.at||null};
}

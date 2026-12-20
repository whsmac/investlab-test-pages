// User-supplied, display-only historical notes. No source authentication or causal estimation.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {readForecastReview} from './phase2-forecast-review.mjs';
export const FORECAST_DETAIL_NOTE_FORMAT='INVESTLAB_FORECAST_DETAIL_NOTES_LOCAL_V1';
export const MAX_DETAIL_NOTE_BYTES=1000000;
const refFields=['seriesId','version','ticker','modelId','modelVersion','mode','baseDate','targetDate','issuedAt','recordedAt','inputAvailableThrough','inputHash','parametersHash'];
const noteFields=['id','reference','kind','sourceRef','availableAt','recordedAt','text'];
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const str=(s,max)=>typeof s==='string'&&s.length<=max&&s.trim().length>0&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(s);
const req=(ok,m)=>{if(!ok)throw Error(m);};
const key=r=>r.seriesId+'|'+r.version;
const kinds=['input-source','decision-basis','error-hypothesis'];
export function reviewForecastDetailNotes(raw,packet,{consent=false,asOf}={}){
 const data=readForecastReview(packet,{consent,asOf});
 req(exact(raw,['format','notes'])&&raw.format===FORECAST_DETAIL_NOTE_FORMAT&&Array.isArray(raw.notes)&&raw.notes.length<=500,'상세 자료 형식 확인 필요');
 const records=new Map(data.series.flat().map(r=>[key(r),r])),observations=new Map(data.observations.map(o=>[o.ticker+'|'+o.date,o]));
 const seen=new Set(),accepted=[],rejected=[];
 const cutoff=instant(asOf),today=new Date(cutoff).toISOString().slice(0,10);
 for(const n of raw.notes){
  req(exact(n,noteFields)&&typeof n.id==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(n.id)&&!seen.has(n.id)&&exact(n.reference,refFields)&&typeof n.reference.seriesId==='string'&&Number.isInteger(n.reference.version)&&kinds.includes(n.kind)&&str(n.sourceRef,500)&&str(n.text,4000)&&instant(n.availableAt)!==null&&instant(n.recordedAt)!==null,'상세 자료 식별·시각·원문 형식 또는 중복 오류');
  seen.add(n.id);
  const r=records.get(key(n.reference)),available=instant(n.availableAt),recorded=instant(n.recordedAt);
  let reason=null;
  if(!r||!refFields.every(k=>n.reference[k]===r[k]))reason='record-mismatch';
  else if(available>recorded||recorded>cutoff)reason='time-unavailable';
  else if(n.kind!=='error-hypothesis'&&(available>instant(r.inputAvailableThrough)||recorded>instant(r.issuedAt)))reason='not-preissue';
  else if(n.kind==='error-hypothesis'){
   const base=observations.get(r.ticker+'|'+r.baseDate),target=observations.get(r.ticker+'|'+r.targetDate);
   if(!base||base.close!==r.baseClose||instant(base.availableAt)>instant(r.inputAvailableThrough)||!target||r.targetDate>=today||instant(target.availableAt)>recorded||instant(r.recordedAt)>recorded)reason='target-unconfirmed';
  }
  if(reason)rejected.push({id:n.id,reason});
  else accepted.push({recordKey:key(r),id:n.id,kind:n.kind,sourceRef:n.sourceRef,availableAt:n.availableAt,recordedAt:n.recordedAt,text:n.text});
 }
 return {accepted,rejected,independentlyVerified:false,modelPromotionAllowed:false};
}

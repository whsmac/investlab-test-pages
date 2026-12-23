// Local scenario review log, not a forecast issuance or calibrated probability.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const SCENARIO_REVIEW_FORMAT='INVESTLAB_SCENARIO_REVIEW_LOCAL_V1';
export const TRIGGER_IDS=Object.freeze(['options','price','credit','fx','shock']);
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const note=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=1000;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(s);
const clone=x=>JSON.parse(JSON.stringify(x));
function bands(b){req(exact(b,['lowerPct','upperPct'])&&Number.isFinite(b.lowerPct)&&Number.isFinite(b.upperPct)&&b.lowerPct> -100&&b.lowerPct<b.upperPct&&b.upperPct<=10000,'상호배타적 수익률 경계 오류');return {decline:{min:-100,maxExclusive:b.lowerPct},sideways:{min:b.lowerPct,maxExclusive:b.upperPct},rise:{min:b.upperPct,maxExclusive:null}};}
function triggers(t){req(exact(t,TRIGGER_IDS)&&TRIGGER_IDS.every(k=>note(t[k])),'5개 재검토 조건 명시 필요');}
function https(s){try{const u=new URL(s);return typeof s==='string'&&s.length<=1000&&u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}}
export function reviewScenarioLog(p,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(p,['format','id','ticker','issuedAt','horizon','initialBands','conditions','rationale','reviews'])&&p.format===SCENARIO_REVIEW_FORMAT&&token(p.id)&&['NDX','SPX'].includes(p.ticker)&&instant(p.issuedAt)!==null&&instant(p.issuedAt)<=now&&[5,10,20,60,120,240].includes(p.horizon)&&note(p.rationale),'시나리오 형식 및 이용조건 오류');
 const original=bands(p.initialBands);triggers(p.conditions);req(Array.isArray(p.reviews)&&p.reviews.length<=100,'검토 이력 오류');
 let t=instant(p.issuedAt),current=clone(p.initialBands),state='initial',version=1;const history=[];
 for(const v of p.reviews){
  req(state!=='invalidate'&&exact(v,['reviewedAt','action','reason','checks','replacementBands'])&&instant(v.reviewedAt)!==null&&instant(v.reviewedAt)>t&&instant(v.reviewedAt)<=now&&['maintain','revise','invalidate','hold'].includes(v.action)&&note(v.reason)&&exact(v.checks,TRIGGER_IDS),'검토 시각/상태 오류');
  t=instant(v.reviewedAt);
  for(const k of TRIGGER_IDS){const c=v.checks[k];req(exact(c,['status','evidence','sourceUrl','availableAt'])&&['met','not-met','unknown'].includes(c.status),'재검토 조건 오류');if(c.status==='unknown'){req(c.evidence===null&&c.sourceUrl===null&&c.availableAt===null,'미확인 근거는 별도 확인 필요');}else req(note(c.evidence)&&https(c.sourceUrl)&&instant(c.availableAt)!==null&&instant(c.availableAt)<=t,'조건 근거/가용시각 오류');}
  const statuses=TRIGGER_IDS.map(k=>v.checks[k].status);
  req(v.action!=='maintain'||statuses.every(x=>x==='not-met'),'조건 충족 또는 미확인 시 유지 확정 보류');
  if(v.action==='revise'){bands(v.replacementBands);current=clone(v.replacementBands);version++;}else req(v.replacementBands===null,'수정 이외 경계 변경 금지');
  state=v.action;history.push({...clone(v),version,bands:bands(current),triggered:TRIGGER_IDS.filter(k=>v.checks[k].status==='met'),unknown:TRIGGER_IDS.filter(k=>v.checks[k].status==='unknown')});
 }
 return {id:p.id,ticker:p.ticker,issuedAt:p.issuedAt,horizon:p.horizon,original,current:bands(current),conditions:clone(p.conditions),rationale:p.rationale,history,state,version,sourceVerified:false,immutableArchive:false,probability:null,actualForecast:false,modelEligible:false,operationalAlert:false};
}
export function appendScenarioReview(p,review,opts){reviewScenarioLog(p,opts);const next={...clone(p),reviews:[...clone(p.reviews),clone(review)]};reviewScenarioLog(next,opts);return next;}

// Apply the same hypothetical return to historical boundaries, never to a live model.
export function compareScenarioBands(review,pct){
 req(Number.isFinite(pct)&&pct>=-100,'가정 수익률은 -100% 이상이어야 합니다.');
 const versions=[{version:1,at:review.issuedAt,bands:review.original},
  ...review.history.filter(v=>v.action==='revise').map(v=>({version:v.version,at:v.reviewedAt,bands:v.bands}))];
 return versions.map(({version,at,bands})=>({
  version,at,category:pct<bands.sideways.min?'decline':pct<bands.rise.min?'sideways':'rise'
 }));
}

export function scenarioCheckChanges(review){
 return review.history.map((v,i)=>{
  const previous=review.history[i-1];
  const cutoff=instant(previous?.reviewedAt??review.issuedAt);
  const checks=TRIGGER_IDS.map(key=>{
   const current=v.checks[key],prior=previous?.checks[key];
   const comparable=!!prior&&prior.status!=='unknown'&&current.status!=='unknown';
   return {key,previous:prior?.status??null,current:current.status,
    changed:comparable?prior.status!==current.status:null,
    newlyAvailable:current.status==='unknown'?null:instant(current.availableAt)>cutoff};
  });
  return {at:v.reviewedAt,checks};
 });
}

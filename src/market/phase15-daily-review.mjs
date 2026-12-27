import {INDICATORS} from './phase15-registry.mjs';
import {collectionPlan} from './phase15-recurring-policy.mjs';
import {validDay} from './phase15-model.mjs';
import {OFFICIAL_GAP_KEYS} from './phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from './phase15-recurring-receipts.mjs';
import {CURATED_REPORT_RECEIPTS} from './phase15-curated-report-receipts.mjs';
import {DAILY_REVIEW_LOG} from './phase15-daily-review-events.mjs';
export const DAILY_OUTCOMES=Object.freeze({
 'new-observation':'신규/정정/보강 관측 저장 확인','existing-reused':'기존 경로 재사용 확인','unchanged':'신규 관측 없음 확인','not-due':'미공표/휴장 확인','no-report':'조건 충족 보도 없음','rights-hold':'이용조건 보류','definition-hold':'정의 보류','failed':'점검 실패','offline-only':'온라인 수집 제외','not-checked':'점검 미실시'
});
const check=x=>{if(!x)throw Error('일일 점검 근거 오류');};
const exact=(o,keys)=>o&&typeof o==='object'&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const utc=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s)&&validDay(s.slice(0,10))&&Number.isFinite(Date.parse(s));
const kst=s=>new Date(Date.parse(s)+9*3600000).toISOString().slice(0,10);
const date=(d,day)=>typeof d==='string'&&(validDay(d)||/^\d{4}-(0[1-9]|1[0-2])$/.test(d))&&d<=day.slice(0,d.length);
const url=s=>{try{const u=new URL(s);return typeof s==='string'&&s.length<=800&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!/[<>\s]/.test(s)&&!Array.from(u.searchParams.keys()).some(k=>/token|api.?key|secret|auth|session|password/i.test(k));}catch{return false;}};
export function dailyReviewWorklist(){return INDICATORS.filter(d=>d.group!=='supplement'&&d.id!=='gold').map(d=>{const p=collectionPlan(d.id);return Object.freeze({id:d.id,label:d.label,mode:['vix','vxn'].includes(d.id)?'offline':p.state==='hold'?'web-review':p.state,route:p.route});});}
const receipts=[...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS,...CURATED_REPORT_RECEIPTS];
const noEvidence=new Set(['offline-only','not-checked']);
export function validateDailyRun(run,{manifest=receipts}={}){
 const work=dailyReviewWorklist(),items=new Map(work.map(x=>[x.id,x]));
 check(exact(run,['checkedOn','completedAt','items'])&&validDay(run.checkedOn)&&utc(run.completedAt)&&kst(run.completedAt)===run.checkedOn&&Array.isArray(run.items)&&run.items.length===work.length&&new Set(run.items.map(x=>x?.id)).size===work.length);
 for(const e of run.items){
  check(exact(e,['id','outcome','observedOn','sourceUrl','receiptKey'])&&items.has(e.id)&&Object.hasOwn(DAILY_OUTCOMES,e.outcome)&&(e.observedOn===null||date(e.observedOn,run.checkedOn))&&(e.sourceUrl===null||url(e.sourceUrl)));
  const w=items.get(e.id),o=e.outcome;
  check(w.mode==='offline'?o==='offline-only':o!=='offline-only');
  if(noEvidence.has(o)){check(e.observedOn===null&&e.sourceUrl===null&&e.receiptKey===null);continue;}
  if(o==='new-observation'){
   const m=manifest.filter(r=>r.id===e.id&&r.key===e.receiptKey);
   check(w.mode!=='reuse'&&m.length===1&&m[0].last===e.observedOn&&m[0].url===e.sourceUrl&&utc(m[0].collectedAt?.replace(/\+00:00$/,'Z'))&&kst(m[0].collectedAt)===run.checkedOn&&Date.parse(m[0].collectedAt)<=Date.parse(run.completedAt));
  }else{
   check(e.receiptKey===null&&e.sourceUrl!==null);
   if(o==='existing-reused')check(w.mode==='reuse'&&e.observedOn!==null);
   if(['no-report','rights-hold','definition-hold'].includes(o))check(w.mode==='web-review'&&e.observedOn===null);
   if(['not-due','failed'].includes(o))check(e.observedOn===null);
   if(o==='unchanged')check(e.observedOn!==null);
  }
 }
 return run;
}
export function dailyReviewView({knownAt=new Date().toISOString(),log=DAILY_REVIEW_LOG,manifest=receipts}={}){
 check(utc(knownAt)&&Array.isArray(log));let latest=null,previous=null;
 for(const run of log){validateDailyRun(run,{manifest});check(!previous||Date.parse(run.completedAt)>Date.parse(previous));previous=run.completedAt;if(Date.parse(run.completedAt)<=Date.parse(knownAt))latest=run;}
 const total=dailyReviewWorklist().length;
 if(!latest)return {total,checked:0,checkedOn:null,completedAt:null,stale:false,items:new Map()};
 const checked=latest.items.filter(e=>!noEvidence.has(e.outcome)).length;
 return {total,checked,offline:latest.items.filter(e=>e.outcome==='offline-only').length,checkedOn:latest.checkedOn,completedAt:latest.completedAt,stale:latest.checkedOn!==kst(knownAt),items:new Map(latest.items.map(e=>[e.id,{...e,label:DAILY_OUTCOMES[e.outcome],checkedOn:latest.checkedOn}]))};
}

import {ACCOUNT_DAY_RECEIPTS,validAccountReceipt} from './phase15-account-receipts.mjs';
import {YAHOO_RECEIPTS,validYahooReceipt} from './phase15-yahoo-receipts.mjs';
import {TRACKER_FACT_RECEIPTS} from './phase15-tracker-fact-receipts.mjs';
import {VIX_SCOPE_REVIEW_ON} from './phase15-vix-policy.mjs';
import {BOK_MEMORY_SOURCE} from './phase15-bok-memory-policy.mjs';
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
const utc=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s)&&validDay(s.slice(0,10))&&Number(s.slice(11,13))<24&&Number(s.slice(14,16))<60&&Number(s.slice(17,19))<60&&Number.isFinite(Date.parse(s));
const kst=s=>new Date(Date.parse(s)+9*3600000).toISOString().slice(0,10);
const date=(d,day)=>typeof d==='string'&&(validDay(d)||/^\d{4}-(0[1-9]|1[0-2])$/.test(d))&&d<=day.slice(0,d.length);
const url=s=>{try{const u=new URL(s);return typeof s==='string'&&s.length<=800&&u.protocol==='https:'&&!u.username&&!u.password&&(!u.hash||s===BOK_MEMORY_SOURCE)&&!/[<>\s]/.test(s)&&!Array.from(u.searchParams.keys()).some(k=>/token|api.?key|secret|auth|session|password|signature|credential|^key$|^sig$/i.test(k));}catch{return false;}};
export function dailyReviewWorklist(){return INDICATORS.filter(d=>d.group!=='supplement'&&d.id!=='gold').map(d=>{const p=collectionPlan(d.id);return Object.freeze({id:d.id,label:d.label,mode:d.id==='vxn'?'offline':p.state==='hold'?'web-review':p.state,route:p.route});});}
// V1 historical mode snapshot: only the two 2026-12-27 B66/B67 records used this shape.
// A future source authorization must never invalidate a historical hold or reinterpret its result.
const legacyGroups=Object.freeze({
 'market-indices':['sp500','nasdaq100'],'market-trends':['us10y','wti'],'portfolio-fx':['usdkrw'],'existing-board-h6':['m2'],
 'nyfed-overnight-ops':['on_rrp','srf'],'nyfed-sofr':['sofr'],'h41':['fed_assets','fed_treasuries','bank_reserves','tga'],'fomc':['fed_target_range'],'treasury':['us2y'],
 'coinmetrics-btc':['btc'],'crypto-fng':['fear_greed'],'dollarliquidity-ndx-pe':['nasdaq100_forward_pe'],'cpi':['cpi_headline','cpi_core'],'ppi':['ppi_headline','ppi_core'],'pce':['pce_headline','pce_core'],
});
const legacyReuse=new Set(['market-indices','market-trends','portfolio-fx','existing-board-h6']);
const legacyWeb=['nasdaq100_futures','dow','nasdaq','sox','hy_spread','cdx_ig','cdx_hy','cnn_fear_greed','margin_debt','retail_buying','algo_buying','pension_buying','institutional_buying','btc_etf','sp500_forward_pe','sox_forward_pe','sp500_growth_margin','nasdaq100_growth_margin','dram_price','nand_price','hbm_price','gpu_price'];
const legacyModes=new Map([...Object.entries(legacyGroups).flatMap(([route,ids])=>ids.map(id=>[id,{mode:legacyReuse.has(route)?'reuse':'recurring',route}])),...legacyWeb.map(id=>[id,{mode:'web-review',route:null}]),['vix',{mode:'offline',route:null}]]);
const receipts=[...YAHOO_RECEIPTS,...ACCOUNT_DAY_RECEIPTS,...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS,...CURATED_REPORT_RECEIPTS,...TRACKER_FACT_RECEIPTS.filter(r=>r.last!==null)];
const noEvidence=new Set(['offline-only','not-checked']);
export const DAILY_ATTENTION_OUTCOMES=Object.freeze(['failed','rights-hold','definition-hold','no-report','not-checked']);
const fields=['id','outcome','observedOn','sourceUrl','receiptKey'];
const validMode=(id,mode,route,checkedOn)=>id==='vxn'?mode==='offline'&&route===null:
 id==='vix'?route===null&&mode===(checkedOn<VIX_SCOPE_REVIEW_ON?'offline':'web-review'):
 (['reuse','recurring'].includes(mode)&&typeof route==='string'&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(route))||(mode==='web-review'&&route===null);
export function validateDailyRun(run,{manifest=receipts}={}){
 const v2=run?.schemaVersion===2,work=dailyReviewWorklist(),ids=new Set(work.map(x=>x.id));
 check(exact(run,v2?['schemaVersion','checkedOn','completedAt','items']:['checkedOn','completedAt','items'])&&validDay(run.checkedOn)&&utc(run.completedAt)&&kst(run.completedAt)===run.checkedOn&&Array.isArray(run.items)&&run.items.length===ids.size&&new Set(run.items.map(x=>x?.id)).size===ids.size);
 if(!v2)check(run.checkedOn==='2026-12-27'&&legacyModes.size===ids.size&&[...ids].every(id=>legacyModes.has(id)));
 for(const e of run.items){
  check(exact(e,v2?[...fields,'mode','route']:fields)&&ids.has(e.id)&&Object.hasOwn(DAILY_OUTCOMES,e.outcome)&&(e.observedOn===null||date(e.observedOn,run.checkedOn))&&(e.sourceUrl===null||url(e.sourceUrl)));
  const w=v2?e:legacyModes.get(e.id),o=e.outcome;
  check(validMode(e.id,w.mode,w.route,run.checkedOn)&&(w.mode==='offline'?o==='offline-only':o!=='offline-only'));
  // Preserve earlier runs. A later Yahoo account write must be backed by readback metadata.
  if(e.id==='vix'&&run.checkedOn>='2026-12-30'&&['new-observation','unchanged'].includes(o)){
   // A second receipt on a later run must not rewrite an earlier daily log.
   const candidates=manifest.filter(r=>r.id==='vix'&&r.key?.startsWith('p15obs_yvix_')&&r.last===e.observedOn&&
    Date.parse(r.collectedAt)<=Date.parse(run.completedAt));
   check(candidates.length<=1&&candidates.every(validYahooReceipt));
   if(e.receiptKey?.startsWith('p15obs_'))check(candidates.length===1&&candidates[0].key===e.receiptKey);
  }
  // A rights review is not a source route. Historical offline records remain unchanged.
  if(e.id==='vix'&&w.mode==='web-review'&&!(run.checkedOn>='2026-12-30'&&o==='not-due'))check(['rights-hold','definition-hold','failed','not-checked','new-observation','unchanged'].includes(o));
  if(noEvidence.has(o)){check(e.observedOn===null&&e.sourceUrl===null&&e.receiptKey===null);continue;}
  if(o==='new-observation'){
   const m=manifest.filter(r=>r.id===e.id&&r.key===e.receiptKey);
   if(e.receiptKey?.startsWith('phase15_day_')){
    check(w.mode==='web-review'&&m.length===1&&validAccountReceipt(m[0]));
    check(manifest.filter(r=>r.feed===m[0].feed&&r.last===e.observedOn&&
      Date.parse(r.collectedAt)<=Date.parse(run.completedAt)).length===1);
   }
   check(w.mode!=='reuse'&&m.length===1&&m[0].last===e.observedOn&&m[0].url===e.sourceUrl&&utc(m[0].collectedAt?.replace(/\+00:00$/,'Z'))&&kst(m[0].collectedAt)===run.checkedOn&&Date.parse(m[0].collectedAt)<=Date.parse(run.completedAt));
  }else{
   check(e.receiptKey===null&&e.sourceUrl!==null);
   if(o==='existing-reused')check(w.mode==='reuse'&&e.observedOn!==null);
   if(o==='no-report')check(w.mode==='web-review'&&e.observedOn===null);
   if(['rights-hold','definition-hold'].includes(o))check((w.mode==='web-review'||v2&&run.checkedOn>='2026-12-30'&&w.mode==='recurring')&&e.observedOn===null);
   if(['not-due','failed'].includes(o))check(e.observedOn===null);
   if(o==='unchanged'){check(e.observedOn!==null);if(e.id==='vix')check(manifest.some(r=>r.id==='vix'&&(r.trackerFact===true||validYahooReceipt(r))&&r.last===e.observedOn&&r.url===e.sourceUrl&&Date.parse(r.collectedAt)<=Date.parse(run.completedAt)));}
  }
 }
 return run;
}
// Accept raw runner input (original 5-field draft) and persist explicit mode/route at the time
// of execution. A supplied snapshot must match the actual current worklist before publication.
export function prepareDailyRun(draft,{manifest=receipts,worklist=dailyReviewWorklist()}={}){
 const current=new Map(worklist.map(w=>[w.id,w])),v2=draft?.schemaVersion===2;
 check(exact(draft,v2?['schemaVersion','checkedOn','completedAt','items']:['checkedOn','completedAt','items'])&&Array.isArray(draft.items)&&current.size===dailyReviewWorklist().length);
 const items=draft.items.map(e=>{
  check(exact(e,v2?[...fields,'mode','route']:fields)&&current.has(e.id));
  const w=current.get(e.id);if(v2)check(e.mode===w.mode&&e.route===w.route);
  return {...e,mode:w.mode,route:w.route};
 });
 return validateDailyRun({schemaVersion:2,checkedOn:draft.checkedOn,completedAt:draft.completedAt,items},{manifest});
}
// Fresh tracker runs must record actual attempts or truthful non-attempts, not a rights-only wait.
// Historical validation and explicitly reviewed mode remain unchanged.
export function prepareTrackerDailyRun(draft,options){
 const run=prepareDailyRun(draft,options);
 if(run.items.some(e=>e.outcome==='rights-hold'))throw Error('tracker-rights-hold');
 return run;
}
// These are record dispositions, not missing market values or a scheduler verdict.
export function dailyRunUnattempted(items){
 const notCheckedIds=[],offlineIds=[];
 for(const e of items){if(e.outcome==='not-checked')notCheckedIds.push(e.id);else if(e.outcome==='offline-only')offlineIds.push(e.id);}
 return {notCheckedIds,offlineIds};
}
export function dailyReviewMissingLabel(view){
 if(!view?.completedAt||!Array.isArray(view.notCheckedIds)||!view.notCheckedIds.length)return '';
 const labels=new Map(INDICATORS.map(d=>[d.id,d.label]));
 return ' · 미점검 항목 '+view.notCheckedIds.map(id=>labels.get(id)??id).join(', ');
}
function summary(run,at,total){
 if(!run)return {total,checked:0,offline:0,counts:{},attention:0,checkedOn:null,completedAt:null,stale:false,items:new Map(),notCheckedIds:[],offlineIds:[]};
 const counts=Object.fromEntries(Object.keys(DAILY_OUTCOMES).map(o=>[o,0]));for(const e of run.items)counts[e.outcome]++;
 const checked=total-counts['offline-only']-counts['not-checked'];
 return {total,checked,offline:counts['offline-only'],counts,...dailyRunUnattempted(run.items),attention:DAILY_ATTENTION_OUTCOMES.reduce((n,o)=>n+counts[o],0),checkedOn:run.checkedOn,completedAt:run.completedAt,stale:run.checkedOn!==kst(at),items:new Map(run.items.map(e=>[e.id,{...e,...(run.schemaVersion===2?{}:legacyModes.get(e.id)),label:DAILY_OUTCOMES[e.outcome],checkedOn:run.checkedOn,completedAt:run.completedAt}]))};
}
export function dailyReviewHistory({knownAt=new Date().toISOString(),log=DAILY_REVIEW_LOG,manifest=receipts}={}){
 check(utc(knownAt)&&Array.isArray(log));let previous=null;const total=dailyReviewWorklist().length,visible=[];
 for(const run of log){validateDailyRun(run,{manifest});check(!previous||Date.parse(run.completedAt)>Date.parse(previous));previous=run.completedAt;if(Date.parse(run.completedAt)<=Date.parse(knownAt))visible.push(summary(run,knownAt,total));}
 return visible.reverse();
}
export function dailyReviewView({knownAt=new Date().toISOString(),log=DAILY_REVIEW_LOG,manifest=receipts,completedAt=null}={}){
 const history=dailyReviewHistory({knownAt,log,manifest});
 if(completedAt!==null){check(utc(completedAt));return history.find(r=>r.completedAt===completedAt)||summary(null,knownAt,dailyReviewWorklist().length);}
 return history[0]||summary(null,knownAt,dailyReviewWorklist().length);
}

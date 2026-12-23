import {LONG_HORIZONS,SCENARIOS,scenarioTargetDate} from './phase2-long-scenarios.mjs';
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
export const HORIZON_RISK=Object.freeze(['unknown','normal','low','attention','watch','warning','severe']);
export const horizonRole=months=>{check(LONG_HORIZONS.includes(months),'기간 오류');return months<=12?'market':'structural';};
const note=v=>{check(typeof v==='string'&&v.length<=600,'연구 메모 600자 이내');return v.trim();};
const validReturn=v=>v===null||Number.isFinite(v)&&v>=-100&&v<=10000;
// Only a narrow public research view is copied from the successful local calculation.
export function captureHorizonResearch(result,declared,{consent=false,structuralConditions=null}={}){
 check(consent===true,'로컬 연구 메모 이용조건 확인 필요');
 check(result?.basis==='user-assumption'&&result.modelEligible===false&&['NDX','SPX'].includes(result.ticker),'가상 시나리오 계산 필요');
 const months=result.months,role=horizonRole(months),targetDate=scenarioTargetDate(result.baseDate,months);
 check(result.targetDate===targetDate&&Array.isArray(result.rows)&&result.rows.length===3&&result.rows.every((r,i)=>r.scenario===SCENARIOS[i]&&validReturn(r.indexReturnPct)),'시나리오 오류');
 const returns=result.rows.map(r=>r.indexReturnPct),known=returns.filter(v=>v!==null);
 check(known.every((v,i)=>!i||known[i-1]>=v),'가정 순서 오류');
 check(declared&&Object.keys(declared).length===5&&['risk','judgment','industry','environment','source'].every(k=>Object.hasOwn(declared,k)),'연구 항목 오류');
 const risk=declared.risk,judgment=note(declared.judgment),industry=note(declared.industry),environment=note(declared.environment),source=note(declared.source);
 let conditions=null;
 if(structuralConditions!==null){
  check(role==='structural'&&Array.isArray(structuralConditions)&&structuralConditions.length===3,'2·3년 시나리오 조건 범위 오류');
  conditions=Object.freeze(structuralConditions.map((v,i)=>{check(v&&Object.keys(v).length===4&&['scenario','industry','environment','reviewTrigger'].every(k=>Object.hasOwn(v,k))&&v.scenario===SCENARIOS[i],'시나리오 조건 식별 오류');return Object.freeze({scenario:v.scenario,industry:note(v.industry),environment:note(v.environment),reviewTrigger:note(v.reviewTrigger)});}));
 }
 const hasConditions=conditions?.some(c=>c.industry||c.environment||c.reviewTrigger)??false;
 check(HORIZON_RISK.includes(risk),'위험 판단 구분 오류');
 if(role==='market'){check(!industry&&!environment,'산업구조·투자환경 메모는 2·3년 연구에 사용');check(risk==='unknown'||judgment&&source,'위험 판단은 핵심 판단과 출처 메모 필요');}
 else check(risk==='unknown'&&!judgment,'장기 구조 연구는 단기 위험 판단과 구분');
 check(known.length||judgment||industry||environment||hasConditions,'가정 또는 연구 메모 입력 필요');
 return Object.freeze({ticker:result.ticker,baseDate:result.baseDate,months,targetDate,role,returns:Object.freeze(returns),risk,judgment,industry,environment,source,conditions,sourceVerified:false,modelEligible:false,probability:null});
}
// Separate snapshots by exact ticker and base date; missing periods never become zero.
export function compareHorizonResearch(context,records){
 check(['NDX','SPX'].includes(context?.ticker)&&Array.isArray(records)&&records.length<=5,'연구 비교 조건 오류');
 scenarioTargetDate(context.baseDate,3);
 const by=new Map();
 for(const r of records){check(r&&r.ticker===context.ticker&&r.baseDate===context.baseDate&&LONG_HORIZONS.includes(r.months)&&!by.has(r.months)&&r.role===horizonRole(r.months)&&r.targetDate===scenarioTargetDate(context.baseDate,r.months)&&r.modelEligible===false&&r.sourceVerified===false,'동일 지수·기준일·중복 없는 기간 필요');by.set(r.months,r);}
 return LONG_HORIZONS.map(months=>({months,role:horizonRole(months),targetDate:scenarioTargetDate(context.baseDate,months),record:by.get(months)??null}));
}

 // Two independent cumulative target-period assumptions, not a 24–36 month return.
export function compareStructuralHorizonResearch(context,records){
 const all=compareHorizonResearch(context,records),a=all.find(x=>x.months===24).record,b=all.find(x=>x.months===36).record;
 return {rows:SCENARIOS.map((scenario,i)=>{
  const period=(r,months)=>{const c=r?.conditions?.find(x=>x.scenario===scenario);return {months,recorded:!!r,returnPct:r?.returns[i]??null,industry:c?.industry||null,environment:c?.environment||null,reviewTrigger:c?.reviewTrigger||null,source:r?.source||null};};
  const two=period(a,24),three=period(b,36),differencePctPoints=two.returnPct!==null&&three.returnPct!==null?three.returnPct-two.returnPct:null;
  return {scenario,two,three,differencePctPoints};
 }),interpretation:'different-cumulative-horizon-assumptions-not-incremental-return',sourceVerified:false,modelEligible:false,probability:null};
}

// Only endpoints from saved, same-context research. No intervening price path.
export function structuralComparison(context,records,prior=[]){
 const current=compareStructuralHorizonResearch(context,records);
 const previous=compareStructuralHorizonResearch(context,prior);
 const annual=p=>p.returnPct===null?null:100*Math.expm1(Math.log1p(p.returnPct/100)*12/p.months);
 const delta=(a,b)=>a===null||b===null?null:b-a;
 const fields=['industry','environment','reviewTrigger'];
 const changes=(a,b,keys)=>keys.filter(k=>a[k]!==b[k]).map(key=>({key,from:a[key],to:b[key]}));
 const common=records.filter(r=>r.role==='structural').map(r=>{
  const old=prior.find(x=>x.months===r.months);
  return {months:r.months,changes:old?changes(old,r,['industry','environment','source']):[]};
 });
 const rows=current.rows.map((r,i)=>{
  const two=annual(r.two),three=annual(r.three);
  const periods=['two','three'].map(key=>{
   const p=r[key],old=previous.rows[i][key];
   return {...p,annualPct:annual(p),missing:fields.filter(k=>!p[k]),
    revisions:p.recorded&&old.recorded?changes(old,p,['returnPct',...fields]):[]};
  });
  return {scenario:r.scenario,periods,annualGap:delta(two,three),
   cumulativeGap:r.differencePctPoints,
   conditionDifferences:r.two.recorded&&r.three.recorded?changes(r.two,r.three,fields):[]};
 });
 return {rows,common,modelEligible:false,forecastPath:null};
}

// A repeated save must not erase the last distinct set of assumptions.
export function changedStructuralRecord(before,after){
 if(!before||after.role!=='structural')return false;
 const r=structuralComparison(after,[after],[before]);
 return r.common.some(x=>x.changes.length)||r.rows.some(x=>x.periods.some(p=>p.revisions.length));
}

export function marketHorizonComparison(context,records){
 return compareHorizonResearch(context,records).filter(x=>x.role==='market').map(({months,targetDate,record})=>{
  const returns=record?.returns??[null,null,null];
  const [high,,low]=returns;
  const missing=SCENARIOS.filter((_,i)=>returns[i]===null);
  if(!record?.risk||record.risk==='unknown')missing.push('risk');
  if(!record?.judgment)missing.push('judgment');
  if(!record?.source)missing.push('source');
  return {months,targetDate,record,returns,missing,
   spread:high===null||low===null?null:high-low};
 });
}

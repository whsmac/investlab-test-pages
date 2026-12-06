export const TICKERS=Object.freeze(['NDX','SPX','TSLA','TQQQ','QLD','USD','BITU']);
export const MODELS=Object.freeze(['V2','V3']);
const score=v=>v===null||Number.isFinite(v)&&v>=0&&v<=100;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function validateResearchSummary(d){
 if(d?.format!=='INVESTLAB_RESEARCH_DASHBOARD_V1'||d.notificationsEnabled!==false||d.retrospective!==true||!day(d.asOf)||!day(d.observedThrough)||d.observedThrough>d.asOf||!d.series||!Number.isSafeInteger(d.sourceRun)||!/^[a-f0-9]{40}$/.test(d.modelCommit))throw Error('연구 결과 형식 오류');
 for(const k of TICKERS){
  const s=d.series[k];
  if(!s||!score(s.v2)||!score(s.v3)||!Number.isInteger(s.matches)||s.matches<0||s.matches>30||!Number.isInteger(s.training)||s.training<0||s.training>6000||!['RESEARCH_BLOCKED','REVIEW_CANDIDATE'].includes(s.v2Status)||!['RESEARCH_BLOCKED','REVIEW_CANDIDATE'].includes(s.v3Status))throw Error('종목별 연구 결과 오류');
  if(s.observedThrough!==null&&(!day(s.observedThrough)||s.observedThrough>d.asOf))throw Error('관측일 오류');
  if(!Array.isArray(s.issues)||s.issues.some(v=>typeof v!=='string'||!/^[A-Z_]+$/.test(v)))throw Error('검토 조건 오류');
  for(const m of [s.v2Metrics,s.v3Metrics]){
   if(!m||!Number.isInteger(m.n)||m.n<0||m.n>6000||!['recall','precision','falsePositiveRate','brier','baselineBrier'].every(k=>m[k]===null||Number.isFinite(m[k])&&m[k]>=0&&m[k]<=1))throw Error('성능 지표 오류');
  }
 }
 return d;
}
export function defaultResearchConditions(){return Object.fromEntries(TICKERS.map(k=>[k,{model:'V3',threshold:30,selected:false}]));}
export function validateConditions(d){
 if(!d||typeof d!=='object'||Array.isArray(d))throw Error('조건 형식 오류');
 return Object.fromEntries(TICKERS.map(k=>{const x=d[k];if(!x||!MODELS.includes(x.model)||!Number.isInteger(x.threshold)||x.threshold<5||x.threshold>95||typeof x.selected!=='boolean')throw Error('경보 시험 조건 오류');return [k,{model:x.model,threshold:x.threshold,selected:x.selected}];}));
}
export function previewResearchConditions(summary,conditions,{today}={}){
 validateResearchSummary(summary);const c=validateConditions(conditions);
 if(!day(today))throw Error('기준일 오류');
 const age=(Date.parse(today)-Date.parse(summary.observedThrough))/86400000;
 return TICKERS.map(k=>{
  const s=summary.series[k],p=c[k],value=p.model==='V2'?s.v2:s.v3,observed=s.observedThrough,stale=!observed||age<0||age>7||Date.parse(today)-Date.parse(observed)>7*86400000;
  return {ticker:k,...p,value,stale,conditionMet:p.selected&&!stale&&value!==null&&value>=p.threshold,notificationsEnabled:false,status:!p.selected?'NOT_SELECTED':stale?'STALE':value===null?'INSUFFICIENT':'SIMULATION_ONLY'};
 });
}

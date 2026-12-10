// Shared research contract, pure offline staging. No authentication, persistence or network.
// Inputs are intentionally structured; do not derive them from actual account balances.
export const FORMAT='INVESTLAB_SHARED_SIMULATION_V1';
export const LIMITS=Object.freeze({maxHorizon:252,maxAssumptions:8,maxRecords:500});
export const ASSUMPTIONS=Object.freeze({revenueGrowthPct:[-100,1000],capexGrowthPct:[-100,1000],policyRateChangeBp:[-1000,1000],valuationChangePct:[-100,1000],marketReturnPct:[-100,1000],volatilityChangePct:[-100,1000]});
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===keys.slice().sort().join('|');
const id=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const instant=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const pct=v=>Number.isFinite(v)&&v>=-100&&v<=10000;
const symbol=v=>typeof v==='string'&&/^[A-Z][A-Z0-9.-]{0,9}$/.test(v);
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const ready=c=>req(exact(c,['rightsConfirmed','privacyReviewed'])&&c.rightsConfirmed===true&&c.privacyReviewed===true,'공유 이용권한 및 개인정보 확인 필요');
export function normalizeSimulation(input){
 req(exact(input,['ticker','asOf','horizonSessions','method','assumptions','scenarios']),'공동 연구 전용 규격 오류');
 req(symbol(input.ticker)&&day(input.asOf)&&Number.isInteger(input.horizonSessions)&&input.horizonSessions>=1&&input.horizonSessions<=LIMITS.maxHorizon,'종목·기준일·기간 오류');
 req(['manual_scenario','technical_pattern','macro_scenario','wave_scenario','combined_scenario'].includes(input.method),'연구 방법 오류');
 req(Array.isArray(input.assumptions)&&input.assumptions.length<=LIMITS.maxAssumptions,'가정 한도');
 const seen=new Set();
 const assumptions=input.assumptions.map(a=>{
  req(exact(a,['kind','value'])&&Object.hasOwn(ASSUMPTIONS,a.kind)&&!seen.has(a.kind),'가정 종류 오류');
  seen.add(a.kind);const [lo,hi]=ASSUMPTIONS[a.kind];req(Number.isFinite(a.value)&&a.value>=lo&&a.value<=hi,'가정 수치 오류');return {kind:a.kind,value:a.value};
 }).sort((a,b)=>a.kind.localeCompare(b.kind));
 req(Array.isArray(input.scenarios)&&input.scenarios.length>=1&&input.scenarios.length<=3,'시나리오 한도');
 const names=new Set();
 const scenarios=input.scenarios.map(s=>{
  req(exact(s,['kind','endReturnPct'])&&['base','upside','downside'].includes(s.kind)&&!names.has(s.kind)&&pct(s.endReturnPct),'시나리오 형식 오류');
  names.add(s.kind);return {kind:s.kind,endReturnPct:s.endReturnPct};
 });
 req(names.has('base'),'기준 시나리오 필요');
 const base=scenarios.find(s=>s.kind==='base').endReturnPct;
 req(scenarios.every(s=>s.kind==='upside'?s.endReturnPct>=base:s.kind==='downside'?s.endReturnPct<=base:true),'시나리오 방향 오류');
 return freeze({ticker:input.ticker,asOf:input.asOf,horizonSessions:input.horizonSessions,method:input.method,assumptions,scenarios:scenarios.sort((a,b)=>a.kind.localeCompare(b.kind))});
}
// actor/id/createdAt are trusted-context placeholders in this offline prototype.
// A future server must assign actor and timestamp itself, and enforce membership/RLS.
export function appendSimulation(records,input,{recordId,actorId,createdAt,parentId=null,confirmation}={}){
 ready(confirmation);
 req(Array.isArray(records)&&records.length<LIMITS.maxRecords&&id(recordId)&&id(actorId)&&instant(createdAt)&&!records.some(r=>r.id===recordId),'등록 한도 또는 식별 오류');
 const data=normalizeSimulation(input);
 req(data.asOf<=createdAt.slice(0,10),'미래 기준일 불가');
 const parent=parentId===null?null:records.find(r=>r.id===parentId);
 req(parentId===null||(id(parentId)&&parent?.format===FORMAT&&parent.createdAt<=createdAt&&parent.data.ticker===data.ticker&&parent.data.asOf<=data.asOf),'파생 연구 연결 오류');
 return [...records,freeze({format:FORMAT,id:recordId,authorId:actorId,createdAt,parentId,data,visibility:'members',reviewStatus:'unverified',modelEligible:false})];
}
export function forkSimulation(record){
 req(record?.format===FORMAT&&record.visibility==='members'&&id(record.id),'원본 연구 오류');
 const d=normalizeSimulation(record.data);
 return {parentId:record.id,input:{...d,assumptions:d.assumptions.map(a=>({...a})),scenarios:d.scenarios.map(s=>({...s}))}};
}
export function findSimulations(records,{ticker='',method='',asOf=''}={}){
 req(Array.isArray(records)&&(!ticker||symbol(ticker))&&(!asOf||day(asOf))&&(!method||['manual_scenario','technical_pattern','macro_scenario','wave_scenario','combined_scenario'].includes(method)),'검색 오류');
 return records.filter(r=>r.format===FORMAT&&r.visibility==='members'&&(!ticker||r.data.ticker===ticker)&&(!method||r.data.method===method)&&(!asOf||r.data.asOf<=asOf&&r.createdAt.slice(0,10)<=asOf)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)||a.id.localeCompare(b.id));
}
// Post-hoc descriptive assessment only. Actual outcome supplied separately;
// no raw price series, verified performance claim or model promotion.
export function assessSimulation(record,{outcomeDate,actualReturnPct,checkedAt,confirmation}={}){
 ready(confirmation);
 req(record?.format===FORMAT&&day(outcomeDate)&&instant(checkedAt)&&pct(actualReturnPct)&&outcomeDate>record.data.asOf&&outcomeDate>record.createdAt.slice(0,10)&&outcomeDate<=checkedAt.slice(0,10)&&checkedAt>=record.createdAt,'평가 시점 또는 수치 오류');
 // Without verified trading calendar, horizon matching is unverified.
 return freeze({recordId:record.id,outcomeDate,checkedAt,actualReturnPct,errors:record.data.scenarios.map(s=>({kind:s.kind,absoluteErrorPctPoints:Math.abs(s.endReturnPct-actualReturnPct)})),reviewStatus:'unverified',horizonVerified:false,modelEligible:false});
}

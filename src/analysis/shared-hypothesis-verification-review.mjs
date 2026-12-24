// D9-A4 review candidate: link a declared hypothesis to existing forecast-case checks.
// No persistence, causal inference, authentication, independent verification or model approval.
import {readForecastCase} from './forecast-knowledge-case.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
const id=v=>typeof v==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const keys=['hypothesisId','planId','hypothesis','recordedAt','ticker','modelId','modelVersion','from','to','studyMode','criterion','minCases','requiredRate'];
export function prepareHypothesisPlan(p,{asOf}={}){
 req(exact(p,keys)&&uuid(p.hypothesisId)&&uuid(p.planId)&&typeof p.hypothesis==='string'&&p.hypothesis.trim()&&p.hypothesis.length<=4000,'가설 규격 오류');
 req(instant(asOf)!==null&&instant(p.recordedAt)!==null&&instant(p.recordedAt)<=instant(asOf)&&day(p.from)&&day(p.to)&&p.from<=p.to,'검증 시점 오류');
 req(['NDX','SPX'].includes(p.ticker)&&id(p.modelId)&&id(p.modelVersion)&&['retrospective','declared-prospective'].includes(p.studyMode),'검증 범위 오류');
 req(p.studyMode!=='declared-prospective'||new Date(instant(p.recordedAt)).toISOString().slice(0,10)<p.from,'사전 계획 기간 오류');
 req(exact(p.criterion,['metric','maxAbsErrorPctPoints'])&&((p.criterion.metric==='direction'&&p.criterion.maxAbsErrorPctPoints===null)||(p.criterion.metric==='absolute-error'&&Number.isFinite(p.criterion.maxAbsErrorPctPoints)&&p.criterion.maxAbsErrorPctPoints>=0&&p.criterion.maxAbsErrorPctPoints<=100)),'판정 기준 오류');
 req(Number.isInteger(p.minCases)&&p.minCases>=2&&p.minCases<=100&&Number.isFinite(p.requiredRate)&&p.requiredRate>0&&p.requiredRate<=1,'표본 및 기준 비율 오류');
 return {...Object.fromEntries(keys.map(k=>[k,p[k]])),hypothesis:p.hypothesis.trim(),criterion:{...p.criterion}};
}
export function evaluateHypothesisCases(plan,packets,{asOf}={}){
 const p=prepareHypothesisPlan(plan,{asOf});
 req(Array.isArray(packets)&&packets.length<=100,'검증 사례 한도 오류');
 const used=new Set(),targets=new Set(),series=new Set();
 const cases=packets.map(packet=>{
  const r=readForecastCase(packet,{asOf}),c=r.packet.case;
  req(c.ticker===p.ticker&&c.modelId===p.modelId&&c.modelVersion===p.modelVersion&&c.targetDate>=p.from&&c.targetDate<=p.to,'계획 범위와 다른 사례');
  req(p.studyMode!=='declared-prospective'||(c.mode==='declared-issued'&&instant(p.recordedAt)<=instant(c.issuedAt)&&instant(p.recordedAt)<=instant(c.inputAvailableThrough)),'사전 계획 이후 발행 사례 필요');
  const key=JSON.stringify([c.ticker,c.mode,c.seriesId,c.version]);
  req(!used.has(key)&&!targets.has(c.targetDate),'동일 목표일 또는 사례 중복');
  const seriesKey=JSON.stringify([c.ticker,c.mode,c.seriesId]);
  req(!series.has(seriesKey),'같은 예측 계열의 목표일 불일치');
  series.add(seriesKey);used.add(key);targets.add(c.targetDate);
  const met=p.criterion.metric==='direction'?r.directionMatch:Math.abs(r.errorPctPoints)<=p.criterion.maxAbsErrorPctPoints;
  const timing=c.mode==='historical-simulation'?'simulation':instant(c.issuedAt)===instant(c.recordedAt)?'at-issue':'delayed';
  const planTiming=instant(p.recordedAt)>=instant(c.targetAvailableAt)?'outcome-available':
   instant(p.recordedAt)>instant(c.inputAvailableThrough)?'after-cutoff':'by-cutoff';
  return {caseKey:key,targetDate:c.targetDate,mode:c.mode,timing,planTiming,baseDate:c.baseDate,
   inputAvailableThrough:c.inputAvailableThrough,issuedAt:c.issuedAt,recordedAt:c.recordedAt,targetAvailableAt:c.targetAvailableAt,
   directionMatch:r.directionMatch,errorPctPoints:r.errorPctPoints,criterionMet:met};
 }).sort((a,b)=>a.targetDate.localeCompare(b.targetDate));
 const met=cases.filter(c=>c.criterionMet).length,rate=cases.length?met/cases.length:null;
 // A selected case list is not a verified complete cohort; never assert validation.
 const completeWindow=p.to<new Date(instant(asOf)).toISOString().slice(0,10);
 const descriptiveResult=!completeWindow||cases.length<p.minCases?'insufficient':rate>=p.requiredRate?'criterion-met':'criterion-not-met';
 return {plan:p,cases,caseCount:cases.length,metCount:met,rate,completeWindow,descriptiveResult,cohortCompleteness:'unknown',reviewStatus:'unverified',independentlyVerified:false,causalConclusion:null,modelEligible:false,approvalRequired:true};
}

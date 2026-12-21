// Explicit future price-direction regime review. Not a business-cycle classifier.
import {readForecastReview} from './phase2-forecast-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=v=>typeof v==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const utc=t=>new Date(instant(t)).toISOString().slice(0,10);
export const PRICE_REGIMES=Object.freeze(['UP','SIDEWAYS','DOWN']);
export const PRICE_REGIME_POLICY=Object.freeze({id:'endpoint-return-5pct-v1',thresholdPct:5});
export function classifyFuturePriceRegime(base,target){
 req(Number.isFinite(base)&&base>0&&Number.isFinite(target)&&target>0,'가격 오류');
 const pct=100*(target/base-1);
 return pct>=5-1e-9?'UP':pct<=-5+1e-9?'DOWN':'SIDEWAYS';
}
const rate=(a,b)=>b?a/b:null;
function metrics(rows,modelId){
 const matrix=PRICE_REGIMES.map(actual=>PRICE_REGIMES.map(predicted=>rows.filter(r=>r.actual===actual&&r.predictions[modelId]===predicted).length));
 const perClass=PRICE_REGIMES.map((label,i)=>{const actualCount=matrix[i].reduce((a,b)=>a+b,0),predictedCount=matrix.reduce((n,r)=>n+r[i],0),hits=matrix[i][i];return {label,actualCount,predictedCount,hits,recall:rate(hits,actualCount),precision:rate(hits,predictedCount)};});
 const correct=perClass.reduce((n,r)=>n+r.hits,0);
 const impliedCorrect=rows.filter(r=>r.endpointImplied[modelId]===r.actual).length,agreementCount=rows.filter(r=>r.endpointImplied[modelId]===r.predictions[modelId]).length;
 return {modelId,n:rows.length,correct,accuracy:rate(correct,rows.length),matrix,perClass,balancedAccuracy:perClass.every(x=>x.recall!==null)?perClass.reduce((n,x)=>n+x.recall,0)/3:null,sidewaysBenchmark:rate(rows.filter(r=>r.actual==='SIDEWAYS').length,rows.length),fixedBenchmarks:PRICE_REGIMES.map(label=>({label,accuracy:rate(rows.filter(r=>r.actual===label).length,rows.length)})),endpointImpliedCorrect:impliedCorrect,endpointImpliedAccuracy:rate(impliedCorrect,rows.length),explicitImpliedAgreementCount:agreementCount,explicitImpliedAgreementRate:rate(agreementCount,rows.length)};
}
export function reviewFuturePriceRegimes(forecast,p,opts={}){
 const d=readForecastReview(forecast,opts),now=instant(opts.asOf);
 req(exact(p,['format','plan','windows'])&&p.format==='INVESTLAB_PRICE_REGIME_LOCAL_V1','시장 국면 자료 형식 오류');
 const q=p.plan;
 req(exact(q,['ticker','mode','policyId','horizonDays','models'])&&['NDX','SPX'].includes(q.ticker)&&['declared-issued','historical-simulation'].includes(q.mode)&&q.policyId===PRICE_REGIME_POLICY.id&&Number.isInteger(q.horizonDays)&&q.horizonDays>=1&&q.horizonDays<=3660,'평가 계획 오류');
 req(Array.isArray(q.models)&&q.models.length>=1&&q.models.length<=6&&q.models.every(m=>exact(m,['id','version','parametersHash'])&&id(m.id)&&id(m.version)&&hash(m.parametersHash))&&new Set(q.models.map(m=>m.id)).size===q.models.length,'모델 설정 오류');
 req(Array.isArray(p.windows)&&p.windows.length<=1000,'평가 기간 범위 오류');
 const obs=new Map(d.observations.filter(o=>o.ticker===q.ticker).map(o=>[o.date,o]));
 const groups=new Map();
 for(const [f] of d.series){if(f.ticker!==q.ticker||f.mode!==q.mode||!q.models.some(m=>m.id===f.modelId))continue;const k=[f.baseDate,f.targetDate,f.modelId].join('|');const a=groups.get(k)??[];a.push(f);groups.set(k,a);}
 let prev='',reservedEnd='';const audit=[],included=[];
 for(const w of p.windows){
  req(exact(w,['baseDate','targetDate','issuedAt','inputAvailableThrough','predictions'])&&day(w.baseDate)&&day(w.targetDate)&&w.baseDate>prev&&(Date.parse(w.targetDate)-Date.parse(w.baseDate))/86400000===q.horizonDays&&instant(w.issuedAt)!==null&&instant(w.inputAvailableThrough)!==null&&instant(w.inputAvailableThrough)<=instant(w.issuedAt)&&instant(w.issuedAt)<=now&&utc(w.issuedAt)>=w.baseDate&&utc(w.issuedAt)<w.targetDate,'계획 시점 오류');
  prev=w.baseDate;
  req(Array.isArray(w.predictions)&&w.predictions.length<=q.models.length&&w.predictions.every(x=>exact(x,['modelId','seriesId','inputHash','issuedAt','recordedAt','regime'])&&q.models.some(m=>m.id===x.modelId)&&id(x.seriesId)&&hash(x.inputHash)&&PRICE_REGIMES.includes(x.regime)&&instant(x.issuedAt)!==null&&instant(x.recordedAt)!==null&&instant(x.issuedAt)<=instant(x.recordedAt)&&instant(x.recordedAt)<=now)&&new Set(w.predictions.map(x=>x.modelId)).size===w.predictions.length,'명시적 국면 예측 오류');
  const r={baseDate:w.baseDate,targetDate:w.targetDate,status:null,actual:null,actualReturnPct:null,predictions:Object.create(null),endpointImplied:Object.create(null)};
  const add=s=>{r.status=s;audit.push(r);};
  if(w.baseDate<reservedEnd){add('overlap');continue;}reservedEnd=w.targetDate;
  if(w.targetDate>=utc(opts.asOf)){add('pending');continue;}
  const base=obs.get(w.baseDate),target=obs.get(w.targetDate);
  if(!base||!target||instant(base.availableAt)>instant(w.inputAvailableThrough)){add('missing-observation');continue;}
  const g=q.models.map(m=>groups.get([w.baseDate,w.targetDate,m.id].join('|'))??[]);
  if(g.some(a=>a.length>1)){add('duplicate-model');continue;}
  if(g.some(a=>!a.length)||w.predictions.length!==q.models.length){add('missing-model');continue;}
  let fail=null;
  for(let i=0;i<q.models.length;i++){
   const m=q.models[i],f=g[i][0],x=w.predictions.find(y=>y.modelId===m.id);
   if(f.modelVersion!==m.version||f.parametersHash!==m.parametersHash){fail='configuration-mismatch';break;}
   if(f.baseClose!==base.close||instant(f.issuedAt)!==instant(w.issuedAt)||instant(f.inputAvailableThrough)!==instant(w.inputAvailableThrough)){fail='cutoff-mismatch';break;}
   if(x.seriesId!==f.seriesId||x.inputHash!==f.inputHash||instant(x.issuedAt)!==instant(f.issuedAt)||instant(x.recordedAt)!==instant(f.recordedAt)){fail='link-mismatch';break;}
   if(q.mode==='declared-issued'&&utc(x.recordedAt)!==utc(x.issuedAt)){fail='late-recording';break;}
   r.predictions[m.id]=x.regime;r.endpointImplied[m.id]=classifyFuturePriceRegime(f.baseClose,f.points.at(-1).value);
  }
  if(fail){r.predictions=Object.create(null);r.endpointImplied=Object.create(null);add(fail);continue;}
  r.actual=classifyFuturePriceRegime(base.close,target.close);r.actualReturnPct=100*(target.close/base.close-1);
  included.push(r);add('included');
 }
 const classCounts=PRICE_REGIMES.map(label=>({label,n:included.filter(r=>r.actual===label).length}));
 return {ticker:q.ticker,mode:q.mode,horizonDays:q.horizonDays,policy:PRICE_REGIME_POLICY,plannedCount:p.windows.length,includedCount:included.length,excludedCount:p.windows.length-included.length,classCounts,models:q.models.map(m=>metrics(included,m.id)),audit,minimumSampleMet:included.length>=50&&classCounts.every(x=>x.n>=10)&&included.length===p.windows.length,independentlyVerified:false,calendarVerified:false,planPreregistrationVerified:false,actualEvaluatedWindows:0,modelPromotionAllowed:false};
}

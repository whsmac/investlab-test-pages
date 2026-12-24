// Retrospective research only. Each forecast sees a prefix ending at its own anchor.
import {buildTechnicalFeatures} from './technical-patterns.mjs';
import {compareAdvancedPatternFactors} from './phase2-advanced-pattern-factors.mjs';
import {patternSearchFrom} from './phase2-pattern-window.mjs';

const experiments=[
 ['기본 주가',[]],
 ['기술적 분석',['moving-average','volume']],
 ['경영주기 결합',['institution-cycle']],
 ['경제환경 결합',['macro']],
 ['투자행동 결합',['institution-flow']],
 ['종합 비교',['moving-average','volume','institution-cycle','macro','institution-flow']]
];
function evaluate(features,options,extra){
 const factors=['price',...extra],missing=[];
 if(extra.includes('volume')&&options.priceBasis==='index_close')missing.push('지수 거래량 미제공');
 if(extra.includes('macro')&&!options.evidence.risk)missing.push('경제지표 미연결 또는 재사용 미동의');
 if(extra.includes('institution-flow')&&!options.evidence.flow)missing.push('기관 수급 미연결 또는 재사용 미동의');
 if(missing.length)return {reason:missing.join(' · ')};
 let r;
 try{r=compareAdvancedPatternFactors(features,factors,options);}
 catch(error){
  if(!extra.includes('macro')&&!extra.includes('institution-flow'))throw error;
  return {reason:'연결 자료 확인 필요 · '+error.message};
 }
 const count=r.matches.length;
 const audit={
  cycle:r.cycle?.kinds,otherCycle:r.otherCycle,excluded:r.excludedEvidence,
  signals:r.evidence?.map(({label,from,to,fromAvailable,toAvailable,direction})=>({label,from,to,fromAvailable,toAvailable,direction})),
  issue:r.detail?.issue,
  selected:r.matches.map(m=>({start:m.start,end:m.end,outcomeEnd:m.outcomeEnd}))
 };
 if(!r.statistics){
  const reasons={INSUFFICIENT_HISTORY:'검색 이력 부족',MISSING_QUERY_SESSIONS:'비교 구간 공백',
   MISSING_SELECTED_FEATURES:'이동평균선 또는 거래량 부족',NO_POINT_IN_TIME_EVIDENCE:'당시 사용 가능한 서로 다른 관측 부족',
   INSUFFICIENT_MATCHES:count?'유사 사례 부족':'유사 사례 없음'};
  return {count,audit,reason:reasons[r.status]??'조건 미충족'};
 }
 const median=r.statistics.medianReturnPct;
 if(!Number.isFinite(median)||r.queryEnd!==options.asOf||r.matches.some(m=>m.outcomeEnd>=r.queryStart))
  throw Error('비교 기준일 또는 과거 사례 범위 오류');
 return {count,median,audit};
}

// Never compare averages from two different sets of target dates.
export function pairedErrors(rows){
 const common=rows.filter(r=>r.results.every(x=>Number.isFinite(x.error)));
 const mean=(group,i)=>group.length?group.reduce((s,r)=>s+r.results[i].error,0)/group.length:null;
 return experiments.map(([label],i)=>{
  const paired=rows.filter(r=>Number.isFinite(r.results[0].error)&&Number.isFinite(r.results[i].error));
  const differences=paired.map(r=>r.results[i].error-r.results[0].error);
  const lower=differences.filter(d=>d< -1e-9).length,higher=differences.filter(d=>d>1e-9).length;
  return {label,lower,higher,equal:paired.length-lower-higher,paired:paired.length,baseline:mean(paired,0),mae:mean(paired,i),common:common.length,commonMae:mean(common,i)};
 });
}

export function reviewExperiments(prices,{ticker,window,horizon,maPeriods,lookback,priceBasis,caseCount,threshold,evaluationMonth=null,evidence={}}){
 if(!Array.isArray(prices)||!prices.length||!Number.isInteger(window)||window<3||window>240||
    !Number.isInteger(horizon)||horizon<1||horizon>240||![3,5,10,20].includes(caseCount))throw Error('관측 기간과 사례 수 확인 필요');
 const features=buildTechnicalFeatures(prices,{maPeriods,includeVolume:priceBasis!=='index_close'});
 const rows=[];
 for(let end=features.length-1;end>=window+horizon-1&&rows.length<5;end-=horizon){
  const anchor=end-horizon,target=features[end],base=features[anchor];
  if(features[anchor-window+1].date<'2000-01-01')break;
  const options={ticker,window,horizon,maPeriods,priceBasis,maxMatches:caseCount,minMatches:3,crashThresholdPct:threshold,
   evaluationMonth,evidence,asOf:base.date,queryEnd:base.date,searchFrom:patternSearchFrom(base.date,lookback)};
  const prefix=features.slice(0,anchor+1);
  const results=experiments.map(([,extra])=>evaluate(prefix,options,extra));
  const actual=target.segment===base.segment?100*Math.expm1(target.log-base.log):null;
  if(actual!==null&&!Number.isFinite(actual))throw Error('후속 수익률 범위 초과');
  for(const r of results)if(!r.reason&&actual!==null)r.error=Math.abs(actual-r.median);
  rows.push({anchor:base.date,target:target.date,actual,results});
 }
 return {rows,summary:pairedErrors(rows),modelEligible:false,firstAvailableVerified:false,alertEnabled:false};
}

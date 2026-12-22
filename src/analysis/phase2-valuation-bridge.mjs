// Only the past valuation series crosses into the six-strategy comparison.
// Instrument assumptions in the history file are never treated as allocation paths.
import {describeAllocationGoalFit} from './phase2-allocation-strategies.mjs';
import {scenarioTargetDate} from './phase2-long-scenarios.mjs';

const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=0.01;
export function connectValuations(review,allocation,consent){
 if(consent!==true)throw Error('평가자료의 로컬 사용을 확인하세요.');
 if(!allocation)throw Error('먼저 여섯 가지 자산배분 전략 비교를 계산하세요.');
 if(!review||review.historyLink!=='declared-date-value-match')throw Error('평가 이력의 마지막 날짜와 평가액이 가상 시작점과 일치해야 합니다.');
 const h=review.history;
 if(!h?.intervalCount||!Number.isFinite(h.netFlowKrw)||!Number.isFinite(h.investmentChangeKrw))
  throw Error('입출금이 명시된 과거 평가 구간이 하나 이상 필요합니다.');
 if(['ticker','baseDate','months','targetDate'].some(k=>allocation[k]!==review[k])||
  allocation.targetDate!==scenarioTargetDate(allocation.baseDate,allocation.months)||h.lastDate!==allocation.baseDate)
  throw Error('지수·기준일·기간이 같은 전략 비교를 선택하세요.');
 if(!near(allocation.total,h.lastValueKrw)||!near(allocation.total,review.initialKrw)||
    !near(h.initialValueKrw+h.netFlowKrw+h.investmentChangeKrw,h.lastValueKrw))throw Error('전략 시작액과 과거 평가액·입출금 합계를 확인하세요.');
 describeAllocationGoalFit(allocation);
 const rows=allocation.results.flatMap(p=>p.strategies.map(s=>{
  const future=s.finalValue-allocation.total;
  const path=s.rows.map(r=>({month:r.month,value:r.value}));
  if(path.length!==3||path.at(-1).month!==review.months||!near(path.at(-1).value,s.finalValue)||
     !near(future,allocation.total*s.finalReturnPct/100))throw Error('전략 평가액 연결 오류');
  return {scenario:p.scenario,strategy:s.strategy,path,future,final:s.finalValue,
   returnPct:s.finalReturnPct,vsHold:s.differenceVsHold};
 }));
 return {start:h.firstDate,end:h.lastDate,opening:h.initialValueKrw,net:h.netFlowKrw,
  past:h.investmentChangeKrw,closing:h.lastValueKrw,target:review.targetDate,
  feePct:allocation.transactionCostsIncluded?allocation.feePct:null,rows,
  pastReturnPct:null,actualOrders:false,sourceVerified:false};
}

// Phase 1.5 retained overlap summaries, not daily rows. Keep provider
// comparisons separate from successive editions of the same GIW export.
import {closeBoundaryDay} from './observation-status.mjs';
import {GIW_RECEIPTS,GIW_B195_RECEIPTS,GIW_COMP_TRADER_AUDIT as comp} from '../market/phase15-giw-local-history.mjs';
import {NASDAQ_LOCAL_RECEIPTS as files,NASDAQ_CROSSCHECK as fred} from '../market/phase15-nasdaq-local-history.mjs';

function pair(source,url,comparisonSource,comparisonUrl,first,last,retrievedAt,summary){
 return {source,url,comparisonSource,comparisonUrl,first,last,retrievedAt,summary};
}
function editions(id){
 const base=GIW_RECEIPTS[id],next=GIW_B195_RECEIPTS[id];
 if(base.symbol!==next.symbol||base.first!==next.first||base.count!==next.overlap||
    next.count!==next.overlap+1||next.last<=base.last)return [];
 const name='Nasdaq GIW '+base.symbol;
 return [pair(name+' '+base.last+'판',base.downloadUrl,name+' '+next.last+'판',next.downloadUrl,
  base.first,base.last,next.retrievedAt,
  '동일 출처 두 판의 보고 종가 원값 '+next.overlap+'일 일치 · '+next.last+' 추가분은 비교 제외')];
}
const reviews=new Map([
 ['nasdaq',[
  ...editions('nasdaq'),
  pair('Nasdaq GIW COMP',GIW_RECEIPTS.nasdaq.downloadUrl,'Nasdaq Trader Composite',files.trader.source,
   comp.first,comp.last,GIW_RECEIPTS.nasdaq.retrievedAt,
   '보고 종가 공통 '+comp.common+'일 중 소수 둘째 자리 일치 '+comp.matchingAtTwoDecimals+'일 · 원값 일치 '+comp.identicalRaw+'일'),
  pair('Nasdaq Trader Composite',files.trader.source,'FRED NASDAQCOM',files.fred.source,
   fred.first,fred.last,files.fred.retrievedAt,
   '보고 종가 일치 '+fred.matched+'일 · 불일치 '+fred.different+'일 · FRED 후속 '+fred.fredLater+'일 제외')
 ]],
 ['sox',editions('sox')]
]);

export function indexSourceReviews(id,asOf){
 return (reviews.get(id)??[]).map(({first,last,retrievedAt,summary,...links})=>({
  ...links,detail:first+' ~ '+last+' · '+summary+' · 1.5 보관 대조 · 후속 파일 수집 '+retrievedAt+
   (closeBoundaryDay(retrievedAt)>asOf?' · 기준 종가 이후 수집':'')+' · 해당 기간 한정 · 모델 입력 제외'
 }));
}

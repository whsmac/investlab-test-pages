// Existing Phase 1 sector ETF closes only. Not a new source or index-level sector return.
import {MARKET_SECTORS} from './market-trends-model.mjs';
import {periodView,validDay} from './phase15-model.mjs';
const def={kind:'price',cadence:'일간'};
const valid=rows=>Array.isArray(rows)&&rows.every((r,i)=>validDay(r.date)&&Number.isFinite(r.value)&&r.value>0&&(!i||r.date>rows[i-1].date));
const sourceUrl='https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json';
export function sectorComparison(items,trends,period){
 const index=items.get('sp500'),anchor=index?.status==='정상'&&valid(index.rows)?periodView(index,index.rows,period):null;
 const baseline=anchor?.change?anchor.baseline:null,asOf=anchor?.change?anchor.latest.date:null;
 const rows=MARKET_SECTORS.map(s=>{
  const series=(trends?.series?.get(s.ticker)||[]).map(r=>({date:r.date,value:r.close}));
  const view=valid(series)&&!trends?.stale?.has(s.ticker)?periodView(def,series,period):null;
  const aligned=!!(baseline&&asOf&&view?.change&&view.baseline===baseline&&view.latest?.date===asOf);
  return {ticker:s.ticker,label:s.name,change:aligned?view.change.value:null,baseline:aligned?baseline:null,asOf:aligned?asOf:null,
   status:aligned?'동일 비교일':!view?.change?'가격/이력 확인 대기':!baseline?'공통 비교일 확인 대기':'비교일 불일치'};
 });
 return {asOf,baseline,rows,sourceUrl,known:rows.filter(r=>r.change!==null).length};
}

import {weigh,weightedMedian} from '../phase25/tracker-model.mjs';
import {loadExistingFx} from '../market/load-published-portfolio-history.mjs';
import {loadPublishedMarketTrends} from '../market/load-published-market-trends.mjs';
import {loadPublishedMarketIndices} from '../market/load-published-market-indices.mjs';
import {adaptPhase1, phase15PublishedReadOrigin} from '../market/phase15-model.mjs';
import {closeBriefing} from '../market/phase15-analytics.mjs';
import {analyzeHistoricalPatterns} from './historical-patterns.mjs';

// Proposed research baseline only. Keep the matching engine's sample and distance safeguards.
export const proposal = {window:20, horizon:10, name:'유사 구간 중앙값'};

export const models={median:proposal.name+' v1',tracker:'트래커 가중 중앙값 v1'};
export function forecast(rows,model='median',items=new Map()) {
  const latest = rows.at(-1);
  const {window,horizon} = proposal;
  const result = analyzeHistoricalPatterns(rows,{
    asOf:latest.date, priceBasis:'index_close', window, horizon
  });
  const actual = rows.slice(-window);
  const coverage=model==='tracker'?weigh(items,result.matches,latest.date):null;
  let path=result.statistics?.medianPathPct??[];
  if(coverage){
    path=coverage.used.length<2?[]:path.map((_,i)=>weightedMedian(
      result.matches.map(m=>m.futurePathPct[i]),coverage.weights));
  }
  const estimates = path.map((pct,i)=>({
    session:i+1, close:latest.close*(1+pct/100)
  }));
  return {actual, estimates, matches:result.matchCount,coverage,model};
}

export async function readForecast({origin,fetcher,today=new Date(),context=false}) {
  const trends = new URL('./market-trends.html',origin);
  const indices = await loadPublishedMarketIndices({
    origin:phase15PublishedReadOrigin(trends.href), today, fetcher
  });
  const opts={origin:phase15PublishedReadOrigin(trends.href),today,fetcher};
  const [quotes,fx]=context?await Promise.all([
    loadPublishedMarketTrends(opts).catch(()=>null),loadExistingFx(opts).catch(()=>null)
  ]):[];
  const items=adaptPhase1({indices,today,trends:quotes,fx});
  return {indices,briefing:closeBriefing(items),items,fx};
}

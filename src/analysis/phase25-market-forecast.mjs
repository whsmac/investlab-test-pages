import {loadPublishedMarketIndices} from '../market/load-published-market-indices.mjs';
import {adaptPhase1, phase15PublishedReadOrigin} from '../market/phase15-model.mjs';
import {closeBriefing} from '../market/phase15-analytics.mjs';
import {analyzeHistoricalPatterns} from './historical-patterns.mjs';

// Proposed research baseline only. Keep the matching engine's sample and distance safeguards.
export const proposal = {window:20, horizon:10, name:'유사 구간 중앙값'};

export function forecast(rows) {
  const latest = rows.at(-1);
  const {window,horizon} = proposal;
  const result = analyzeHistoricalPatterns(rows,{
    asOf:latest.date, priceBasis:'index_close', window, horizon
  });
  const actual = rows.slice(-window);
  const estimates = (result.statistics?.medianPathPct ?? []).map((pct,i)=>({
    session:i+1, close:latest.close*(1+pct/100)
  }));
  return {actual, estimates, matches:result.matchCount};
}

export async function readForecast({origin,fetcher,today=new Date()}) {
  const trends = new URL('./market-trends.html',origin);
  const indices = await loadPublishedMarketIndices({
    origin:phase15PublishedReadOrigin(trends.href), today, fetcher
  });
  const briefing = closeBriefing(adaptPhase1({indices,today}));
  return {indices,briefing};
}

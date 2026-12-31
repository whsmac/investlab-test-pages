// Reuse the original published Phase 1 public history/FX readers and merge semantics.
export const MARKET_TRENDS_PRICE_URL='https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json';
export const PORTFOLIO_PRICE_URL='https://whsmac.github.io/investlab-test-pages/data/portfolio-public-history.json';
const PUBLIC_TICKERS=Object.freeze(['BITU','TQQQ','USD','QLD','SOXL','TSLL','PLTR','TSLA']);
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const positive=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
// Exact existing public reader envelope. No separate source acquisition.
export function projectExistingPortfolioPrices(rows,{today=new Date()}={}){
 const series=new Map(),stale=new Set();
 if(!(today instanceof Date)||!Number.isFinite(today.getTime())||!Array.isArray(rows))return {series,stale,source:'Yahoo Finance',sourceUrl:PORTFOLIO_PRICE_URL};
 const day=today.toISOString().slice(0,10);
 for(const ticker of PUBLIC_TICKERS){
  const raw=rows.filter(r=>r?.ticker===ticker).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  if(!raw.length||raw.some((r,i)=>!validDay(r.date)||r.date>day||i>0&&r.date===raw[i-1].date||!positive(r.close)||!positive(r.as_traded_close)||!positive(r.split_factor)||Math.abs(r.close*r.split_factor-r.as_traded_close)>1e-8*Math.max(1,r.as_traded_close)))continue;
  series.set(ticker,raw.map(r=>({date:r.date,close:r.as_traded_close,adjustedClose:r.close,splitFactor:r.split_factor})));
  if(Date.parse(day)-Date.parse(raw.at(-1).date)>7*86400000)stale.add(ticker);
 }
 return {series,stale,source:'Yahoo Finance',sourceUrl:PORTFOLIO_PRICE_URL};
}
// The Phase-1 generator reconstructs the then-share-basis close from Yahoo's
// split-adjusted, non-dividend-adjusted close. Never silently bridge a split on that reconstructed basis.
export function sameSplitWindow(rows,baseline,current){
 const window=rows.filter(r=>r.date>=baseline&&r.date<=current);
 return !!window.length&&window[0].date===baseline&&window.at(-1).date===current&&window.every(r=>r.splitFactor===1);
}
export function portfolioRowsFor(prices,ticker){
 if(prices?.source!=='Yahoo Finance'||prices.sourceUrl!==PORTFOLIO_PRICE_URL||!(prices.series instanceof Map)||!(prices.stale instanceof Set)||prices.stale.has(ticker)||!PUBLIC_TICKERS.includes(ticker))return null;
 const rows=prices.series.get(ticker);
 return Array.isArray(rows)&&rows.length>0&&rows.every((r,i)=>validDay(r.date)&&positive(r.close)&&positive(r.adjustedClose)&&positive(r.splitFactor)&&Math.abs(r.adjustedClose*r.splitFactor-r.close)<=1e-8*Math.max(1,r.close)&&(!i||r.date>rows[i-1].date))?rows:null;
}
// Never concatenate primary and portfolio history; require exact overlapping
// actual closes before extending a ticker already read from the primary route.
export function matchingPortfolioOverlap(primary,portfolio){
 if(!Array.isArray(primary)||!primary.length)return true;
 const byDate=new Map(portfolio.map(r=>[r.date,r]));
 const overlap=primary.filter(r=>byDate.has(r.date));
 return overlap.length>=2&&overlap.every(r=>byDate.get(r.date).splitFactor===1&&Math.abs(r.close-byDate.get(r.date).close)<=1e-8);
}
// Both canonical Phase-1 scripts use Yahoo quote.close (split-adjusted, not
// dividend-adjusted). Only compare the identical source basis; no splicing.
export function matchingPortfolioAdjustedOverlap(primary,portfolio,primaryUrl){
 if(!Array.isArray(primary)||!primary.length)return true;
 if(primaryUrl!==MARKET_TRENDS_PRICE_URL)return false;
 const byDate=new Map(portfolio.map(r=>[r.date,r]));
 const overlap=primary.filter(r=>byDate.has(r.date));
 return overlap.length>=2&&overlap.every(r=>Math.abs(r.close-byDate.get(r.date).adjustedClose)<=1e-8);
}
export function validatePublishedPortfolioReport(p){
 if(p?.format!=='PILOT_PUBLIC_HISTORY_V1'||p.source!=='Yahoo Finance / Federal Reserve H.10 DEXKOUS'||p.database_writes!==0||!Array.isArray(p.rows)||p.rows.length>12000||p.rows.some(x=>!['USDKRW',...PUBLIC_TICKERS].includes(x?.ticker)))throw Error('과거 시세 형식 오류');
 return p.rows;
}
export async function loadPublishedPortfolioRows({fetcher=fetch,acceptClose}={}){
 const r=await fetcher('./data/portfolio-public-history.json',{credentials:'omit',cache:'no-store',redirect:'error'});
 if(!r.ok)throw Error('ETF·환율 이력 미게시');
 const payload=await r.json();
 if(acceptClose&&!acceptClose(payload))throw Error('과거 시세 보고값 확인 필요');
 return validatePublishedPortfolioReport(payload);
}
export async function loadPublishedRecentFx({fetcher=fetch}={}){
 const r=await fetcher('./data/recent-usdkrw-history.json',{credentials:'omit',cache:'no-store',redirect:'error'});
 if(!r.ok)throw Error('보조 환율 미게시');return r.json();
}
// Preserve the original FRED observations. Only supplement later missing dates.
export function mergeRecentFx(rows,p,today=new Date().toISOString().slice(0,10)){
 if(p?.format!=='PILOT_RECENT_FX_V1'||p.source!=='Yahoo Finance KRW=X'||p.database_writes!==0||!Array.isArray(p.rows)||p.rows.length>40)throw Error('보조 환율 형식 오류');
 const last=rows.filter(r=>r.ticker==='USDKRW').map(r=>r.date).sort().at(-1)||'',seen=new Set();
 const extra=[];
 for(const r of p.rows){if(r.ticker!=='USDKRW'||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(Date.parse(r.date+'T00:00:00Z'))||new Date(r.date+'T00:00:00Z').toISOString().slice(0,10)!==r.date||r.date>=today||!Number.isFinite(r.close)||r.close<=100||r.close>=10000||seen.has(r.date))throw Error('보조 환율 관측값 오류');seen.add(r.date);if(r.date>last)extra.push({...r,source:'Yahoo Finance KRW=X'});}
 return [...rows,...extra];
}

// Legacy rows inherit the provider from the file. Never overwrite a
// conflicting explicit provider when validating forecast inputs.
export function fxSourceMatches(row,recent=false){
 const source=recent?'Yahoo Finance KRW=X':'Federal Reserve H.10 DEXKOUS';
 const symbol=recent?'KRW=X':'DEXKOUS';
 return (row.source===undefined||row.source===source)&&
  (row.source_symbol===undefined||row.source_symbol===symbol);
}

// Return FX only; preserve row-level source. No extra acquisition or persisted copy.
export async function loadExistingFx({origin,fetcher=fetch,today=new Date(),acceptClose}={}){
 const page=new URL(origin);if(page.protocol!=='https:'||page.hostname!=='whsmac.github.io'||!page.pathname.startsWith('/investlab-test-pages/')||page.username||page.password)throw Error('허용되지 않은 TEST FX 페이지');
 const read=(rel,options)=>{const url=new URL(rel,page);if(url.origin!==page.origin||!['/investlab-test-pages/data/portfolio-public-history.json','/investlab-test-pages/data/recent-usdkrw-history.json'].includes(url.pathname)||url.search||url.hash)throw Error('허용되지 않은 FX 자료 경로');return fetcher(url.href,options);};
 const [primary,fallback]=await Promise.allSettled([loadPublishedPortfolioRows({fetcher:read,acceptClose}),loadPublishedRecentFx({fetcher:read})]);
 const published=primary.status==='fulfilled'?primary.value:[];
 const rejected=new Set(acceptClose?published.filter(r=>!acceptClose(r)||(r.ticker==='USDKRW'&&!fxSourceMatches(r))).map(r=>r.ticker):[]);
 const accepted=published.filter(r=>!rejected.has(r.ticker));
 const raw=accepted.filter(r=>r.ticker==='USDKRW');
 let rows=raw, fallbackFailed=fallback.status!=='fulfilled';
 if(!fallbackFailed&&acceptClose&&(!acceptClose(fallback.value)||!Array.isArray(fallback.value.rows)||!fallback.value.rows.every(r=>acceptClose(r)&&fxSourceMatches(r,true))))fallbackFailed=true;
 if(!fallbackFailed){try{rows=mergeRecentFx(raw,fallback.value,today.toISOString().slice(0,10));}catch{fallbackFailed=true;}}
 // Map existing observations, keeping H.10 and later Yahoo fallback separate.
 return {rows:rows.map(r=>({date:r.date,close:r.close,source:r.source==='Yahoo Finance KRW=X'?'Yahoo Finance KRW=X':'Federal Reserve H.10 DEXKOUS'})).sort((a,b)=>a.date.localeCompare(b.date)),
  // The validated Yahoo overlap is evidence for a separate comparison only.
  yahooEvidence:fallbackFailed?[]:fallback.value.rows.map(({date,close})=>({date,value:close,source:'Yahoo Finance KRW=X'})),
  ...(rejected.has('USDKRW')?{unconfirmed:true}:{}),
  primaryFailed:primary.status!=='fulfilled',fallbackFailed,portfolioPrices:projectExistingPortfolioPrices(accepted,{today})};
}


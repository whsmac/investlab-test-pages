// Reuse the original published Phase 1 public history/FX readers and merge semantics.
export async function loadPublishedPortfolioRows({fetcher=fetch}={}){
 const r=await fetcher('./data/portfolio-public-history.json',{credentials:'omit',cache:'no-store',redirect:'error'});
 if(!r.ok)throw Error('ETF·환율 이력 미게시');
 const p=await r.json();
 if(p.format!=='PILOT_PUBLIC_HISTORY_V1'||p.source!=='Yahoo Finance / Federal Reserve H.10 DEXKOUS'||p.database_writes!==0||!Array.isArray(p.rows)||p.rows.length>12000||p.rows.some(x=>!['BITU','TQQQ','USD','QLD','SOXL','TSLL','PLTR','TSLA','USDKRW'].includes(x.ticker)))throw Error('과거 시세 형식 오류');
 return p.rows;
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

// Return FX only; preserve row-level source. No extra acquisition or persisted copy.
export async function loadExistingFx({origin,fetcher=fetch,today=new Date()}={}){
 const page=new URL(origin);if(page.protocol!=='https:'||page.hostname!=='whsmac.github.io'||!page.pathname.startsWith('/investlab-test-pages/')||page.username||page.password)throw Error('허용되지 않은 TEST FX 페이지');
 const read=(rel,options)=>{const url=new URL(rel,page);if(url.origin!==page.origin||!['/investlab-test-pages/data/portfolio-public-history.json','/investlab-test-pages/data/recent-usdkrw-history.json'].includes(url.pathname)||url.search||url.hash)throw Error('허용되지 않은 FX 자료 경로');return fetcher(url.href,options);};
 const [primary,fallback]=await Promise.allSettled([loadPublishedPortfolioRows({fetcher:read}),loadPublishedRecentFx({fetcher:read})]);
 const raw=primary.status==='fulfilled'?primary.value.filter(r=>r.ticker==='USDKRW'):[];
 let rows=raw, fallbackFailed=fallback.status!=='fulfilled';
 if(!fallbackFailed){try{rows=mergeRecentFx(raw,fallback.value,today.toISOString().slice(0,10));}catch{fallbackFailed=true;}}
 // Map existing observations, keeping H.10 and later Yahoo fallback separate.
 return {rows:rows.map(r=>({date:r.date,close:r.close,source:r.source==='Yahoo Finance KRW=X'?'Yahoo Finance KRW=X':'Federal Reserve H.10 DEXKOUS'})).sort((a,b)=>a.date.localeCompare(b.date)),
  primaryFailed:primary.status!=='fulfilled',fallbackFailed};
}

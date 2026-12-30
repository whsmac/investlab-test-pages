// Existing recorded source-sample file at its original repository path. Not an FOMC API or collector.
const PATH='./docs/phase2/fomc-source-samples-20261215.json';
const SHA='8f4168eabd764e35246371141b9d6b3436e02a38';
const finite=Number.isFinite;
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&finite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function adaptExistingFomcSamples(payload,{today=new Date()}={}){
 if(payload?.format!=='INVESTLAB_FOMC_SOURCE_SAMPLES_V1'||payload.historyComplete!==false||payload.firstAvailableIndependentlyVerified!==false||payload.modelEligible!==false||payload.reviewDate!=='2026-12-15'||!Array.isArray(payload.records)||payload.records.length!==7)throw Error('기존 FOMC 표본 판본 확인 실패');
 const dates=new Set(),rows=[];
 const todayDate=today.toISOString().slice(0,10);
 for(const r of payload.records){
  const date=r.publishedAt?.slice(0,10);
  if(!validDate(date)||date>todayDate||dates.has(date)||!finite(Date.parse(r.publishedAt))||!finite(r.lowerPct)||!finite(r.upperPct)||r.lowerPct>r.upperPct||r.statementUrl!=='https://www.federalreserve.gov/newsevents/pressreleases/monetary'+date.replaceAll('-','')+'a.htm'||(r.effectiveDate!==null&&(!validDate(r.effectiveDate)||r.effectiveDate<date)))throw Error('기존 FOMC 표본 투영 오류');
  dates.add(date);rows.push({date,value:{lower:r.lowerPct,upper:r.upperPct},publishedAt:r.publishedAt,effectiveDate:r.effectiveDate,action:r.action,source:'Federal Reserve FOMC',sourceUrl:r.statementUrl,version:SHA,estimated:false,forecast:false});
 }
 rows.sort((a,b)=>a.date.localeCompare(b.date));
 return {rows,latest:rows.at(-1),version:SHA};
}
export async function loadExistingFomcSamples({fetcher=fetch,origin,today=new Date()}={}){
 if(!origin)throw Error('TEST 페이지 주소 필요');
 const base=new URL(origin);
 if(base.protocol!=='https:'||base.hostname!=='whsmac.github.io'||!base.pathname.startsWith('/investlab-test-pages/'))throw Error('허용되지 않은 TEST 호스트');
 const url=new URL(PATH,base);
 if(url.origin!==base.origin||url.pathname!=='/investlab-test-pages/docs/phase2/fomc-source-samples-20261215.json'||url.search||url.hash||url.username||url.password)throw Error('허용되지 않은 FOMC 보관 경로');
 const response=await fetcher(url.href,{cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok||!String(response.headers?.get?.('content-type')||'').toLowerCase().includes('json'))throw Error('기존 FOMC 표본 읽기 실패');
 return adaptExistingFomcSamples(await response.json(),{today});
}

// D08 only: the same already-approved immutable seven-record blob in the exact
// loopback checkout. Never substitute a new source or relax the published reader.
const D08_ORIGIN='http://127.0.0.1:8765/market-trends.html';
const D08_SHA256='6a1d2406166586da47a38743168a67b08ddcd91fb3561bd2f35a7d12b38c74c3';
export async function loadD08PinnedFomcSamples({fetcher=fetch,origin,today=new Date()}={}){
 if(origin!==D08_ORIGIN)throw Error('허용되지 않은 로컬 검증 경로');
 const url=new URL(PATH,origin);
 const response=await fetcher(url.href,{cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok||!String(response.headers?.get?.('content-type')||'').toLowerCase().includes('json'))throw Error('기존 로컬 FOMC 표본 읽기 실패');
 return decodePinnedFomc(await response.arrayBuffer(),today);
}
export async function decodePinnedFomc(bytes,today=new Date()){
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==D08_SHA256)throw Error('기존 로컬 FOMC 표본 판본 불일치');
 return {...adaptExistingFomcSamples(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),{today}),localPinned:true};
}

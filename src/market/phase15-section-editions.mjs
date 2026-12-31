// Source-neutral projections for already approved, versioned text and personal documents.
// No queries, credential handling, private-data storage, network or cross-user sharing here.
import {validateReportProvenance} from './phase15-report-provenance.mjs';
import {selectKnownEdition,LATEST_EDITION} from './phase15-edition-selection.mjs';
import {validDay,periodView,changeBetween,calendarStart} from './phase15-model.mjs';
import {PORTFOLIO_PRICE_URL,portfolioRowsFor,matchingPortfolioAdjustedOverlap} from './load-published-portfolio-history.mjs';
const text=x=>typeof x==='string'&&x.trim().length>0;
const utc=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(x)&&validDay(x.slice(0,10))&&Number.isFinite(Date.parse(x))&&Number(x.slice(11,13))<24&&Number(x.slice(14,16))<60&&Number(x.slice(17,19))<60;
const safe=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const copy=x=>structuredClone(x);
const sections=new Set(['market_summary','fed_briefing','inventory','glossary']);
const held=(detail)=>({status:'보류',detail,edition:null});
function validPayload(id,p){
 if(!p||typeof p!=='object')return false;
 if(id==='glossary')return Array.isArray(p.terms)&&p.terms.length===14&&p.terms.every(t=>text(t.term)&&text(t.definition))&&new Set(p.terms.map(t=>t.term.trim())).size===14;
 if(id==='inventory')return text(p.summary)&&Array.isArray(p.bullets)&&p.bullets.length>0&&p.bullets.every(t=>text(t.originalText)&&typeof t.estimated==='boolean');
 return text(p.originalText); // no generated reconstruction of source briefing
}
export function validateSectionEdition(row,{routes,knownAt,approvedReports}={}){
 if(!sections.has(row?.sectionId)||!(routes instanceof Map)||!routes.has(row.sectionId)||row.route!==routes.get(row.sectionId))throw Error('승인된 텍스트 원천 경로 없음');
 if(!utc(knownAt)||!utc(row.collectedAt)||!validDay(row.asOf)||row.asOf>row.collectedAt.slice(0,10)||Date.parse(row.collectedAt)>Date.parse(knownAt)||!text(row.source)||!safe(row.sourceUrl)||!text(row.version)||!text(row.method)||typeof row.estimated!=='boolean'||!validPayload(row.sectionId,row.payload))throw Error('텍스트 원문·판본·기준일 필드 오류');
 if(row.sectionId==='inventory'&&row.payload.bullets.some(b=>b.estimated)&&!row.estimated)throw Error('재고 추정 표시 누락');
 validateReportProvenance(row,row.sectionId,{approvedReports});
 return copy(row);
}
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
export function appendSectionEdition(log,row,options){
 const next=validateSectionEdition(row,options),prev=log.find(r=>r.sectionId===next.sectionId&&r.asOf===next.asOf&&r.version===next.version);
 if(prev){if(JSON.stringify(canonical(prev))!==JSON.stringify(canonical(next)))throw Error('동일 판본 충돌');return log.slice();}
 return [...log,next];
}
export function sectionEditionView(rows,id,{routes,knownAt,selection=LATEST_EDITION,approvedReports}={}){
 if(!(routes instanceof Map)||!routes.has(id)||!utc(knownAt))return held('원문·이용조건·공통 경로 확인 대기');
 if(!Array.isArray(rows))return held('원문 판본 목록 확인 실패');
 const matching=rows.filter(r=>r?.sectionId===id);
 if(matching.some(r=>!utc(r.collectedAt)))return held('원문 판본 가용시각 확인 실패');
 const candidates=matching.filter(r=>Date.parse(r.collectedAt)<=Date.parse(knownAt));
 let valid;try{valid=candidates.map(r=>validateSectionEdition(r,{routes,knownAt,approvedReports}));}catch{return held('원문·출처·판본 확인 실패');}
 // No silent replacement of an immutable identity.
 const unique=[];try{for(const r of valid){const next=appendSectionEdition(unique,r,{routes,knownAt,approvedReports});unique.splice(0,unique.length,...next);}}catch{return held('동일 판본 충돌');}
 const selected=selectKnownEdition(unique,selection);
 if(!selected.edition)return {...held(selected.detail),history:selected.history,selection};
 return {status:'보존 원문 조회',...selected};
}
// Only an already verified owner-scoped reader may supply this envelope. Never read the legacy shared key.
const uid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
export function validWatchTicker(ticker){
 return typeof ticker==='string'&&/^[A-Z0-9.^=\-]{1,25}$/.test(ticker)&&!/^(\^?VIX|\^?VXN)(?:$|[.=-])/.test(ticker);
}
// Shared pure price projection. No network, storage, or implication that the supplied list is persisted.
export function projectWatchlistTickers(tickers,{prices=new Map(),priceSource=null,stale=new Set(),period='1d',portfolioPrices=null,watchHistory=null}={}){
 if(!Array.isArray(tickers)||!(prices instanceof Map)||!(stale instanceof Set))throw Error('관심종목 데이터 형식 오류');
 const seen=new Set(),items=[];
 for(const ticker of tickers){
  if(!validWatchTicker(ticker)||seen.has(ticker))throw Error('관심종목 형식·중복 또는 이용조건·범위 보류 확인 실패');
  seen.add(ticker);
  const raw=prices.get(ticker)||[];
  const rows=Array.isArray(raw)?raw.map(r=>({date:r?.date,value:r?.close})):[];
  const valid=Array.isArray(raw)&&rows.every((r,i)=>validDay(r.date)&&Number.isFinite(r.value)&&r.value>0&&(!i||r.date>rows[i-1].date));
  let v=valid&&text(priceSource?.label)&&safe(priceSource?.url)&&!stale.has(ticker)?periodView({kind:'price',cadence:'일간'},rows,period):null;
  let source=v?.latest?{label:priceSource.label,url:priceSource.url}:null;
  // Don’t concatenate price sources or override a valid current primary comparison.
  if(!v?.change&&valid){
   const alternate=portfolioRowsFor(portfolioPrices,ticker);
   if(alternate&&matchingPortfolioAdjustedOverlap(raw,alternate,priceSource?.url)){
    const p=periodView({kind:'price',cadence:'일간'},alternate.map(r=>({date:r.date,value:r.adjustedClose})),period);
    // A primary quote cannot move back to an older date to gain a longer return.
    if(p.latest&&(!v?.latest||p.change&&p.latest.date===v.latest.date)){
     v=p;source={label:'1단계 공개 포트폴리오 Yahoo 종가 (분할 반영·배당 제외)',url:PORTFOLIO_PRICE_URL};
    }
   }
  }
  // Use supplemental same-basis daily observations only when the original
  // routes lack history/comparison. A complete, newer Phase-1 history wins.
  let listingChange=null,listingDate=null;
  const supplement=typeof watchHistory==='function'?watchHistory(ticker):null;
  if(supplement&&Array.isArray(supplement.rows)&&text(supplement.label)&&safe(supplement.url)){
   const supplemental=supplement.rows.map(r=>({date:r.date,value:r.close,kind:'보고',source:supplement.label,sourceUrl:supplement.url}));
   const isValid=supplemental.length>=2&&supplemental.every((r,i)=>validDay(r.date)&&Number.isFinite(r.value)&&r.value>0&&(!i||r.date>supplemental[i-1].date));
   if(isValid){
    const def={kind:'price',cadence:'일간'};
    const compared=periodView(def,supplemental,period);
    // No mixing prices from unequal sources or share bases. Prefer the
    // longer, exact-basis archive only where Phase-1 has no matching view.
    const byDay=new Map(supplemental.map(r=>[r.date,r.value]));
    const primaryUrl=source?.url??priceSource?.url;
    const primaryKnown=primaryUrl==='https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json'||primaryUrl===PORTFOLIO_PRICE_URL;
    const primaryRows=primaryUrl===PORTFOLIO_PRICE_URL?(portfolioRowsFor(portfolioPrices,ticker)||[]).map(r=>({date:r.date,value:r.adjustedClose})):valid?rows:[];
    const overlap=primaryRows.filter(r=>byDay.has(r.date));
    const compatible=primaryKnown&&overlap.length>=2&&overlap.every(r=>Math.abs(byDay.get(r.date)-r.value)<(supplement.automatic?1e-8:.005));
    const incomplete=!v?.change||v.points.some((r,i)=>i&&Date.parse(r.date)-Date.parse(v.points[i-1].date)>7*86400000);
    const noRollback=!primaryKnown||!primaryRows.length||compared.latest.date>=primaryRows.at(-1).date;
    // A newer already-published Phase-1 close wins only with confirmed
    // matching overlapping close basis; don't splice two source series.
    const newer=!!v?.latest&&compared.latest.date>v.latest.date;
    const sameDate=!!v?.latest&&compared.latest.date===v.latest.date;
    const completeExtension=incomplete&&sameDate&&compared.change&&compared.points.length>=v.points.length&&Math.abs(compared.latest.value-v.latest.value)<.005;
    if(noRollback&&(!v?.latest&&(!primaryKnown||!primaryRows.length||compatible)||(compatible&&((newer&&supplement.automatic&&!supplement.stale)||completeExtension)))){
     v=compared;source={label:supplement.label,url:supplement.url,checkedAt:supplement.checkedAt,publishedAt:supplement.publishedAt,stale:supplement.stale};
     if(!v.change&&supplement.firstTrade===supplemental[0].date&&calendarStart(v.latest.date,period)<supplement.firstTrade){
      listingDate=supplement.firstTrade;listingChange=changeBetween('price',supplemental[0].value,v.latest.value);
      v={...v,points:supplemental,status:'상장 이후 이력 · 선택 기간 전체 수익률 아님'};
     }
    }
   }
  }
  // Mark actual gaps instead of drawing artificial continuous lines. A
  // valid, same-basis endpoint return is preserved (no invented prices).
  if(v?.points?.length>=2&&v.points.some((r,i)=>i&&Date.parse(r.date)-Date.parse(v.points[i-1].date)>7*86400000)){
   v={...v,points:v.points.map((r,i)=>({...r,breakBefore:!!i&&(r.breakBefore===true||Date.parse(r.date)-Date.parse(v.points[i-1].date)>7*86400000)})),status:'일별 종가 이력 공백'};
  }
  items.push({ticker,latest:v?.latest||null,change:v?.change||null,baseline:v?.baseline||null,points:v?.points||[],source,status:v?.status||'가격 자료 확인 대기',...(listingChange?{listingChange,listingDate}:{})});
 }
 return items;
}
export function personalWatchlistView(document,{actorId,consent=false,serverVerified=false,rlsVerified=false,...options}={}){
 const empty=(detail)=>({status:'보류',detail,items:[]});
 if(!uid(actorId)||!consent||!serverVerified||!rlsVerified||!document||document.ownerId!==actorId)return empty('본인 인증·서버 소유권/접근 범위 확인 대기');
 if(!Array.isArray(document.tickers)||!text(document.version)||!utc(document.updatedAt))return empty('개인 목록 판본·형식 확인 실패');
 try{return {status:'본인 목록',items:projectWatchlistTickers(document.tickers,options),version:document.version,updatedAt:document.updatedAt};}
 catch{return empty('관심종목 형식·중복 또는 이용조건·범위 보류 확인 실패');}
}


import {PORTFOLIO_PRICE_URL,fxSourceMatches} from '../market/load-published-portfolio-history.mjs';
import {alternativeInput,directSeries} from './alternative-editions.mjs';
import {nonReportedClose,pendingReason,closeReleaseDatesMatch,knownByClose} from './observation-status.mjs';
import {byId} from '../market/phase15-registry.mjs';
import {validDay} from '../market/phase15-model.mjs';

// The published readers project rows to date/close. Check explicit flags
// before projection so that a provisional value cannot become a report.
// 1.5 projects a public quote onto its trading day. A later availability
// boundary cannot survive that projection. Do not backdate it, or apply
// the generation date of the whole file to every historical quote.
function availableOnClose(row){
 const day=row.trading_date??row.date;
 if(day==null)return true;
 if(!validDay(day)||row.availableOn!=null&&row.availableOn!==day)return false;
 return closeReleaseDatesMatch(row,day,day)&&knownByClose(row,day);
}
// Benchmarks and FX use date/close, trends use trading_date/close_price.
// A second spelling must agree before either reader projects the raw row.
function consistentQuote(row){
 if(row.date!=null&&row.trading_date!=null&&row.date!==row.trading_date)return false;
 for(const value of [row.close,row.close_price]){
  if(value===undefined)continue;
  if(typeof value!=='number'&&!(typeof value==='string'&&value.trim()))return false;
  if(!Number.isFinite(Number(value))||row.value!==undefined&&Number(value)!==row.value)return false;
 }
 return row.close===undefined||row.close_price===undefined||Number(row.close)===Number(row.close_price);
}

// 1.5 strips these optional fields during projection. Check them while
// the provider row is still available, including during offline replay.
const benchmarkSymbols=new Map([['SPX','^GSPC'],['NDX','^NDX']]);
export function benchmarkSourceSymbol(ticker){
 return benchmarkSymbols.get(ticker);
}
const trendUnits=new Map(['us10y','wti','gold'].map(id=>{
 const def=byId.get(id);
 return [def.binding.symbol,def.unit];
}));
// Normalized history can retain optional raw identifiers. Match the
// requested series even when the conflicting ticker is itself valid.
export function matchesInputSeries(id,row){
 const ticker=byId.get(id)?.binding?.symbol;
 if(!ticker||!row||row.ticker!==undefined&&row.ticker!==ticker)return false;
 if(id==='usdkrw')return fxSourceMatches(row,row.source==='Yahoo Finance KRW=X');
 return row.source_symbol===undefined||row.source_symbol===(benchmarkSourceSymbol(ticker)??ticker);
}

// The adapter can omit a ticker and translate index_points to the registry unit.
// Validate any retained raw fields against the implied series before scoring.
export function consistentInputQuote(id,row){
 const def=byId.get(id);
 if(!def?.binding||!row)return false;
 const ticker=def.binding.symbol;
 const unit=benchmarkSymbols.has(ticker)&&row.unit===def.unit?'index_points':row.unit;
 return consistentQuote(row)&&consistentInstrument(row,ticker,unit);
}
function consistentInstrument(row,ticker=row.ticker,unit=row.unit){
 const {currency,price_basis,source_symbol}=row;
 if(ticker==='USDKRW')return (unit===undefined||unit===byId.get('usdkrw').unit)&&
  (currency===undefined||currency==='KRW')&&price_basis!=='adjusted_close'&&price_basis!=='index_close';
 const index=benchmarkSymbols.has(ticker);
 if(!index&&!trendUnits.has(ticker))return true;
 return (currency===undefined||currency==='USD')&&
  (unit===undefined||unit===(index?'index_points':trendUnits.get(ticker)))&&
  (price_basis===undefined||price_basis===(index?'index_close':'unadjusted_close'))&&
  (source_symbol===undefined||source_symbol===(index?benchmarkSourceSymbol(ticker):ticker));
}

// A published reader drops reference flags, links and series identifiers.
// Apply the same origin check as restored inputs before that projection.
const directTickers=new Map(directSeries.map(id=>[byId.get(id).binding.symbol,id]));
// File headers have no ticker. Their provenance must be valid for
// every direct series they supply, even if an extra ticker is present.
const fileSeries=new Map([
 ['BENCHMARK_REVIEW_ONLY',['nasdaq100','sp500']],
 ['MARKET_TRENDS_REVIEW_ONLY',['us10y','wti']],
 ['PILOT_PUBLIC_HISTORY_V1',['usdkrw']],
 ['PILOT_RECENT_FX_V1',['usdkrw']]
]);
export function referenceOrigin(id,row){
 return alternativeInput({id,binding:row.binding,rows:[row]});
}
function referenceOnly(row){
 if(row.curatedReport===true||row.trackerFact===true)return true;
 if(![row.sourceUrl,row.url,row.series,row.seriesId,row.basis,row.source,row.binding].some(Boolean))return false;
 // Inspect the header alone. Mixed portfolio rows have their own checks.
 const excluded=id=>referenceOrigin(id,row);
 const id=directTickers.get(row.ticker);
 return !!(id&&excluded(id)||fileSeries.get(row.mode)?.some(excluded)||fileSeries.get(row.format)?.some(excluded));
}

export function reportedClose(row){
 return !!row&&!row.private&&row.scope!=='private-descriptive-only'&&
  row.modelEligible!==false&&row.historicalPointInTimeEligible!==false&&!row.alternativeDefinition&&
  (row.estimated===undefined||row.estimated===false)&&!nonReportedClose(row)&&!pendingReason(row)&&consistentInstrument(row)&&consistentQuote(row)&&availableOnClose(row)&&!referenceOnly(row);
}

// A normalized chart point can retain optional raw evidence. The point
// and the original file must identify the same instrument and close.
export function reportedChartPoint(id,row){
 if(!Number.isFinite(row?.value)||!validDay(row.date)||!matchesInputSeries(id,row))return false;
 if(id==='usdkrw')return reportedFxQuote(row,h10);
 const {binding,unit}=byId.get(id);
 if(row.source!==undefined&&row.source!==binding.source&&row.source!=='Yahoo Finance')return false;
 const index=benchmarkSymbols.has(binding.symbol);
 const rawUnit=index&&row.unit===unit?'index_points':row.unit;
 return reportedClose({...row,ticker:binding.symbol,unit:rawUnit});
}

// Projected FX rows can omit the ticker. Validate the implied instrument
// and reject conflicting raw prices before displaying a reported observation.
export function reportedFxQuote(row,source){
 if(!row||row.source!==source||!validDay(row.date)||!matchesInputSeries('usdkrw',row))return false;
 const value=row.value===undefined?row.close:row.value;
 return Number.isFinite(value)&&value>0&&
  reportedClose({...row,ticker:'USDKRW'});
}

// Keep rejected dates as gaps so an invalid latest quote cannot silently
// promote an older close, and a duplicate cannot supply either endpoint.
export function yahooFxEvidence(fx,asOf){
 const days=new Map(),source='Yahoo Finance KRW=X';
 if(!validDay(asOf)||!fx||fx.private||fx.scope==='private-descriptive-only'||fx.fallbackFailed)return days;
 const rows=fx.yahooEvidence??fx.rows;
 if(!Array.isArray(rows))return days;
 for(const row of rows){
  if(row?.source!==source||!validDay(row.date)||row.date>asOf)continue;
  const date=row.date,value=fx.yahooEvidence!=null?row.value:row.close;
  days.set(date,!days.has(date)&&Number.isFinite(value)&&reportedFxQuote(row,source)?
   {date,value,breakBefore:!!row.breakBefore}:null);
 }
 return days;
}

// Yahoo index and market files declare a single provider. FX is a separate
// publication with its own provider rules, including H.10 and KRW=X.
export function reportedMarketClose(row){
 return reportedClose(row)&&(row.source===undefined||row.source==='Yahoo Finance');
}

// A futures close needs a real publication day after its trading day.
// Keep the independent cash series available if that boundary is unknown.
export function marketPublicationDay(day,today){
 return validDay(day)&&day<=today.toISOString().slice(0,10)?day:null;
}

const h10='Federal Reserve H.10 DEXKOUS';

// The Phase 1.5 combined FX view can be partial when only the optional
// Yahoo file fails. For v3 keep a validated primary series independent
// of that display-only overlap. Never mark the merged view complete.
export function forecastFx(fx,today){
 if(!fx||fx.primaryFailed)return null;
 const rows=fx.rows.filter(r=>r.source===h10);
 if(!rows.length||rows.some((r,i)=>!validDay(r.date)||r.date>today||
    i>0&&r.date<=rows[i-1].date||!Number.isFinite(r.close)||r.close<=100||r.close>=10000))return null;
 return fx.fallbackFailed?{rows}:fx;
}

// Diagnostics for already loaded public data. No lookups or model inputs.
export function publicInputIssues(quotes,fx,modelFx=fx){
 const issues={};
 if(!quotes){
  issues.us10y=issues.wti='시장 시세 게시 파일 확인 불가 (미국 10년물·WTI)';
 }else{
  if(!quotes.series.get('^TNX')?.length)issues.us10y='게시 파일에 미국 10년물 관측 없음';
  if(!quotes.generatedOn)issues.wti='시장 시세 게시일 확인 불가 · WTI 확정 종가 입력 보류';
  else if(!quotes.series.get('CL=F')?.length)issues.wti='게시 파일에 확정된 WTI 종가 없음';
  for(const [ticker,id] of [['^TNX','us10y'],['CL=F','wti']]){
   if(quotes.unconfirmed?.has(ticker))issues[id]='게시 이력에 미확정 값 포함 · 종가 입력 보류';
  }
 }
 if(fx?.unconfirmed)issues.usdkrw='연준 H.10 환율에 미확정 값 포함 · 입력 보류';
 else if(!fx||fx.primaryFailed)issues.usdkrw='연준 H.10 환율 게시 이력 확인 불가';
 else if(!fx.rows.some(r=>r.source==='Federal Reserve H.10 DEXKOUS'))issues.usdkrw='게시 파일에 연준 H.10 환율 이력 없음';
 else if(!modelFx)issues.usdkrw='연준 H.10 환율 날짜·중복·수치 확인 필요 · 입력 보류';
 else if(fx.fallbackFailed)issues.usdkrw='Yahoo 보조 환율 확인 불가 · 연준 H.10 이력 별도 판정';
 return issues;
}

export function publicValue(input){
 if(!input||input.currentOnly||!input.fields?.length||!input.fields.every(Number.isFinite))return '';
 const digits=input.id==='us10y'?3:2;
 return input.fields.map(n=>n.toLocaleString('ko-KR',{minimumFractionDigits:digits,maximumFractionDigits:digits})).join(' / ')+' '+input.unit;
}

// Freeze only the formatted scalar from the public v3 price routes.
// Private readers, current-only signals and raw time series stay out.
const publicIds=new Set(['us10y','usdkrw','wti','nasdaq100','sp500']);
export function issuedValue(input){
 if(!publicIds.has(input.id)||input.private||input.estimated!==false||
    input.fields?.length!==1||typeof input.unit!=='string')return '';
 return publicValue(input);
}

export function directChange(id,valueUnit,previous,current){
 const raw=current-previous,rate=id==='us10y';
 const delta=Number((raw*(rate?100:1)).toFixed(rate?1:2));
 const unit=rate?'bp':valueUnit;
 const rounded=delta===0&&raw!==0;
 const display=rounded?(raw>0?'상승':'하락')+' (반올림 전)':(delta>0?'+':'')+delta+' '+unit;
 return {delta:rounded?null:delta,unit,display};
}

// Enrich the display copy only. Never attach a source to an unrelated proxy
// or infer direction from a newer reference quote.
export function publicComparison(input,asOf){
 if(!input||!issuedValue(input)||input.currentOnly||!input.previousDate||
    input.previousDate>=input.date||input.signs?.length!==1||![-1,0,1].includes(input.signs[0]))return input;
 const {source,sourceUrl}=byId.get(input.id).binding;
 const expected=input.id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':source;
 if(input.source!==expected)return input;
 const previous=input.previousValue;
 const comparable=Number.isFinite(previous)&&Math.sign(input.fields[0]-previous)===input.signs[0];
 const prior=comparable?publicValue({...input,fields:[previous]}):'';
 const pair=prior?' · 직전 보고값 '+prior+(prior===publicValue(input)&&input.signs[0]!==0?' (반올림 전 수치로 방향 판정)':''):'';
 const direction=['하락','보합','상승'][input.signs[0]+1];
 const count=Number.isInteger(input.comparable)?' · 과거 비교 가능 '+input.comparable+'건':'';
 const days=validDay(asOf)&&validDay(input.date)?(Date.parse(asOf)-Date.parse(input.date))/86400000:0;
 const age=days>0?' · 전망 기준일보다 '+days+'일 전 관측':'';
 const basis=input.id==='usdkrw'?' · H.10 관측일 기준 · 전주분 공표 일정 추정 적용 · 최초 공개 시각 미확인':'';
 // Use the actual model pair only. In particular, do not mix H.10 with a newer Yahoo quote.
 let changeLabel;
 if(comparable&&validDay(input.previousDate)&&validDay(input.date)){
  const {display}=directChange(input.id,input.unit,previous,input.fields[0]);
  changeLabel=input.previousDate+' 대비 '+display;
 }
 return {...input,changeLabel,publicSourceUrl:sourceUrl,url:input.url??sourceUrl,description:input.description??
  (input.previousDate+' → '+input.date+' · '+direction+count+age+basis+pair)};
}

export function inputSummary(market,result){
 if(market.model!=='consensus'||!result.coverage)return '';
 const warnings=[...new Set(Object.values(market.inputIssues??{}))];
 const status=result.estimates.length?'트래커 '+result.coverage.used.length+'/47개 반영':'트래커 전망 보류';
 return [status,...warnings].join(' · ');
}

export function publicPairBinding(id){
 if(!publicIds.has(id))return;
 const {binding,unit}=byId.get(id);
 const fx=id==='usdkrw',url=fx?PORTFOLIO_PRICE_URL:binding.sourceUrl;
 return {unit,source:fx?h10:binding.source,sourceUrl:binding.sourceUrl,
  url,ticker:binding.symbol,file:new URL(url).pathname.split('/').at(-1)};
}

// Only describe the two published closes already used by v3. The agency
// link for H.10 is not the file that the portfolio adapter actually read.
export function inputPairSource(input,asOf){
 if(!input||!issuedValue(input)||!validDay(asOf)||!validDay(input.date)||input.date>asOf||
    !validDay(input.previousDate)||input.previousDate>=input.date||!Number.isFinite(input.previousValue)||
    input.signs?.length!==1||Math.sign(input.fields[0]-input.previousValue)!==input.signs[0])return;
 const {unit,source,sourceUrl,url,ticker,file}=publicPairBinding(input.id);
 if(input.unit!==unit||input.source!==source||input.publicSourceUrl!==sourceUrl)return;
 const prior=publicValue({...input,fields:[input.previousValue]});
 const w=input.windows;
 const coverage=w&&[w.total,w.short,w.discontinuous,w.stale,input.comparable].every(n=>Number.isInteger(n)&&n>=0)&&
  w.total===input.comparable+w.short+w.discontinuous+w.stale?
  ['과거 사례 '+w.total+'건 중 비교 '+input.comparable+'건',w.short&&'관측 쌍 부족 '+w.short+'건',
   w.discontinuous&&'출처·기준 또는 시계열 단절 '+w.discontinuous+'건',w.stale&&'허용 간격 초과 '+w.stale+'건',
   w.total>input.comparable&&'미비교 구간은 중립 처리'].filter(Boolean).join(' · '):'';
 const d=input.directions;
 const directions=coverage&&d&&[d.same,d.opposite,d.flat].every(n=>Number.isInteger(n)&&n>=0)&&
  d.same+d.opposite+d.flat===input.comparable?
  '현재와 같은 방향 '+d.same+'건 · 반대 '+d.opposite+'건 · 보합 포함 '+d.flat+'건 · 비교 제외 '+(w.total-input.comparable)+'건':'';
 const h=input.shortHistory;
 const range=coverage&&w.short&&validDay(h?.first)&&h.first<=asOf&&Array.isArray(h.ends)&&
  h.ends.length===w.short&&h.ends.every(d=>validDay(d)&&d<h.first)?
  '게시 이력 시작 '+h.first+' · 이전 사례 종료일 '+h.ends[0]+(w.short>1?'~'+h.ends.at(-1):''):'';
 const offsets=input.sessionOffsets;
 const timing=coverage&&Array.isArray(offsets)&&offsets.length&&offsets.length<=input.comparable&&
  offsets.every(p=>[p.indexPrior,p.end,p.prior,p.last].every(validDay)&&p.indexPrior<p.end&&p.prior<p.last&&p.last<=p.end&&p.end<=asOf)?
  '지수와 관측일이 다른 비교 '+offsets.length+'건 · '+offsets.map(p=>
   '지수 '+p.indexPrior+'→'+p.end+' / 지표 '+p.prior+'→'+p.last).join(' · '):'';
 const detail=input.previousDate+' '+prior+' → '+input.date+' '+publicValue(input)+
  ' · 보고값 · 표시 전 원수치로 방향 계산 · '+input.previousValue+' → '+input.fields[0]+' '+unit+(coverage?' · '+coverage:'')+(directions?' · '+directions:'')+(range?' · '+range:'')+(timing?' · '+timing:'');
 return {url,file,ticker,directions,source:file+' · '+ticker,detail};
}

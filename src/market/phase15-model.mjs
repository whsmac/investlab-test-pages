import {quarterOrdinal} from './phase15-z1-margin-policy.mjs';
import {INDICATORS, PERIODS, byId} from './phase15-registry.mjs';
import {applyScalarArchive} from './phase15-scalar-archive.mjs';
import {structuredPeriodView} from './phase15-structured.mjs';
import {loadExistingFomcSamples,loadD08PinnedFomcSamples} from './load-existing-fomc-samples.mjs';
import {loadPublishedMarketTrends} from './load-published-market-trends.mjs';
import {loadExistingFx} from './load-published-portfolio-history.mjs';
import {loadPublishedMarketIndices} from './load-published-market-indices.mjs';
const DAY=86400000;
export const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const dateMs=d=>Date.parse(d+'T00:00:00Z');
const dateStr=n=>new Date(n).toISOString().slice(0,10);
const fmtPeriod=new Map(PERIODS.map(p=>[p.id,p.label]));
export const supportsPeriod=(def,p)=>fmtPeriod.has(p)&&(
 def.cadence==='일간'||(def.cadence==='주간'&&p!=='1d')||
 (def.cadence==='월간'&&!['1d','1w'].includes(p))||
 (def.cadence==='분기'&&['6m','1y','3y'].includes(p))||
 (def.cadence==='비정기'&&!['1d','1w'].includes(p))
);
export function calendarStart(end,p){
 if(!validDay(end)||!fmtPeriod.has(p))throw Error('기간 기준일 오류');
 const d=new Date(dateMs(end));
 if(p==='1d'||p==='1w')return dateStr(d.getTime()-(p==='1d'?1:7)*DAY);
 const day=d.getUTCDate(),months={ '1m':1,'6m':6,'1y':12,'3y':36 }[p];
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);
 const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 d.setUTCDate(Math.min(day,last));return dateStr(d.getTime());
}
export function changeBetween(kind,first,last){
 if(!Number.isFinite(first)||!Number.isFinite(last))return null;
 const delta=last-first;
 if(kind==='price')return first>0?{value:delta/first*100,unit:'%'}:null;
 if(kind==='rate'||kind==='inflation')return {value:delta*100,unit:'bp'};
 if(kind==='spread_bp')return {value:delta,unit:'bp'};
 if(kind==='points')return {value:delta,unit:'pt'};
 if(kind==='multiple')return {value:delta,unit:'배'};
 if(kind==='balance')return {value:delta,unit:'금액',percent:first>0?delta/first*100:null};
 return null; // flow / ranges / composite require their own definitions, not price returns.
}
// Calendar-month identity, not arbitrary day tolerance. Projection only: do not alter saved observations.
const monthOrdinal=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
function monthlyPeriodView(def,rows,p,latest,start){
 const monthStart=monthOrdinal(start),end=monthOrdinal(latest.date),seen=new Set();
 if(rows.some((r,i)=>!validDay(r.date)||!Number.isFinite(r.value)||i&&r.date<=rows[i-1].date))return {latest:null,points:[],change:null,status:'월별 관측 좌표 확인 대기'};
 for(const r of rows){const key=monthOrdinal(r.date);if(seen.has(key))return {latest:null,points:[],change:null,status:'동일 기준월 판본 확인 대기'};seen.add(key);}
 const points=rows.filter(r=>monthOrdinal(r.date)>=monthStart).map((r,i,selected)=>({...r,breakBefore:r.breakBefore===true||i>0&&monthOrdinal(r.date)!==monthOrdinal(selected[i-1].date)+1}));
 const first=points[0];
 if(!first||monthOrdinal(first.date)!==monthStart||first.date===latest.date)return {latest,points,change:null,status:'정확한 기간 시작 기준월 부족'};
 if(points.length!==end-monthStart+1||points.slice(1).some(r=>r.breakBefore))return {latest,points,baseline:first.date,change:null,status:'기간 중 월별 관측 공백'};
 const change=changeBetween(def.kind,first.value,latest.value);
 return {latest,points,baseline:first.date,change,status:change?'조회 가능':'변화 산식 확인 대기'};
}
// Weekly source has an explicit weekly cadence; a >10-day interval is not a continuous week.
// For an exact 1-week comparison allow only the seven actual days (existing H.4.1 Wednesdays).
function weeklyProjection(points){return points.map((r,i)=>({...r,breakBefore:r.breakBefore===true||i>0&&dateMs(r.date)-dateMs(points[i-1].date)>10*DAY}));}
// Sum explicit disjoint coverage only. Observation date and covered interval are different fields.
export function flowWindow(rows,{start,end,unit,basis}={}){
 if(!validDay(start)||!validDay(end)||start>end||!unit||!basis||!Array.isArray(rows))return null;
 // An intersecting interval may not be prorated or silently excluded.
 if(rows.some(r=>!validDay(r.start)||!validDay(r.end)||r.start>r.end))return null;
 const selected=rows.filter(r=>r.end>=start&&r.start<=end);
 if(!selected.length||selected.some((r,i)=>!Number.isFinite(r.value)||typeof r.estimated!=='boolean'||r.unit!==unit||r.basis!==basis||r.start<start||r.end>end||(i&&(r.breakBefore===true||dateMs(r.start)!==dateMs(selected[i-1].end)+DAY)))||selected[0].start!==start||selected.at(-1).end!==end)return null;
 const crossings=selected.slice(1).flatMap((r,i)=>selected[i].value*r.value<0?[r.end]:[]);
 const total=selected.reduce((s,r)=>s+r.value,0);if(!Number.isFinite(total))return null;
 return {start,end,unit,basis,total,estimated:selected.some(r=>r.estimated===true),crossings};
}
function flowPeriodView(def,rows,p){
 const latest=rows.at(-1)||null,base={latest,points:[],change:null,flow:null};
 if(!supportsPeriod(def,p))return {...base,status:'주기상 선택 불가'};
 if(!latest)return {...base,status:'자료 없음'};
 if(rows.some((r,i)=>!validDay(r.date)||!Number.isFinite(r.value)||i&&r.date<=rows[i-1].date))return {...base,latest:null,status:'수급 관측 좌표 확인 대기'};
 const spec=def.flowSpec,observedStart=calendarStart(latest.date,p);
 const points=rows.filter(r=>r.date>=observedStart);
 if(spec?.approved!==true||typeof spec.basis!=='string'||!spec.basis.trim()||spec.unit!==def.unit)return {...base,points,status:'순수급 정의·단위 확인 대기'};
 if(rows.some(r=>!validDay(r.start)||!validDay(r.end)||r.start>r.end||r.end>r.date))return {...base,points,status:'수급 관측일·대상 구간 확인 대기'};
 // Period anchor is actual covered end, not publication/collection date.
 // A period is (prior calendar boundary, covered end]; use inclusive dates in the flow contract.
 // One day is exactly one covered calendar day, not two.
 const end=latest.end;
 // Quarter-aligned inclusive windows: never use clamped September/June day-of-month arithmetic.
 let start;
 if(def.cadence==='분기'){
  if(!Number.isFinite(quarterOrdinal(end)))return {...base,points,status:'분기 좌표 확인 대기'};
  const q=new Date(dateMs(end));q.setUTCDate(1);q.setUTCMonth(q.getUTCMonth()-({'6m':6,'1y':12,'3y':36}[p]-1));start=dateStr(q.getTime());
 }else start=dateStr(dateMs(calendarStart(end,p))+DAY);
 const flow=flowWindow(rows,{start,end,unit:spec.unit,basis:spec.basis});
 const coveredPoints=rows.filter(r=>r.end>=start&&r.start<=end);
 return {...base,points:coveredPoints,flow,baseline:flow?.start||null,status:flow?'순수급 누적 조회 · 기간 등락 아님':'선택 기간 전체 연속 구간·단위 확인 부족'};
}
const knownFxSource=r=>['Federal Reserve H.10 DEXKOUS','Yahoo Finance KRW=X'].includes(r?.source);
// Existing raw rows remain untouched. No equality of observation definitions is inferred
// merely because both stored routes use KRW/USD. Same-source intervals remain comparable.
function fxProjection(rows){
 return rows.map((r,i)=>({...r,sourceBreakBefore:i>0&&(!knownFxSource(r)||!knownFxSource(rows[i-1])||r.source!==rows[i-1].source),
  breakBefore:r.breakBefore===true||i>0&&(!knownFxSource(r)||!knownFxSource(rows[i-1])||r.source!==rows[i-1].source)}));
}
const mixedFx=points=>points.some((r,i)=>!knownFxSource(r)||i>0&&r.sourceBreakBefore===true);
export function periodView(def,rows,p){
 if(def.kind==='flow')return flowPeriodView(def,rows,p);
 if(def.kind==='range'||def.kind==='multi')return structuredPeriodView(def,rows,p,{calendarStart,supportsPeriod});
 const fx=def.id==='usdkrw';if(fx)rows=fxProjection(rows);
 const latest=rows.at(-1)||null;
 if(!supportsPeriod(def,p))return {latest,points:[],change:null,status:'주기상 선택 불가'};
 if(!latest)return {latest:null,points:[],change:null,status:'자료 없음'};
 if(!validDay(latest.date))throw Error('관측일 오류');
 if(rows.length<2)return {latest,points:[latest],change:null,status:'관측점 부족'};
 const start=calendarStart(latest.date,p);
 if(def.id==='margin_debt'&&def.cadence==='분기'){
  if(rows.some((r,i)=>!Number.isFinite(quarterOrdinal(r.date))||!Number.isFinite(r.value)||i&&r.date<=rows[i-1].date))return {latest:null,points:[],change:null,status:'분기별 관측 좌표 확인 대기'};
  const end=quarterOrdinal(latest.date),firstQ=end-({'6m':2,'1y':4,'3y':12}[p]);
  const points=rows.filter(r=>quarterOrdinal(r.date)>=firstQ).map((r,i,a)=>({...r,breakBefore:r.breakBefore===true||i>0&&quarterOrdinal(r.date)!==quarterOrdinal(a[i-1].date)+1}));
  if(!points.length||quarterOrdinal(points[0].date)!==firstQ)return {latest,points,change:null,status:'정확한 기간 시작 기준분기 부족'};
  if(points.length!==end-firstQ+1||points.slice(1).some(r=>r.breakBefore))return {latest,points,change:null,status:'기간 중 분기별 관측 공백'};
  return {latest,points,baseline:points[0].date,change:changeBetween(def.kind,points[0].value,latest.value),status:'조회 가능'};
 }
 if(def.cadence==='월간')return monthlyPeriodView(def,rows,p,latest,start);
 // 일간은 직전 관측(거래일), 그 외는 달력 경계 이전의 가장 가까운 관측.
 const tolerance={'일간':7,'주간':10,'월간':40,'분기':110,'비정기':0}[def.cadence];
 const first=p==='1d'?rows.at(-2):rows.findLast(r=>r.date<=start);
 const beyond=first&&(p==='1d'?dateMs(latest.date)-dateMs(first.date):dateMs(start)-dateMs(first.date))>tolerance*DAY;
 const select=from=>{const selected=rows.filter(r=>r.date>=from);return def.cadence==='주간'?weeklyProjection(selected):selected;};
 const actual=select(start);
 const weeklyMismatch=def.cadence==='주간'&&p==='1w'&&first?.date!==start;
 if(!first||beyond||weeklyMismatch||first.date===latest.date)return {latest,points:actual,change:null,status:'기간 시작 관측값 부족'+(fx&&mixedFx(actual)?' · 환율 원천 전환/정의 미확인':''),...(fx?{fxSourceTransition:mixedFx(actual)}:{})};
 const points=select(first.date);
 if(fx&&mixedFx(points))return {latest,points,baseline:first.date,change:null,fxSourceTransition:true,status:'기간 중 환율 원천 전환/정의 미확인 · 동일 기준 변화 보류'};
 // A documented interior gap is not silently bridged or compared as a complete period.
 if(points.slice(1).some(r=>r.breakBefore===true))return {latest,points,baseline:first.date,change:null,status:'기간 중 관측 공백'};
 return {latest,points,baseline:first.date,change:changeBetween(def.kind,first.value,latest.value),status:'조회 가능'};
}
export function priceIndex(points){
 const first=points[0]?.value;
 return Number.isFinite(first)&&first>0?points.map(r=>({...r,value:r.value/first*100})):[];
}
// Report only fixed, non-sensitive outcomes of existing readers. Never
// expose arbitrary exception messages/stacks or infer a provider outage.
const readFailureLabels=Object.freeze({
 'address-rejected':'허용된 기존 주소/자료 경로 확인 필요',
 'not-published':'기존 게시 파일 미게시 (404 응답)',
 'http-response':'기존 게시 파일 HTTP 응답 오류',
 'response-format':'기존 게시 파일 형식 또는 판본 확인 실패',
 'request-or-processing':'요청 또는 응답 처리 실패 · 네트워크/접근 원인 미확정',
 'fx-both':'기본·보조 환율 경로 모두 읽기 실패 · 개별 원인 미확인',
 'unknown':'상세 원인 미확인'
});
const knownRefusals=new Set(['허용되지 않은 TEST 호스트','허용되지 않은 TEST 페이지','허용되지 않은 지수 데이터 경로','허용되지 않은 데이터 경로','허용되지 않은 TEST FX 페이지','허용되지 않은 FX 자료 경로','허용되지 않은 FOMC 보관 경로','허용되지 않은 로컬 검증 경로']);
const knownAbsent=new Set(['시장지수 자동수집 파일 미게시','시장 동향 자동수집 파일 미게시']);
export function phase15PublicReadFailure(reason){
 const message=reason instanceof Error?reason.message:'';
 if(knownRefusals.has(message))return 'address-rejected';
 if(knownAbsent.has(message))return 'not-published';
 if(/^(시장지수 HTTP |시장 동향 HTTP )[1-5][0-9]{2}$/.test(message))return 'http-response';
 if(reason instanceof SyntaxError||['시장지수 파일은 JSON이어야 합니다.','시장 동향 자료 JSON 형식 오류','기존 FOMC 표본 판본 확인 실패','기존 로컬 FOMC 표본 판본 불일치'].includes(message))return 'response-format';
 if(reason instanceof TypeError||reason?.name==='AbortError')return 'request-or-processing';
 return 'unknown';
}
const failureDetail=code=>readFailureLabels[code]||readFailureLabels.unknown;
// No extra API, collection, write, or validation of source artifacts.
// Existing readers perform their original normal input handling. Adapt only the returned series.
export function adaptPhase1({trends=null,indices=null,fx=null,fomc=null,today=new Date(),errors={},diagnostics={}}={}){
 const out=new Map(),date=today.toISOString().slice(0,10),indexSeries=indices instanceof Map?indices:indices?.series;
 for(const def of INDICATORS){
  const {route,symbol,reason}=def.binding;
  const known=route==='market-trends'||route==='market-indices'||route==='portfolio-fx';
  const source=route==='market-trends'?trends?.series:route==='market-indices'?indexSeries:route==='portfolio-fx'?new Map([['USDKRW',fx?.rows||[]]]):null;
  const rows=known?(source?.get(symbol)||[]).map(r=>({date:r.date,value:r.close,...(r.source?{source:r.source}:{})})):[]; 
  // An overnight CL=F / GC=F quote can already carry tomorrow's US session date.
  // The pilot file has only a generation day. A later edition must confirm this tail.
  let pendingSession=null;
  if(route==='market-trends'&&['CL=F','GC=F'].includes(symbol)&&validDay(trends?.generatedOn)){
   while(rows.at(-1)?.date>=trends.generatedOn){
    const tail=rows.pop();
    pendingSession??=tail;
   }
  }
  const latest=rows.at(-1);
  const stale=!!latest&&(dateMs(date)-dateMs(latest.date)>7*DAY||trends?.stale?.has(symbol)===true);
  let status='보류',detail=reason||'기존 FX 저장본 공통 경로 연결 대기';
  if(known){status=errors[route]?'읽기 실패':!latest?'자료 없음':stale?'지연':'정상';
   const hasResponse=route==='market-trends'?!!trends:route==='market-indices'?!!indices:!!fx;
   detail=errors[route]?'기존 게시 파일 읽기 실패 · '+failureDetail(diagnostics[route]):!latest?(hasResponse?'기존 게시 자료에서 해당 지표 관측값 미확인':'기존 게시 자료 확인 대기'):stale?'마지막 관측일이 7일 초과':'기존 게시 이력 (신규 수집 없음)';}
  if(route==='portfolio-fx'&&latest){if(status==='정상'&&(fx.primaryFailed||fx.fallbackFailed))status='부분 자료';detail='기존 H.10 이력 및 이후 Yahoo 보조 관측만 사용 · 원천 전환 시 동일 기준 변화는 보류'+(fx.primaryFailed||fx.fallbackFailed?' · 일부 기존 게시 경로 읽기 실패':'');}
  const generated=route==='market-trends'?trends?.generatedOn:route==='market-indices'?indices?.generatedOn:null;
  // Report generation day is an existing file field, not publisher release or collection time.
  const sourceReportGeneratedOn=!!latest&&validDay(generated)&&generated>=latest.date&&generated<=date?generated:null;
  if(pendingSession)detail+=' · '+pendingSession.date+' 생성일 이후 선물 행은 마감 미확인으로 제외';
  out.set(def.id,{...def,rows,status,detail,...(pendingSession?{pendingSession}:{}),lastAsOf:latest?.date??null,
   sourcePublishedOn:null,sourceReportGeneratedOn,
   collectedAt:null,lastSuccessAt:null,version:null,estimated:known?false:def.estimate??null});
 }
 // Selected, incomplete company-independent official statements; never label as current.
 const f=out.get('fed_target_range');
 if(fomc?.rows?.length){
  const last=fomc.latest;
  out.set('fed_target_range',{...f,rows:fomc.rows,status:'지연',detail:(fomc.localPinned?'로컬 고정 판본 · ':'')+'기존 선별 FOMC 발표 표본 7건 · 최신 정책 수준/전체 이력 미확인 · 발표일 기준, 효력일 별도 · 기간 비교 보류',lastAsOf:last.date,sourcePublishedOn:last.date,version:fomc.version,estimated:false,effectiveCoverage:{complete:false},dateRule:'선별 발표일 · 실제 효력일 별도',modelEligible:false,binding:{route:'existing-fomc-samples',source:'Federal Reserve FOMC',sourceUrl:last.sourceUrl}});
 }else if(errors.fomc)out.set('fed_target_range',{...f,status:'읽기 실패',detail:'기존 FOMC 표본 읽기 실패 · '+failureDetail(diagnostics.fomc)+' · 신규 수집 없음'});
 return out;
}
// D08 private local review only: reuse the existing published public read paths.
// The individual readers still enforce their canonical HTTPS host and exact path.
// Do not forward local credentials, accept alternate URLs or add a data collector.
const D08_LOCAL='http://127.0.0.1:8765/market-trends.html';
// Browser links opened from ChatGPT may carry this exact attribution suffix.
// Keep the rest of the loopback allowlist strict; never forward its query.
const d08LocalOrigin=origin=>origin===D08_LOCAL||origin===D08_LOCAL+'?utm_source=chatgpt.com';
export function phase15PublishedReadOrigin(origin){
 return d08LocalOrigin(origin)?'https://whsmac.github.io/investlab-test-pages/market-trends.html':origin;
}
// An audit uses the published rows before private overlays or later edits to the display map.
const publishedRows=new WeakMap();
export const phaseOneEvidence=state=>publishedRows.get(state)||[];
export async function loadPhase15({origin,today=new Date(),fetcher,existingScalarArchive=null,loadTrends=loadPublishedMarketTrends,loadIndices=loadPublishedMarketIndices,loadFx=loadExistingFx,loadFomc=loadExistingFomcSamples}={}){
 const opts={origin:phase15PublishedReadOrigin(origin),today,...(fetcher?{fetcher}:{})};
 const readFomc=async()=>{try{return await loadFomc(opts);}catch(error){
  if(!d08LocalOrigin(origin)||loadFomc!==loadExistingFomcSamples)throw error;
  return loadD08PinnedFomcSamples({...opts,origin:D08_LOCAL});
 }};
 const [a,b,c,d]=await Promise.allSettled([loadTrends(opts),loadIndices({...opts,includeMetadata:true}),loadFx(opts),readFomc()]);
 const trends=a.status==='fulfilled'?a.value:null, indices=b.status==='fulfilled'?b.value:null;
 const fx=c.status==='fulfilled'?c.value:null;
 const errors={};if(!trends)errors['market-trends']=true;if(!indices)errors['market-indices']=true;if(!fx||(fx.primaryFailed&&fx.fallbackFailed))errors['portfolio-fx']=true;const fomc=d.status==='fulfilled'?d.value:null;if(!fomc)errors.fomc=true;
 const diagnostics={};
 for(const [route,result] of [['market-trends',a],['market-indices',b],['portfolio-fx',c],['fomc',d]]){
  if(errors[route])diagnostics[route]=route==='portfolio-fx'&&fx?.primaryFailed&&fx?.fallbackFailed?'fx-both':result.status==='rejected'?phase15PublicReadFailure(result.reason):'unknown';
 }
 const existing=adaptPhase1({trends,indices,fx,fomc,today,errors,diagnostics});
 const items=existingScalarArchive?applyScalarArchive(existing,{log:existingScalarArchive.log,knownAt:today.toISOString()}):existing;
 const state={trends,portfolioPrices:fx?.portfolioPrices??null,items,errors,diagnostics};
 const series=[];
 for(const id of ['sp500','nasdaq100','us10y','wti','usdkrw']){
  const item=existing.get(id);
  if(!item?.rows.length||errors[item.binding.route])continue;
  const rows=id==='usdkrw'&&fx?.yahooEvidence?.length?
   [...item.rows.filter(r=>r.source!=='Yahoo Finance KRW=X'),...fx.yahooEvidence]:item.rows;
  series.push(Object.freeze({id,rows:Object.freeze(rows.map(({date,value,source})=>Object.freeze({date,value,source})))}));
 }
 publishedRows.set(state,Object.freeze(series));
 return state;
}
export function viewItem(items,id,p){
 const item=items.get(id)||byId.get(id);
 return item?periodView(item,item.rows||[],p):null;
}

// Explicit breaks come only from the selected existing data route. Start of a selected window is not a gap.
export function observationSegments(points){
 const result=[];for(const p of points){if(!result.length||p.breakBefore===true)result.push([]);result.at(-1).push(p);}return result;
}


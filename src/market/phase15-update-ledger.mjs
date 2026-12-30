import {contractCoverage,contractCoverageLabel} from './phase15-contracts.mjs';
import {limitedSourceLabel} from './phase15-limited-source.mjs';
import {isYahooDisplay} from './phase15-yahoo-vix.mjs';
import {VIX_HOLD_REASON} from './phase15-vix-policy.mjs';
import {dailyReviewView,DAILY_ATTENTION_OUTCOMES} from './phase15-daily-review.mjs';
import {boardBriefCollectionView} from './phase15-board-briefing-status.mjs';
// Read-only status projection. A read can succeed without a proven collection success.
import {INDICATORS,SECTIONS} from './phase15-registry.mjs';
import {collectionPlan} from './phase15-recurring-policy.mjs';
import {recurringStatusView} from './phase15-recurring-status.mjs';
import {officialHold} from './phase15-collection-policy.mjs';
import {collectionState,safeCollectionReason} from './phase15-snapshots.mjs';
import {validDay} from './phase15-model.mjs';
import {SEC_DIA_ANNUAL_REPORT as DIA_ANNUAL} from './phase15-sec-dia-annual-data.mjs';

const utc=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(s)&&validDay(s.slice(0,10))&&Number(s.slice(11,13))<24&&Number(s.slice(14,16))<60&&Number(s.slice(17,19))<60&&Number.isFinite(Date.parse(s));
const label=s=>typeof s==='string'&&s.trim()?s:null;
const noEvent='수집 기록 미확인';
const statusNames={success:'수집 성공',failed:'수집 실패',delayed:'수집 지연'};
const restricted=id=>id==='vix'||id==='vxn';
const month=s=>typeof s==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(s)&&validDay(s+'-01');
function collectionFields(base,{events,routes,knownAt}){
 const route=routes.get(base.id);
 if(!route)return base;
 const rows=events.filter(r=>r?.itemId===base.id&&r.route===route&&utc(r.at)&&Date.parse(r.at)<=Date.parse(knownAt)&&Object.hasOwn(statusNames,r.status));
 // Conflicting records are not resolved by insertion order. Raw errors never enter visible fields.
 const grouped=new Map();
 for(const row of rows){const t=Date.parse(row.at),prior=grouped.get(t);if(prior&&(prior.status!==row.status||prior.reasonCode!==row.reasonCode))return {...base,collectionStatus:'수집 기록 충돌'};grouped.set(t,row);}
 const view=collectionState([...grouped.values()],base.id,knownAt);
 if(!view.latest)return base;
 return {...base,collectionStatus:statusNames[view.latest.status],lastSuccessAt:view.lastSuccessAt,lastEventAt:view.latest.at,reasonCode:safeCollectionReason(view.latest.status,view.latest.reasonCode)};
}
const collectionDefaults={collectionStatus:noEvent,lastSuccessAt:null,lastPreservationAt:null,lastEventAt:null,reasonCode:null};
const atOrBefore=(s,at)=>utc(s)&&Date.parse(s)<=Date.parse(at)?s:null;
function statusFor(def,item,options){
 const {knownAt}=options,hold=officialHold(def.id);
 const precision=item?.datePrecision==='month'?'month':'day',asOf=precision==='month'&&month(item?.lastAsOf)||precision==='day'&&validDay(item?.lastAsOf)?item.lastAsOf:null;
 const future=!!asOf&&asOf>knownAt.slice(0,precision==='month'?7:10);
 const base={id:def.id,label:def.label,category:'indicator',readStatus:item?.status||'미연결',detail:item?.detail||'자료 확인 대기',asOf,version:label(item?.version),collectedAt:atOrBefore(item?.collectedAt,knownAt),sourcePublishedOn:validDay(item?.sourcePublishedOn)&&item.sourcePublishedOn<=knownAt.slice(0,10)?item.sourcePublishedOn:null,collectionPlan:collectionPlan(def.id),sourceReportGeneratedOn:!!asOf&&['market-trends','market-indices'].includes(item?.binding?.route)&&validDay(item?.sourceReportGeneratedOn)&&item.sourceReportGeneratedOn>=asOf&&item.sourceReportGeneratedOn<=knownAt.slice(0,10)?item.sourceReportGeneratedOn:null,hold,...collectionDefaults};
 const limited=limitedSourceLabel(item);
 if(limited){
  // One-time fact/report storage is not evidence of a regular source collection.
  const preserved=atOrBefore(item.lastPreservationAt,knownAt);
  if(!future&&atOrBefore(item.collectedAt,knownAt)&&preserved)return {...base,collectionStatus:limited+' · 개별 전달/보도 사실 보관 · 정기 수집 보류',lastPreservationAt:preserved};
  return {...base,readStatus:'보류',detail:'조회 기준 내 개별 보관 확인 불가',asOf:null,version:null,collectedAt:null,sourcePublishedOn:null,sourceReportGeneratedOn:null};
 }
 if(future&&!restricted(def.id))return collectionFields({...base,readStatus:'보류',detail:'조회 기준 이후 관측일 · 판본 표시 보류',asOf:null,version:null,collectedAt:null,sourcePublishedOn:null,sourceReportGeneratedOn:null},options);
 if(def.id==='vix'&&isYahooDisplay(item)&&!future&&knownAt.slice(0,10)>='2026-12-29'&&(!item.collectedAt||base.collectedAt))
  return {...base,hold:null,collectionPlan:{state:'recurring',route:'yvix',cadence:'일간',reason:VIX_HOLD_REASON},
   collectionStatus:base.collectedAt?'Yahoo 종가 · 계정 관측 복원':'Yahoo 종가 · 보관 보고',lastSuccessAt:null};
 if(def.id==='vix'&&knownAt.slice(0,10)<'2026-12-29')return {...base,readStatus:'보류',detail:'과거 판본 · 온라인 개인 연구 승인 범위 확인',asOf:null,version:null,collectedAt:null,sourcePublishedOn:null,sourceReportGeneratedOn:null,collectionStatus:'이용조건 보류'};
 if(restricted(def.id))return {...base,readStatus:'보류',detail:def.id==='vix'?VIX_HOLD_REASON:'개인·비상업·오프라인 연구 한정',asOf:null,version:null,collectedAt:null,sourcePublishedOn:null,sourceReportGeneratedOn:null,collectionStatus:def.id==='vix'?'Yahoo 종가 확인 대기':'온라인 수집 제외'};
 if(hold)return base; // A blocked route cannot be promoted by stray events.
 // Actual committed per-series receipt/event metadata is distinct from private value access.
 const current=recurringStatusView(def.id,{knownAt,privateSuccessAt:item?.private?item.lastSuccessAt:null});
 if(current)return {...base,collectionStatus:current.collectionStatus,lastSuccessAt:current.lastSuccessAt,lastEventAt:current.lastEventAt,reasonCode:current.reasonCode,collectionCheckedOn:current.checkedOn,detail:base.detail+(current.detail?' · '+current.detail:'')};

 return collectionFields(base,options);
}
const sectionDefaults=Object.freeze({
 market_summary:['부분 구현','기존 종가 요약의 공통 관측일 확인 대기'],
 fed_briefing:['부분 구현','공식 Board 요약 보관 · 기존 FOMC 정책금리/SEP 재사용 · 본인 표시 연결 필요 · 전체 범위 대조 별도'],
 heatmap_spy:['보류','실제 구성 비중·가격·이용조건 대기'],
 heatmap_qqq:['보류','실제 구성 비중·가격·이용조건 대기'],
 heatmap_dia:['보류','실제 구성 비중·가격·이용조건 대기'],
 heatmap_soxx:['보류','실제 구성 비중·가격·이용조건 대기'],
 watchlist:['부분 구현','본인 인증 후 기존 통합원장 서버 목록 읽기 전용 · 현재 연결 필요'],
 contracts_table:['부분 구현','분기 표 구조, 실제 계약가격 원표 대기'],
 contracts_band:['부분 구현','밴드 그래프 구조, 실제 계약가격 원표 대기'],
 inventory:['보류','재고 원문·추정·판본 대기'],
 glossary:['보류','14개 용어 원문·판본 대기'],
 update_status:['부분 구현','항목별 읽기·수집·일일 점검 기록 집계 · 실행 감사 및 실수용 별도']
});
// Use the same already-approved edition/heatmap view rendered in the cards; no second reader.
// Status metadata is never a claim of acceptance, real collection success or personal list persistence.
function sectionMetadata(id,view,knownAt){
 if(!view)return null;
 if(id==='glossary'&&view.status==='독립 참고 풀이')return {readStatus:'부분 구현',detail:'독립 용어 풀이 14개 · 원문 판본 및 실제 화면 확인 별도 · 정기 수집 기록 아님'};
 if(id==='watchlist'){
  if(view.status==='checking')return {readStatus:'본인 확인 중',detail:'현재 본인 원장 조회 중 · 가격 갱신 별도'};
  if(view.status!=='ready')return null;
  // The server document update is a save timestamp, not a price observation or collection time.
  const t=typeof view.updatedAt==='string'&&validDay(view.updatedAt.slice(0,10))&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(view.updatedAt)?Date.parse(view.updatedAt):NaN;
  const savedAt=Number.isFinite(t)&&t<=Date.parse(knownAt)?new Date(t).toISOString():null;
  const ready=Array.isArray(view.items)&&Number.isSafeInteger(view.count)&&view.count===view.items.length&&view.count>=0;
  const sources=new Set(['https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json','https://whsmac.github.io/investlab-test-pages/data/portfolio-public-history.json']);
  const priced=ready?view.items.filter(x=>sources.has(x?.source?.url)&&validDay(x.latest?.date)&&x.latest.date<=knownAt.slice(0,10)&&Number.isFinite(x.latest.value)&&x.latest.value>0):[];
  const comparable=priced.filter(x=>Number.isFinite(x.change?.value)&&validDay(x.baseline)&&x.baseline<x.latest.date);
  const coverage=ready?' · 기존 종가 확인 '+priced.length+'/'+view.count+' · 선택 기간 비교 '+comparable.length+'/'+view.count:'';
  const supplemental=ready?view.items.filter(x=>!x.latest&&['Yahoo Finance','Finnhub'].includes(x.quote?.source)&&['current_quote','market_close'].includes(x.quote.kind)&&Number.isFinite(x.quote.value)&&x.quote.value>0&&Number.isFinite(x.quote.quoteTime)&&x.quote.quoteTime<=Date.parse(knownAt)+10000&&validDay(x.quote.date)).length:0;
  const missing=ready?view.count-priced.length-supplemental:null;
  // No price is not equivalent to a missing saved ticker. Preserve the saved count.
  const priceGap=missing>0?' · 가격 미확인 '+missing+'개'+(view.quotePending?' (확인 중)':''):'';
  return {readStatus:'부분 구현',detail:(savedAt?'본인 기존 원장 조회 · 저장시각과 종목 가격 기준일 별도':'본인 기존 원장 조회 · 저장시각 미확인')+coverage+(supplemental?' · 공통 시세 별도 보완 '+supplemental+'개 (기간 이력 아님)':'')+priceGap,savedAt};
 }
 let row,status,detail;
 if(id==='fed_briefing'&&['ready','partial'].includes(view.status)){
  const summaries=(Array.isArray(view.items)?view.items:[]).filter(b=>atOrBefore(b?.publishedAt,knownAt)&&atOrBefore(b?.collectedAt,knownAt)&&Date.parse(b.publishedAt)<=Date.parse(b.collectedAt)&&/^[a-f0-9]{64}$/.test(b.version));
  const sep=view.sep,validSep=sep&&atOrBefore(sep.publishedAt,knownAt)&&sep.releaseDate===sep.publishedAt.slice(0,10)&&/^[a-f0-9]{64}$/.test(sep.version);
  const editions=[...summaries.map(b=>({asOf:b.publishedAt.slice(0,10),publishedAt:b.publishedAt,version:b.version,collectedAt:b.collectedAt})),...(validSep?[{asOf:sep.releaseDate,publishedAt:sep.publishedAt,version:sep.version,collectedAt:null}]:[])].sort((a,b)=>Date.parse(b.publishedAt)-Date.parse(a.publishedAt));
  if(!editions.length)return null;
  const latest=editions[0],partial=view.status==='partial'||summaries.length!==view.items?.length||!!sep!==!!validSep;
  return {readStatus:partial?'부분 자료':'부분 구현',detail:'본인 공식 Board 요약 '+summaries.length+'건'+(validSep?' · 기존 SEP 보관판 확인':' · SEP 미복원')+(partial?' · 일부 보관판 미복원/검증 실패':'')+' · 선택 자료, 전체 트래커 원문 대조 별도',asOf:latest.asOf,version:latest.version,collectedAt:latest.collectedAt,sourcePublishedOn:latest.asOf};
 }
 else if(['market_summary','fed_briefing','inventory','glossary'].includes(id)&&view.status==='보존 원문 조회'&&view.edition?.sectionId===id){
  row=view.edition;status='보존 원문 조회';detail='보존 원문/판본 조회 · 최신성 및 트래커 대조 별도';
 }else if(['contracts_table','contracts_band'].includes(id)){
  let coverage;try{coverage=contractCoverageLabel(contractCoverage(view.table));}catch{return null;}
  if(view.status==='보류'&&!view.edition)return {readStatus:'부분 구현',detail:'원표 미확보 · '+coverage+' · 트래커 대조 별도'};
  if(view.status!=='보존 원본 조회'||!view.edition)return null;
  row=view.edition;status='부분 구현';detail='동일 보존 원표 판본 · '+coverage+' · 트래커 대조 별도';
 }else if(id.startsWith('heatmap_')&&view.status==='SEC 공시 구성 조회'&&view.tiles?.length){
  const verifiedUntimed=id==='heatmap_dia'&&view.acceptedAt===null&&view.indexUrl===null&&view.version===DIA_ANNUAL.accession&&view.sourceUrl===DIA_ANNUAL.sourceUrl&&view.date===DIA_ANNUAL.date&&view.checkedOn==='2026-12-28'&&view.tiles.length===30&&view.pointInTimeEligible===false;
  if(!validDay(view.date)||!validDay(view.checkedOn)||view.checkedOn>knownAt.slice(0,10)||view.date>view.checkedOn||(!verifiedUntimed&&(!atOrBefore(view.acceptedAt,knownAt)||view.date>view.acceptedAt.slice(0,10)))||!label(view.version))return null;
  return {readStatus:'부분 자료',detail:'SEC 공시 기준 실제 비중 '+view.tiles.length+'종목 · 공시 접수 '+(view.acceptedAt||'정확 시각 미확인')+' · 확인일 '+view.checkedOn+' · '+(view.priceCount?'기존 참고 가격 '+view.priceCount+'/'+view.tiles.length+' · 비교일 '+view.baseline+' → '+view.priceDate+' · 현재 구성/전체 상승비율 미확인':'현재 구성/가격/장기 상승비율 미확인'),asOf:view.date,version:view.version,collectedAt:null};
 }else if(id.startsWith('heatmap_')&&['조회 가능','부분 자료'].includes(view.status)&&view.tiles?.length){
  row={asOf:view.date,collectedAt:view.collectionAt,version:view.version};status='부분 구현';
  detail='보존 구성판본 · 가격 관측일 '+(validDay(view.priceDate)&&view.priceDate<=knownAt.slice(0,10)?view.priceDate:'미확인')+' · 기간 비교 가격 및 과거 구성 커버리지 별도'+(view.compositionScope==='top'?' · 상위 구성 일부 표시':'');
 }else return null;
 if(!validDay(row.asOf)||!atOrBefore(row.collectedAt,knownAt)||row.asOf>row.collectedAt.slice(0,10)||!label(row.version))return null;
 return {readStatus:view.historical?'과거 보존판 조회':status,detail:view.historical?'선택 과거판 · 최신 원천 상태 아님 · '+detail:detail,asOf:row.asOf,version:row.version,collectedAt:row.collectedAt};
}
export function projectUpdateLedger(items,{briefing=null,sectionViews=new Map(),events=[],routes=new Map(),knownAt=new Date().toISOString(),boardEvents=undefined,dailyLog=undefined}={}){
 if(!utc(knownAt)||!(routes instanceof Map)||!(sectionViews instanceof Map)||!Array.isArray(events))throw Error('상태 조회 기준 오류');
 let daily=null;try{daily=dailyReviewView({knownAt,log:dailyLog});}catch{/* A damaged daily log cannot invalidate the independent market read. */}
 const options={events,routes,knownAt},rows=INDICATORS.map(def=>({...statusFor(def,items.get(def.id),options),dailyReview:def.id==='gold'?null:daily?.items.get(def.id)||null}));
 for(const def of SECTIONS){
  const [readStatus,detail]=sectionDefaults[def.id];
  const summary=def.id==='market_summary'&&validDay(briefing?.current)&&briefing.current<=knownAt.slice(0,10);
  const base={id:def.id,label:def.label,category:'section',readStatus,detail:summary?'기존 공통 종가 요약 · 뉴스 원문 아님':detail,asOf:summary?briefing.current:null,version:null,collectedAt:null,sourcePublishedOn:null,sourceReportGeneratedOn:null,savedAt:null,hold:null,...collectionDefaults,...sectionMetadata(def.id,sectionViews.get(def.id),knownAt)};
  if(def.id==='fed_briefing'){const view=boardBriefCollectionView({knownAt,events:boardEvents});if(view){rows.push({...base,collectionStatus:view.collectionStatus,lastSuccessAt:view.lastSuccessAt,lastEventAt:view.lastEventAt,reasonCode:view.reasonCode,collectionCheckedOn:view.checkedOn,detail:base.detail+' · '+view.detail});continue;}}
  rows.push(def.id==='update_status'?{...base,collectionStatus:'상태 집계 자체'}:collectionFields(base,options));
 }
 return rows;
}

// Local status navigation only; never mutate source rows or erase the unfiltered count.
export const UPDATE_FILTERS=Object.freeze([
 {id:'all',label:'전체'},{id:'hold',label:'추가 수집 보류'},{id:'attention',label:'자료 확인 필요'},
 {id:'readable',label:'기준일 확인·조회 가능'},{id:'collection-issue',label:'수집 실패·지연·충돌'},
 {id:'daily-attention',label:'일일 점검 보류·실패·미점검'}
].map(Object.freeze));
const verifiedRead=r=>!!r.asOf&&['정상','보존 원문 조회','보존 자료 조회'].includes(r.readStatus);
export function filterUpdateLedger(rows,{filter='all',query=''}={}){
 if(!Array.isArray(rows)||!UPDATE_FILTERS.some(f=>f.id===filter))throw Error('상태 필터 오류');
 const term=typeof query==='string'?query.trim().toLowerCase():'';
 const matched=rows.filter(r=>{
  const selected=filter==='daily-attention'&&r.category==='indicator'&&r.id!=='gold'&&(!r.dailyReview||DAILY_ATTENTION_OUTCOMES.includes(r.dailyReview.outcome))||filter==='all'||filter==='hold'&&!!r.hold||filter==='attention'&&!verifiedRead(r)||filter==='readable'&&verifiedRead(r)||filter==='collection-issue'&&['수집 실패','수집 지연','수집 기록 충돌','정의 확인 보류','수집 성공 근거 미확인','일부 수집 확인','공표 확인 대기'].includes(r.collectionStatus);
  return selected&&(!term||r.label.toLowerCase().includes(term)||r.id.toLowerCase().includes(term));
 });
 return {total:rows.length,matched};
}

// The same canonical ledger row drives cards and the full list. Do not promote an
// earlier storage receipt, a calendar date, or a daily check into today's success.
export function collectionSummary(row,{list=false}={}){
 const last=row.lastSuccessAt||'미확인',stored=row.collectedAt||'미확인';
 if(row.lastPreservationAt)return row.collectionStatus+' · 정기 수집 성공 '+last+' · 마지막 사실/보도 보관 '+row.lastPreservationAt+' · 선택판 보관시각 '+stored;
 return row.collectionStatus+' · '+(list?'마지막 성공 ':'이전 성공 ')+last+' · '+(list?'수집시각 ':'보관 수집시각 ')+stored;
}
export function itemUpdateSummary(row,{dailyStale=false,dailyInvalid=false}={}){
 if(!row)return null;
 const daily=row.dailyReview;
 const check=row.category==='indicator'&&row.id!=='gold'
  ?daily?'일일 점검 '+daily.checkedOn+' · '+daily.label+(dailyStale?' · 이전 일자':'')
    :dailyInvalid?'일일 점검 판본 검증 실패':'일일 점검 실행 근거 미확인'
  :row.collectionCheckedOn?'원천 점검 '+row.collectionCheckedOn:'별도 일일 점검 근거 미확인';
 return {
  read:row.readStatus+' · 관측/자료 기준일 '+(row.asOf||'미확인')+' · 원천 발표일 '+(row.sourcePublishedOn||'미확인'),
  collection:collectionSummary(row)+(row.savedAt?' · 본인 원장 저장시각 '+row.savedAt:''),
  check
 };
}


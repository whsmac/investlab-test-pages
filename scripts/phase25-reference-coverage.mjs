import {caseSupplements} from './phase25-case-supplements.mjs';
import {caseReports,caseTiming,earlierCase,reviewColumns} from './phase25-case-reports.mjs';
import {comparisonStatus} from '../src/phase25/comparison-evidence.mjs';
import {scalarSources,nyFedReceipt} from '../src/phase25/scalar-reference.mjs';
import {dashboardEditions} from '../src/phase25/dashboard-valuation.mjs';
import {fundFlowAt} from '../src/phase25/fund-flow-reference.mjs';
// Read-only date alignment, not a second forecasting or ingestion path.
// A match is not proof that the report was available on that trading day.
import {publicIndexReference,DGS2_ROWS} from '../src/market/phase15-index-public-history.mjs';
import {FARSIDE_B174,farsideB174Disposition} from '../src/market/phase15-btc-farside-audit.mjs';
import {CNN_BENZINGA_HISTORY} from '../src/market/phase15-use-followup.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

import {referenceAvailability,routeDisplay} from '../src/phase25/input-routes.mjs';
import {reportingCalendar,referenceRelease} from '../src/phase25/receipt-calendar.mjs';
import {releaseSessions} from '../src/phase25/release-calendar.mjs';

// Match the observation period as well as the series. A publication on
// a given day can describe a different observation (notably SOFR).
export function releaseLookup(rows){
 const sessions=releaseSessions(rows,rows.length,reportingCalendar);
 return (id,period,reference)=>{
  if(!period)return null;
  for(const day of sessions){
   const event=day.events.find(e=>e.period===period&&e.ids.includes(id));
   if(event)return {published:event.date,source:event.source,url:event.url,afterClose:event.afterClose,
    timing:event.afterClose?'장 마감 후 · 다음 거래일':'발표일',session:day.date};
  }
  return reference?.date===period?referenceRelease(id,reference):null;
 };
}

// Compare fixed pairs one and two sessions before each cutoff. Never
// search backwards over a missing close or assume a time for a dated story.
function reportCoverage(records,previous,cases,asOf){
 const indexed=new Map(records.map(r=>[r.date,r]));
 const pair=(end,start)=>{
  const b=indexed.get(previous.get(end)),a=indexed.get(previous.get(b?.date));
  if(!end||!a||!b||a.date<start||a.date>=b.date||b.date>=end||b.breakBefore)return;
  if(a.published>end||b.published>end)return;
  return [a,b];
 };
 const matches=[];
 for(const {start,end} of cases){
  const recent=pair(end,start);
  // Require both reports by the prior session date. This is a separate
  // diagnostic, never a substitute for the more recent pair.
  const earlier=pair(previous.get(end),start);
  if(recent||earlier)matches.push({start,end,recent,earlier});
 }
 return {published:matches.filter(m=>m.recent).length,
  beforeDay:matches.filter(m=>m.recent?.every(r=>r.published<m.end)).length,
  lagged:matches.filter(m=>m.earlier).length,matches,current:pair(asOf,'')??[]};
}

// B174 is a retrospective audit of a specific edition, not a daily flow
// series. A date outside the flagged ranges does not verify a total.
function fundWindowReview(previous,cases,asOf){
 const audit=FARSIDE_B174;
 if(!validDay(asOf)||asOf<audit.checkedOn)return null;
 const review=(start,end)=>{
  const prior=previous.get(end);
  if(!validDay(prior)||prior>=end||prior<start)return '직전 거래일 미확인';
  const days=[prior,end];
  if(days.includes(audit.latestAllBlankNotInCoinBoss))return 'Farside 공란 · CoinBoss 미수록';
  if(prior<audit.first||end>audit.last)return '공통 대조 기간 밖';
  const flags=days.map(farsideB174Disposition);
  if(flags.includes('source-unconfirmed'))return '원표 공란';
  if(flags.includes('different-provider-total'))return '합계 불일치 구간';
  return '기록상 경고 없음 · 개별 값 미검증';
 };
 const windows=cases.filter(c=>validDay(c.start)&&validDay(c.end)&&c.start<c.end&&c.end<=asOf)
  .map(({start,end})=>({end,prior:previous.get(end),status:review(start,end)}));
 const counts=new Map();
 for(const {status} of windows)counts.set(status,(counts.get(status)??0)+1);
 return {source:'Farside / CoinBoss · B174',url:audit.sourceUrl,kind:'보고 · 사후 대조 기록',asOf:audit.checkedOn,
  cases:windows.length,windows,current:review('',asOf),
  limitation:audit.checkedOn+' 대조 · '+audit.first+' ~ '+audit.last+' · 모델 입력 제외 · '+
   [...counts].map(([status,n])=>status+' '+n+'건').join(' / ')};
}

function weeklyFundCoverage(cases,asOf){
 const current=fundFlowAt(asOf);
 const windows=cases.flatMap(({start,end})=>{
  if(!validDay(start)||!validDay(end)||start>=end||end>asOf)return [];
  const pair=fundFlowAt(end);
  if(!pair||pair.prior.date<start)return [];
  return [{end,prior:pair.prior,latest:pair.latest,change:pair.change,conflicts:pair.conflicts}];
 });
 if(!current&&!windows.length)return null;
 const source=current??fundFlowAt(windows.at(-1).end);
 const disputed=windows.filter(w=>w.conflicts.length).length;
 return {source:source.source,url:source.latest.url,kind:source.kind,asOf,observations:current?.observations,
  cases:cases.length,windows,weeklyPair:current,limitation:'사례 종료일 전 보도 · 연속 두 주 '+windows.length+'건 중 후속 보도 불일치 '+
   disputed+'건 · 증감 비교 '+(windows.length-disputed)+'건 · 기관 실거래 및 모델 입력 제외'};
}

function valuationCoverage(id,cases,asOf){
 const editions=dashboardEditions(asOf);
 if(!editions.length)return null;
 const key=id==='sox_forward_pe'?'sox':'ndx';
 const known=editions.filter(e=>e.known);
 const windows=[];
 for(const {start,end} of cases){
  if(!validDay(start)||!validDay(end)||start>=end||end>asOf)continue;
  const edition=known.findLast(e=>e.date>=start&&e.published<end);
  if(edition)windows.push({end,date:edition.date,published:edition.published,url:edition.url,...edition[key]});
 }
 const repeated=windows.filter(w=>w.repeated).length;
 return {source:'Nasdaq Global Markets Dashboard · '+key.toUpperCase(),url:known.at(-1)?.url,
  kind:'보고서의 12개월 선행 P/E 추정',asOf,observations:known.length,cases:cases.length,windows,
  limitation:'공통 평가일 '+editions.length+'건 · 발표일 미확인·기사만 확인·기준일 당일 이후 제외 · 사례 구간 내 평가 및 종료일 전 발표 '+
   windows.length+'건 (직전 표와 같은 배수·평균 '+repeated+'건 포함) · 일별 변동·모델 입력 제외'};
}

export function referenceCoverage(id,previous,cases,asOf){
 if(id==='nasdaq100_forward_pe'||id==='sox_forward_pe')return valuationCoverage(id,cases,asOf);
 if(id==='institutional_buying')return weeklyFundCoverage(cases,asOf);
 if(id==='btc_etf')return fundWindowReview(previous,cases,asOf);
 const cnn=id==='cnn_fear_greed';
 // Daily 1.5 display editions only. Never carry a weekly balance forward.
 const scalar=['on_rrp','srf','sofr','fear_greed'].includes(id)?scalarSources.get(id):null;
 if(!scalar&&!cnn&&!['us2y','btc','nasdaq100_futures','dow','nasdaq','sox'].includes(id))return null;
 const ref=scalar??(cnn?CNN_BENZINGA_HISTORY:publicIndexReference(id,'3y'));
 const rates=id==='us2y';
 // Use FRED alone. Do not splice in the later Treasury observation.
 const records=rates?DGS2_ROWS:scalar?.rows??ref.points;
 const indexed=new Map(),dates=new Set();
 for(const p of records){
  if(!validDay(p.date)||!Number.isFinite(p.value)||dates.has(p.date))throw Error(id+' 공개 참고 이력 오류');
  if(scalar&&(p.estimated!==false||p.sourceUrl!==scalar.url||p.source!==scalar.source||!p.kind.startsWith('보고')))
   throw Error(id+' 참고 판본 확인 필요');
  if(cnn&&(!validDay(p.published)||p.published<p.date||!p.url))throw Error(id+' 보도일·출처 오류');
  if(p.date<=asOf){dates.add(p.date);indexed.set(p.date,p)}
 }
 const pair=(from,to)=>from<to&&to<=asOf&&dates.has(from)&&dates.has(to);
 const eligible=cases.filter(c=>validDay(c.end)&&validDay(c.start)&&c.start<c.end&&c.end<=asOf);
 // Retain exact date matches as a calendar diagnostic. A break can still
 // prevent comparing the two values even when both dates are present.
 const sorted=[...dates].sort(),first=sorted[0],last=sorted.at(-1);
 const breaks=new Set(records.filter(p=>p.breakBefore).map(p=>p.date));
 const gaps={session:0,outside:0,missing:0},missingDates=new Set();
 let count=0,disconnected=0;
 const daily=eligible.map(({start,end})=>{
  const from=previous.get(end),a=indexed.get(from),b=indexed.get(end);
  const hold=reason=>({end,from,to:end,reason});
  if(!validDay(from)||from<start||from>=end){
   gaps.session++;
   return hold('직전 거래일 미확인 또는 구간 밖');
  }
  if(!first||from<first||end>last){
   gaps.outside++;
   return hold('보관 기간 밖');
  }
  if(!a||!b){
   gaps.missing++;
   const absent=[from,end].filter(day=>!dates.has(day));
   for(const day of absent)missingDates.add(day);
   return hold(absent.join(', ')+' 관측 누락');
  }
  count++;
  if(breaks.has(end)){
   disconnected++;
   return hold('시계열 단절');
  }
  const url=p=>rates?'https://fred.stlouisfed.org/data/DGS2':cnn?p.url:p.sourceUrl;
  return {end,from,to:end,fromValue:a.value,toValue:b.value,fromUrl:url(a),toUrl:url(b),
   fromEdition:a.published,toEdition:b.published,unit:cnn?'점':ref.unit};
 });
 if(cnn||id==='sofr')daily.forEach((w,i)=>{
  w.earlier=earlierCase(id,eligible[i],previous,indexed);
  if(w.earlier.from)w.unit=cnn?'점':ref.unit;
 });
 // Preserve isolated close reports on verified trading dates, without
 // promoting them to a matching pair or inferring their release dates.
 if(['dow','nasdaq','sox','nasdaq100_futures'].includes(id))daily.forEach((w,i)=>{
  if(!w.reason)return;
  const {start,end}=eligible[i];
  w.samples=records.filter(r=>start<=r.date&&r.date<end&&previous.has(r.date)&&r.sourceUrl?.startsWith('https://'))
   .map(r=>({date:r.date,value:r.value,url:r.sourceUrl}));
  if(w.samples.length)w.unit=ref.unit;
 });
 const alignment=[first?first+' ~ '+last:'기준일까지 관측 없음',
  '사례 '+eligible.length+'건 중 직전 거래일 미확인·구간 밖 '+gaps.session+'건',
  '관측 기간 밖 '+gaps.outside+'건','기간 내 관측 누락 '+gaps.missing+'건',
  missingDates.size>0&&'보관본에 없는 날짜 '+[...missingDates].sort().join(', '),
  '날짜 일치 '+count+'건 (그중 시계열 단절 '+disconnected+'건)',
  breaks.has(asOf)&&pair(previous.get(asOf),asOf)&&'현재 두 날짜 사이 시계열 단절'].filter(Boolean).join(' · ');
 // A calendar match alone does not establish availability by the close.
 // Retain both public citations even when a change must be withheld.
 const prior=previous.get(asOf);
 const currentPair=pair(prior,asOf);
 const sessionRows=currentPair?[prior,asOf].map(date=>{
  const p=records.find(row=>row.date===date);
  return {date,value:p.value,unit:cnn?'점':ref.unit,published:cnn?p.published:undefined,
   url:rates?'https://fred.stlouisfed.org/data/DGS2':cnn?p.url:p.sourceUrl};
 }):[];
 const scope=scalar&&[scalar.basis,id==='srf'&&'정규 SRF 사용액으로 해석 금지',
  id==='sofr'&&'금리 적용일과 발표일 구분 · 당일 관측분은 다음 영업일 공표 · 사후 참고 전용','종가 시점 공개 미확인 · 모델 제외'].filter(Boolean).join(' · ');
 const pairBasis=!currentPair?'두 거래일 관측 미충족':
  breaks.has(asOf)?'시계열 단절 · 비교 제외':
  scalar?[scope,...sessionRows.map(p=>nyFedReceipt(id,p.date,asOf)?.note)].filter(Boolean).join(' · '):
  cnn?sessionRows.some(p=>p.published>asOf)?'기준일 이후 보도 포함 · 사후 참고 전용':'2차 보도 · 마감 전 이용 미확인':
  rates?'FRED DGS2 보고 · 최초 발표판 미확인':
  id==='btc'?'일말 종가 보고 · 장중가와 별도':
  id==='nasdaq100_futures'?'정규장 마감 보고 · 정산가 미확인':'종가 보고 · 원문별 대조';
 const reports=cnn?reportCoverage(records.filter(p=>p.date<=asOf),previous,eligible,asOf):null;
 return {source:rates?'Federal Reserve H.15 · FRED DGS2':ref.source,
  url:rates?'https://fred.stlouisfed.org/data/DGS2':cnn?reports.current.at(-1)?.url:records.findLast(p=>p.date<=asOf)?.sourceUrl,
  kind:scalar?records[0].kind+' · 날짜 대조 전용':cnn?ref.kind+' · 날짜 대조 전용':'보고 · 날짜 대조 전용',reports,asOf,observations:dates.size,
  daily,currentPair,sessionRows,pairBasis,matchedPairs:count,cases:eligible.length,gaps,disconnected,alignment,
  limitation:scalar?scope:cnn?'공식 종가 미확인 · 출처별 불일치 · 당일 보도 시각 미확인 시 장중 이용 가정 금지 · 모델 제외':rates?'2026-12-30 공개판 · 과거 최초 발표판 미확인':
   id==='nasdaq100_futures'?'월물·정산 기준 미확인':id==='btc'?'일말 종가와 장중 보도 분리':'공개 종가 표본 · 연속 이력 미확인'};
}

export {previousSessions} from '../src/phase25/index-sessions.mjs';

// No account filenames, private values or internal receipt identifiers.
function sessionValue(value,unit){
 return typeof value==='number'?value+' '+unit:value.lower+'~'+value.upper+'%';
}

export function coverageCsv(results){
 const rows=[['지수','전망 기준일','지표 ID','지표','모델 활용','공개 입력 경로','전달 행 수','모델 입력 제외 사유',
  '표시값','관측·발표일','보고·추정','출처','출처 링크','변화량 또는 비교 보류 사유',
  '별도 이력 출처','별도 이력 링크','이력 구분','기준일까지 관측 수','현재 두 거래일 날짜 일치','두 거래일 날짜가 일치한 과거 사례 수','유사 사례 수','날짜 대조 한계',
  '발표일','발표 시점 구분','대응 거래일(참고용)','발표 일정 출처','발표 일정 링크',
  '직전 두 거래일 모두 사례 종료일까지 보도된 사례 수','그중 종료일 전까지 보도된 사례 수',
  '종료 3·2거래일 전 마감값이 모두 전 거래일까지 보도된 사례 수',
  '전망 기준일 직전 두 거래일 보도 내역(참고용)','직전 두 거래일 보도 링크','참고값 시점 주의','참고값 출처 충돌 여부','1.5 별도 점검 관측·수집 기록','점검 원문 링크',
  '화면 표시값','비교 근거','비교 추가 출처','별도 이력 대조 기준(모델 제외)',
  '직전 거래일 관측','직전 보도일','직전 원문','기준 거래일 관측','기준일 값의 보도일','기준일 원문','직접 입력 직전 관측일','직접 입력 직전 보고값','직접 입력 게시 파일','게시 종목 코드',
  '변화량 대조 방식','비교 시작','비교 종료','이전 값','이후 값','값 단위','이전 근거 링크','검산·공표 변동폭','변동 단위',
  '별도 참고 비교(기본 비교 보류·모델 제외)','별도 시작','별도 종료','별도 이전 값','별도 이후 값','별도 값 단위','별도 차이','별도 차이 단위','별도 이전 근거','별도 이후 근거',
  '별도 근거 보고·추정','별도 근거 시점 주의','이전 또는 A 발표·보도일','이후 또는 B 발표·보도일',
  '병렬 대조 기준(차이 산출 제외)','A 항목·기준일·값','A 원문','B 항목·기준일·값','B 원문',
  '전망일까지 별도 관측(모델 제외)','관측값(점)','직전 관측일','직전값(점)','별도 변화량(점)','시점과 대조 근거','별도 출처','별도 원문','직전 원문','같은 날 상충 보고값(점)','상충 출처','상충 원문','별도 사례 대조(모델 제외)','대조 원문','상한 원문','지수 직전일→종료일 / 지표 대조일 및 값','사례 종료일별 미대조 사유','사례별 관측월·판본·원문(사후 대조)']];
 for(const [symbol,{asOf,definitions}] of Object.entries(results)){
  if(definitions.length!==47||new Set(definitions.map(d=>d.id)).size!==47)throw Error(symbol+' 지표 목록 확인 필요');
  for(const d of definitions){
   const {observation:o,reference:r,connection:c,comparison:p,changeAudit:a}=d;
   const h=c?.separateHistory,e=c?.release,s=a?.supplement,context=a?.context;
   const pair=s??context,cutoff=r?.cutoff;
   const status=pair&&comparisonStatus(d.id,[pair.a,pair.b],asOf);
   // Parallel observations can share a date or represent different measures.
   // Never populate the previous/current or change columns with them.
   const side=point=>point?[point.label,point.date,point.value+' '+point.unit].join(' · '):'';
   if(d.used!==!!o||!!p.change===!!p.hold||!c||d.used&&(!c.route||!c.rows||c.exclusion))
    throw Error(symbol+' '+d.id+' 활용 상태 확인 필요');
   rows.push([symbol,asOf,d.id,d.label,d.role,c.route,c.rows,d.reason,
    o?o.values.join(' / ')+' '+o.unit:r?.display,o?.date??r?.date,o?.classification??r?.kind,
    o?.source??r?.source,o?.url??r?.url,p.change??p.hold,h?.source,h?.url,h?.kind,h?.observations,
    h?.currentPair==null?'':h.currentPair?'예':'아니오',h?.matchedPairs,h?.cases,[h?.current&&'현재 '+h.current,h?.limitation,h?.alignment,h?.weeklyPair?.detail,h?.weeklyPair?.prior.url].filter(Boolean).join(' · '),
    e?.published,e?.timing,e?.session,e?.source,e?.url,
    h?.reports?.published,h?.reports?.beforeDay,h?.reports?.lagged,
    h?.reports?.current.map(r=>r.date+' 마감 '+r.value+'점 ('+r.published+' 보도)').join(' / '),
    h?.reports?.current.map(r=>r.url).join(' / '),
    o?'':referenceAvailability(d.id,r,asOf).label,!o&&r?.conflict?'출처 충돌':'',
    c.reviewLinks?.map(link=>link.label+' · '+link.timing).join(' / '),
    c.reviewLinks?.map(link=>link.url).join(' / '),
    routeDisplay(o&&{id:d.id,fields:o.values,unit:o.unit},r),
    o?o.description:r?.note,
    o?'':[...new Set([r?.comparisonUrl,...(r?.comparisons??[]).map(p=>p.url)].filter(Boolean))].join(' '),
    h?.pairBasis,...[0,1].flatMap(i=>{
     const point=h?.sessionRows?.[i];
     return point?[point.date+' '+point.value+' '+point.unit,point.published,point.url]:['','',''];
    }),o?.previousDate,o?.publishedPair?.previousValue,o?.publishedPair?.file,o?.publishedPair?.ticker,
    a?.basis,a?.old,a?.period,a?.before,a?.after,a?.valueUnit,a?.priorUrl,a?.amount,a?.unit,
    s?.basis,s?.a.date,s?.b.date,s?.a.value,s?.b.value,s?.a.unit??(s?.unit==='%p'?'%':s?.unit),
    s?.amount,s?.unit,s?.a.url,s?.b.url,
    status?.kind,status?.timing,pair?.a.published,pair?.b.published,
    context?.basis,side(context?.a),context?.a.url,side(context?.b),context?.b.url,
    cutoff?.date,cutoff?.value,cutoff?.prior?.date,cutoff?.prior?.value,cutoff?.delta,cutoff?.detail,
    cutoff?.source,cutoff?.url,cutoff?.prior?.url,cutoff?.alternate?.value,cutoff?.alternate?.source,cutoff?.alternate?.url,
    c.sessionEvidence?.detail,c.sessionEvidence?.url,c.sessionEvidence?.upperUrl,
    c.sessionEvidence?.windows.map(w=>w.prior+'→'+w.end+' / '+w.from+' '+sessionValue(w.fromValue,c.sessionEvidence.unit)+'→'+w.to+' '+sessionValue(w.toValue,c.sessionEvidence.unit)).join(' · '),
    c.sessionEvidence?.missing.map(w=>w.end+' '+w.reason).join(' · '),
    c.sessionEvidence?.windows.filter(w=>w.fromUrl).map(w=>
     w.end+' / '+w.from+' '+w.fromEdition+' '+w.fromUrl+' → '+w.to+' '+w.toEdition+' '+w.toUrl).join(' · ')]);
  }
 }
 return encodeCsv(rows);
}

// Keep unlike measurements out of the change columns, even if both are numeric.
export function heldCsv(results){
 const rows=[['지수','전망 기준일','지표 ID','지표','기본 비교 보류 사유','기본 자료 기준','기본 자료 구분','기본 출처','기본 링크',
  '별도 근거 구분','출처 및 비교 기준(모델 제외)','A 항목','A 기준일','A 값','A 보도·발표일','A 원문',
  'B 항목','B 기준일','B 값','B 보도·발표일','B 원문','값 단위','별도 변화량','변화량 단위','시점 주의']];
 for(const [symbol,{asOf,definitions}] of Object.entries(results)){
  for(const {id,label,comparison,changeAudit,reference:r} of definitions){
   if(!comparison.hold)continue;
   const {supplement,context}=changeAudit;
   const pair=supplement??context;
   const point=(p,name)=>[p?.label??(supplement?name:''),p?.date,p?.value,p?.published,p?.url];
   rows.push([symbol,asOf,id,label,comparison.hold,r?.date,r?.kind,r?.source,r?.url,
    supplement?'별도 변화량':context?'병렬 대조 · 차이 산출 제외':'별도 자료 미확인',pair?.basis,
    ...point(pair?.a,'이전'),...point(pair?.b,'이후'),
    pair?.a.unit??(supplement?.unit==='%p'?'%':supplement?.unit),supplement?.amount,supplement?.unit,
    [context?.afterCutoff&&'전망 기준일 이후 보도 포함 · 사후 대조 전용',referenceAvailability(id,r,asOf).label].filter(Boolean).join(' · ')]);
  }
 }
 return encodeCsv(rows);
}

export function encodeCsv(rows){
 const quote=v=>{
  if(typeof v==='number'&&Number.isFinite(v))return '"'+v+'"';
  const text=String(v??'').replaceAll('"','""');
  return '"'+(/^\s*[=+@-]/.test(text)?"'":'')+text+'"';
 };
 return '\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
}

// One row per case, including missing pairs. A month key is not a release day.
export function referenceCasesCsv(results){
 const rows=[['지수','전망 기준일','지표 ID','사례 종료일','관측 A','값 A','관측 B','값 B','단위',
  '종류','출처','원문 A','판본 A','원문 B','판본 B','상한 원문','미대조 사유','활용']];
 for(const [symbol,{asOf,definitions}] of Object.entries(results)){
  for(const {id,connection} of definitions){
   const e=connection.sessionEvidence;
   if(!e)continue;
   const value=v=>v==null?'':typeof v==='number'?v:v.lower+'~'+v.upper;
   for(const w of [...e.windows,...e.missing].sort((a,b)=>a.end.localeCompare(b.end))){
    rows.push([symbol,asOf,id,w.end,w.from,value(w.fromValue),w.to,value(w.toValue),e.unit,
     w.reason?'미대조':e.kind,e.source,w.reason?'':w.fromUrl??e.url,w.fromEdition,
     w.reason?'':w.toUrl??e.url,w.toEdition,w.reason?'':e.upperUrl,w.reason,
     '사후 참고 · 당시 공개 여부 미확인 · 모델 제외']);
   }
  }
 }
 return encodeCsv(rows);
}

// Keep the model's actual observations separate from calendar-only matches.
// Never backfill a historical row with a current tracker snapshot.
function caseRecord(d,session,inputs,reports){
 const {end}=session;
 const {id,connection:c}=d,h=c.separateHistory,e=c.sessionEvidence;
 if(d.used){
  const w=inputs.get(id+'|'+end);
  if(!w)throw Error(id+' 입력 검산 누락 '+end);
  return {...w,source:d.observation.source,unit:d.observation.unit,kind:'보고',
   status:w.reason?'v3 중립':'v3 비교',note:w.file+' · '+w.ticker+(w.offset?' · 지수와 관측일 다름':'')};
 }
 if(e){
  const w=e.windows.find(p=>p.end===end)??e.missing.find(p=>p.end===end);
  if(!w)throw Error(id+' 참고 구간 누락 '+end);
  return {...w,unit:e.unit,kind:e.kind,source:e.source,fromUrl:w.fromUrl??e.url,toUrl:w.toUrl??e.url,
   upperUrl:e.upperUrl,note:'사후 판본 · 당시 공개 여부 미확인'};
 }
 if(!h)return reports.get(id)(session);
 const base={source:h.source,kind:h.kind};
 if(h.daily){
  const w=h.daily.find(p=>p.end===end);
  return {...base,...w,note:id==='cnn_fear_greed'&&(w.fromEdition>end||w.toEdition>end)?
   '종료일 이후 보도 · 사후 대조 전용':h.limitation};
 }
 const w=h.windows.find(p=>p.end===end);
 if(id==='btc_etf')return {...base,reason:w?.status??'합계 미확인',note:'보관판 점검 기록 · 일별 수치 아님',toUrl:h.url};
 if(id==='institutional_buying'){
  if(!w)return {...base,reason:'구간 내 종료일 전 보도된 유효한 연속 두 주 미확인'};
  const {prior:a,latest:b,conflicts}=w;
  return {...base,from:a.date,to:b.date,fromValue:a.value,toValue:b.value,unit:'십억 USD',
   fromUrl:a.url,toUrl:b.url,fromEdition:a.published,toEdition:b.published,
   reason:conflicts.length?'후속 보도 불일치 · 증감 보류':'',
   note:'미국 주식형 펀드 순유입 · 기관 실거래와 구분 '+conflicts.map(p=>p.date+' '+p.value+' '+p.url).join(' · ')};
 }
 if(!w)return {...base,reason:'구간 내 평가 및 종료일 전 발표판 미확인'};
 return {...base,to:w.date,toValue:w.value,toUrl:w.url,toEdition:w.published,unit:'배',
  status:'참고 단일값',note:'12개월 선행 추정 · 일간 변화 아님'+(w.repeated?' · 직전 판과 동일':'')};
}

function caseMatrixRows(results,visit){
 const rows=[['지수','전망 기준일','사례 시작일','사례 종료일','지표 ID','지표','활용','관측 A','값 A','관측 B','값 B',
  '단위','자료 구분','출처','원문 A','발표·보도일 또는 판본 A','원문 B','발표·보도일 또는 판본 B','상한 원문','보류 사유','비고','지수 직전 거래일','사례 종료일 기준 공개 구분',
  '선행 대조(모델 제외)','3거래일 전','선행 값 A','발표·보도일 A','원문 A(선행)','2거래일 전','선행 값 B','발표·보도일 B','원문 B(선행)','물가 인용판 A','물가 인용판 B','확인된 최초 발표 A','확인된 최초 발표 B','구간 내 관측일·보고값·출처(사후 참고, 종료일 대조 제외)','별도 자료(모델 제외)','수치 없는 문서 위치']];
 for(const [symbol,{asOf,definitions,sessionMap,verifiedWindows,caseInputs}] of Object.entries(results)){
  if(!verifiedWindows||verifiedWindows!==sessionMap.length||new Set(sessionMap.map(s=>s.end)).size!==verifiedWindows||
   definitions.length!==47||new Set(definitions.map(d=>d.id)).size!==47)throw Error(symbol+' 대조 범위 확인 필요');
  const inputs=new Map(caseInputs.map(w=>[w.id+'|'+w.end,w]));
  if(inputs.size!==caseInputs.length)throw Error(symbol+' 중복 입력');
  const reports=new Map(definitions.filter(d=>!d.used&&!d.connection.sessionEvidence&&!d.connection.separateHistory)
   .map(d=>[d.id,caseReports(d,asOf)]));
  for(const session of sessionMap)for(const d of definitions){
   const {start,end,prior}=session;
   const w=caseRecord(d,session,inputs,reports),p=w.earlier;
   const extra=caseSupplements(d.id,session,asOf);
   visit?.(symbol,asOf,end,d,w,extra);
   const value=v=>v==null?'':typeof v==='number'?v:v.lower+'~'+v.upper;
   rows.push([symbol,asOf,start,end,d.id,d.label,w.status??(w.reason?'참고 보류':'참고 대조'),
    w.from,value(w.fromValue),w.to,value(w.toValue),w.unit,w.kind,w.source,w.fromUrl,w.fromEdition,
    w.toUrl,w.toEdition,w.upperUrl,w.reason,w.note,prior,caseTiming(d.id,w,end),
    p?.note,p?.from,p?.fromValue,p?.fromEdition,p?.fromUrl,p?.to,p?.toValue,p?.toEdition,p?.toUrl,
    w.fromVintage,w.toVintage,w.fromFirst,w.toFirst,
    w.samples?.map(p=>p.date+' '+p.value+' '+w.unit+' '+p.url).join(' · '),
    extra.filter(p=>p.value!==null).length,extra.filter(p=>p.value===null).length]);
  }
 }
 return rows;
}

export function caseMatrixCsv(results){
 return encodeCsv(caseMatrixRows(results));
}

// Keep the compact review and the detailed ledger on exactly the same decisions.
export function caseSummaryCsv(results){
 const states=['v3 비교','v3 중립','참고 대조','참고 단일값','참고 보류'];
 const summary=new Map();
 for(const row of caseMatrixRows(results).slice(1)){
  const [symbol,asOf,,end,id,label,status]=row;
  const key=symbol+'|'+id;
  if(!summary.has(key))summary.set(key,{base:[symbol,asOf,id,label],counts:states.map(()=>0),holds:new Map(),timings:new Map(),earlier:0,sampled:0,extra:0,links:0});
  const {counts,holds}=summary.get(key),i=states.indexOf(status);
  if(i<0)throw Error(id+' 분류 확인 필요 '+end);
  counts[i]++;
  const entry=summary.get(key),timing=row[22];
  entry.timings.set(timing,(entry.timings.get(timing)??0)+1);
  if(row[24]&&row[28])entry.earlier++;
  if(row[36])entry.sampled++;
  if(row[37])entry.extra++;
  if(row[38])entry.links++;
  const reason=row[19];
  if(reason)holds.set(reason,(holds.get(reason)??0)+1);
 }
 return encodeCsv([['지수','전망 기준일','지표 ID','지표',...states,'보류 사유','공개 시점 구분','선행 대조 건수(중복 합산 제외)','별도 출처 검토일','검토 대상','원자료 확인 범위','근거 링크·제약','구간 내 별도 표본이 있는 보류 사례 수','별도 수치가 있는 사례 수(모델 제외)','문서 위치만 확인한 사례 수'],
  ...Array.from(summary.values(),({base,counts,holds,timings,earlier,sampled,extra,links})=>[...base,...counts,
   Array.from(holds,([reason,n])=>reason+' ('+n+'건)').join(' · '),
   Array.from(timings,([label,n])=>label+' ('+n+'건)').join(' · '),earlier,...reviewColumns(base[2]),sampled,extra,links])]);
}

// Distinct public observations, not votes. Keep versions and publication dates
// separate. The same observation can appear on either side of multiple pairs.
export function caseObservationsCsv(results){
 const unique=new Map();
 caseMatrixRows(results,(symbol,asOf,end,d,w)=>{
  function add(pair,side,role){
   const date=pair[side],v=pair[side+'Value'];
   if(v==null)return;
   const value=typeof v==='number'?v:v.lower+'~'+v.upper;
   const origin=pair[side+'Url']??(w.file&&w.file+' · '+w.ticker);
   const edition=pair[side+'Edition'],vintage=pair[side+'Vintage'],first=pair[side+'First'];
   const published=validDay(edition)?edition:undefined;
   if(!date||!origin||!w.unit||!w.kind||!w.source)throw Error(d.id+' 관측 근거 누락 '+end);
   const key=JSON.stringify([d.id,date,w.unit,w.kind,w.source,origin,w.upperUrl,published,vintage,first]);
   if(!unique.has(key))unique.set(key,{value,fields:[d.id,d.label,date,value,w.unit,w.kind,w.source,
    origin,w.upperUrl,published,vintage,first],uses:new Set()});
   const item=unique.get(key);
   if(item.value!==value)throw Error(d.id+' 같은 원문·판본 관측값 충돌 '+date);
   item.uses.add(symbol+' '+asOf+' / '+end+' '+role);
  }
  for(const p of w.samples??[])add({to:p.date,toValue:p.value,toUrl:p.url},'to','구간 표본 · 공개일 미확인 · 모델 제외');
  for(const side of ['from','to']){
   if(!w.reason)add(w,side,w.status??'참고 대조');
   if(w.earlier?.from)add(w.earlier,side,'선행 참고');
  }
 });
 return encodeCsv([['지표 ID','지표','관측일 또는 월','값','단위','보고·추정','출처','원문 또는 게시 파일·코드',
  '상한 원문','발표·보도일','물가 인용판','확인된 최초 발표일','참조 횟수','지수·전망 기준일 / 사례 종료일·활용'],
  ...Array.from(unique.values(),({fields,uses})=>[...fields,uses.size,[...uses].join(' · ')])]);
}

export function caseSupplementsCsv(results){
 const records=new Map();
 caseMatrixRows(results,(symbol,asOf,end,d,w,extra)=>{
  for(const p of extra){
   const key=JSON.stringify([d.id,p.metric,p.date,p.published,p.url]);
   if(!records.has(key))records.set(key,{p,label:d.label,uses:new Set()});
   const row=records.get(key);
   if(row.p.value!==p.value||row.p.unit!==p.unit)throw Error(d.id+' 별도 자료 충돌');
   row.uses.add(symbol+' '+asOf+' / '+end+' · '+p.timing);
  }
 });
 return encodeCsv([['지표 ID','지표','항목','기준일','공개일','값','단위','보고·추정','출처','원문','범위(모델 제외)',
  '지수·전망 기준일 / 사례 종료일·공개 시점'],
  ...Array.from(records.values(),({p,label,uses})=>[p.id,label,p.metric,p.date,p.published,p.value,
   p.unit,p.kind,p.source,p.url,p.scope,[...uses].join(' | ')])]);
}

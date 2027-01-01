import {evidenceLabel} from '../src/phase25/case-overview.mjs';
import {caseSupplements,relatedEvidence,heldEvidenceType,evidenceValue} from '../src/phase25/case-supplements.mjs';
import {caseReports,caseTiming,caseDifference,reviewColumns} from '../src/phase25/case-reports.mjs';
import {comparisonStatus} from '../src/phase25/comparison-evidence.mjs';
import {referenceCase} from '../src/phase25/case-coverage.mjs';
export {referenceCoverage} from '../src/phase25/case-coverage.mjs';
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
     w.partial?e.kind+' · 한 달만 확인':w.reason?'미대조':e.kind,e.source,w.fromUrl??(w.reason?'':e.url),w.fromEdition,
     w.toUrl??(w.reason?'':e.url),w.toEdition,w.reason?'':e.upperUrl,w.reason,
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
 return referenceCase(id,session,e,h,reports.get(id));
}

const holdLabels={evidence:'별도 수치',documents:'문서 위치만',unmatched:'별도 근거 없음'};
function caseMatrixRows(results,visit){
 const rows=[['지수','전망 기준일','사례 시작일','사례 종료일','지표 ID','지표','활용','관측 A','값 A','관측 B','값 B',
  '단위','자료 구분','출처','원문 A','발표·보도일 또는 판본 A','원문 B','발표·보도일 또는 판본 B','상한 원문','보류 사유','비고','지수 직전 거래일','사례 종료일 기준 공개 구분',
  '선행 대조(모델 제외)','3거래일 전','선행 값 A','발표·보도일 A','원문 A(선행)','2거래일 전','선행 값 B','발표·보도일 B','원문 B(선행)','물가 인용판 A','물가 인용판 B','확인된 최초 발표 A','확인된 최초 발표 B','구간 내 관측일·보고값·출처(사후 참고, 종료일 대조 제외)','별도 자료(모델 제외)','수치 없는 문서 위치','별도 기간(모델 제외)','별도 관측 A','별도 값 A','별도 원문 A','별도 관측 B','별도 값 B','별도 원문 B','종료일 전 공개 미확인 별도 수치 수','보류 중 확인된 월','보류 중 확인된 일자','v3 기준일 대비 지표 방향','증감 B−A(범위는 하한)','상한 증감','증감 단위','참고 보류 구분','별도 근거 수(중복 제외)','후속 보도 불일치 수']];
 for(const [symbol,{asOf,definitions,sessionMap,verifiedWindows,caseInputs}] of Object.entries(results)){
  if(!verifiedWindows||verifiedWindows!==sessionMap.length||new Set(sessionMap.map(s=>s.end)).size!==verifiedWindows||
   definitions.length!==47||new Set(definitions.map(d=>d.id)).size!==47)throw Error(symbol+' 대조 범위 확인 필요');
  const inputs=new Map(caseInputs.map(w=>[w.id+'|'+w.end,w]));
  if(inputs.size!==caseInputs.length)throw Error(symbol+' 중복 입력');
  const reports=new Map(definitions.filter(d=>!d.used&&!d.connection.sessionEvidence&&!d.connection.separateHistory)
   .map(d=>[d.id,caseReports(d,asOf)]));
  for(const session of sessionMap)for(const d of definitions){
   const {start,end,prior}=session;
   const w=caseRecord(d,session,inputs,reports),p=w.earlier,q=w.alternateSession;
   const delta=caseDifference(d.id,w);
   const extra=caseSupplements(d.id,session,asOf);
   const points=d.used?[]:relatedEvidence(w,extra,end);
   visit?.(symbol,asOf,end,d,w,extra,points);
   const value=v=>v==null?'':typeof v==='number'?v:v.lower+'~'+v.upper;
   rows.push([symbol,asOf,start,end,d.id,d.label,w.status??(w.reason?'참고 보류':'참고 대조'),
    w.from,value(w.fromValue),w.to,value(w.toValue),w.unit,w.kind,w.source,w.fromUrl,w.fromEdition,
    w.toUrl,w.toEdition,w.upperUrl,w.reason,w.note,prior,caseTiming(d.id,w,end),
    p?.note,p?.from,p?.fromValue,p?.fromEdition,p?.fromUrl,p?.to,p?.toValue,p?.toEdition,p?.toUrl,
    w.fromVintage,w.toVintage,w.fromFirst,w.toFirst,
    w.samples?.map(p=>p.date+' '+p.value+' '+w.unit+' '+p.url).join(' · '),
    extra.filter(p=>p.value!==null).length,extra.filter(p=>p.value===null).length,
    q?.note,q?.from,q?.fromValue,q?.fromUrl,q?.to,q?.toValue,q?.toUrl,points.filter(p=>p.unconfirmed).length,w.partial&&w[w.partial],w.singleDay&&w[w.singleDay],w.direction,delta?.value,delta?.upper,delta?.unit,
    !d.used&&w.reason?holdLabels[heldEvidenceType(points)]:undefined,d.used?undefined:points.length,w.conflicts?.length]);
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
 const {matrix,unique}=observationLedger(results);
 const totals=new Map();
 for(const {fields,symbols} of unique.values()){
  for(const symbol of symbols){
   const key=symbol+'|'+fields[0];
   if(!totals.has(key))totals.set(key,[0,0]);
   const counts=totals.get(key);
   counts[0]++;
   if(symbols.size>1)counts[1]++;
  }
 }
 for(const row of matrix.slice(1)){
  const [symbol,asOf,,end,id,label,status]=row;
  const key=symbol+'|'+id;
  if(!summary.has(key))summary.set(key,{base:[symbol,asOf,id,label],counts:states.map(()=>0),holds:new Map(),publication:{before:0,after:0,unknown:0},supportedHolds:0,documentHolds:0,unmatched:0,timings:new Map(),earlier:0,sampled:0,extra:0,links:0,alternate:0,late:0,singleDay:0,partial:0,unconfirmed:0});
  const {counts,holds}=summary.get(key),i=states.indexOf(status);
  if(i<0)throw Error(id+' 분류 확인 필요 '+end);
  counts[i]++;
  const entry=summary.get(key),timing=row[22];
  if(status==='참고 대조'){
   const bucket=timing.startsWith('종료일 전 ')?'before':timing.startsWith('종료일 이후')?'after':'unknown';
   entry.publication[bucket]++;
  }
  entry.timings.set(timing,(entry.timings.get(timing)??0)+1);
  if(status==='참고 보류'){
   const hasValue=row[55]||row[24]&&row[28]||row[36]||row[37]||row[39]||row[47]||row[48];
   const category=hasValue?'evidence':row[38]?'documents':'unmatched';
   if(row[53]!==holdLabels[category])throw Error(id+' 보류 구분 불일치 '+end);
   if(hasValue)entry.supportedHolds++;
   else if(row[38])entry.documentHolds++;
   else entry.unmatched++;
  }
  if(row[24]&&row[28])entry.earlier++;
  if(row[36])entry.sampled++;
  if(row[37])entry.extra++;
  if(row[38])entry.links++;
  if(row[39])entry.alternate++;
  if(row[46])entry.unconfirmed++;
  if(row[47])entry.partial++;
  if(row[48])entry.singleDay++;
  if(timing.startsWith('종료일 이후'))entry.late++;
  const reason=row[19];
  if(reason)holds.set(reason,(holds.get(reason)??0)+1);
 }
 for(const [symbol,{definitions}] of Object.entries(results)){
  for(const {id,connection} of definitions){
   const c=connection.caseCounts;
   if(!c)continue;
   const row=summary.get(symbol+'|'+id);
   if(Object.keys(row.publication).some(k=>row.publication[k]!==c.publication[k])||
      row.counts[2]!==c.pairs||row.counts[3]!==c.singles||row.counts[4]!==c.held||
      row.documentHolds!==c.documentHolds||row.unmatched!==c.unmatched||row.supportedHolds!==c.supportedHolds||row.singleDay!==c.singleDay||row.partial!==c.partial||row.unconfirmed!==c.unconfirmed||row.alternate!==c.alternate||row.late!==c.late||row.extra!==c.extra||row.sampled!==c.sampled)throw Error(symbol+' '+id+' 화면·사례 대조 건수 불일치');
  }
 }
 return encodeCsv([['지수','전망 기준일','지표 ID','지표',...states,'보류 사유','공개 시점 구분','선행 대조 건수(중복 합산 제외)','별도 출처 검토일','검토 대상','원자료 확인 범위','근거 링크·제약','구간 내 별도 표본이 있는 보류 사례 수','별도 수치가 있는 사례 수(모델 제외)','문서 위치만 확인한 사례 수','보류 중 별도 거래일 참고','종료일 이후 발표·보도 또는 인용판 포함(본 대조)','별도 수치 중 종료일 전 공개 미확인 사례 수','보류 중 한 달만 확인한 사례 수','보류 중 하루만 확인한 사례 수','보류 중 별도 수치가 있는 사례 수(중복 합산 제외)','참고 대조 · 두 값 모두 종료일 전 공개','참고 대조 · 종료일 이후 공개판 포함','참고 대조 · 공개 시점 미확인','보류 중 문서 위치만 확인','보류 중 별도 근거 없음','중복 제외 수치(별도 근거 포함)','다른 지수와 공유한 수치(중복 합산 제외)','과거 사례 수치 분류'],
  ...Array.from(summary.values(),({base,counts,holds,publication,supportedHolds,documentHolds,unmatched,timings,earlier,sampled,extra,links,alternate,late,unconfirmed,partial,singleDay})=>[...base,...counts,
   Array.from(holds,([reason,n])=>reason+' ('+n+'건)').join(' · '),
   Array.from(timings,([label,n])=>label+' ('+n+'건)').join(' · '),earlier,...reviewColumns(base[2]),sampled,extra,links,alternate,late,unconfirmed,partial,singleDay,supportedHolds,publication.before,publication.after,publication.unknown,documentHolds,unmatched,
   ...(totals.get(base[0]+'|'+base[2])??[0,0]),
   evidenceLabel({total:counts.reduce((a,b)=>a+b,0),pairs:counts[0]+counts[2],singles:counts[3],held:counts[1]+counts[4],
    direct:counts[0]+counts[1]>0,supportedHolds,documentHolds,unmatched})])]);
}

// Distinct public observations, not votes. Keep versions and publication dates
// separate. The same observation can appear on either side of multiple pairs.
function observationLedger(results){
 const unique=new Map();
 const matrix=caseMatrixRows(results,(symbol,asOf,end,d,w,extra,points)=>{
  function add(pair,side,role,p){
   const date=pair[side],v=pair[side+'Value'];
   if(v==null)return;
   const value=evidenceValue(v);
   const {unit,kind,source}=p??w;
   const upper=p?undefined:w.upperUrl;
   // Preserve independent maturities, customers and forecast horizons.
   const metric=p&&extra.includes(p)?p.metric:undefined;
   const origin=pair[side+'Url']??(w.file&&w.file+' · '+w.ticker);
   const edition=pair[side+'Edition'],vintage=pair[side+'Vintage'],first=pair[side+'First'];
   const published=validDay(edition)||validDay(edition+'-01')?edition:undefined;
   if(!date||!origin||!unit||!kind||!source)throw Error(d.id+' 관측 근거 누락 '+end);
   const key=JSON.stringify([d.id,date,source,origin,upper,published,vintage,metric]);
   if(!unique.has(key))unique.set(key,{value,fields:[d.id,d.label,date,value,unit,kind,source,
    origin,upper,published,vintage,first],uses:new Set(),cases:new Set(),related:new Set(),metrics:new Set(),symbols:new Set()});
   const item=unique.get(key);
   if(item.value!==value||item.fields[4]!==unit||item.fields[5]!==kind)throw Error(d.id+' 같은 원문·판본 관측값 충돌 '+date);
   const ref=symbol+' '+asOf+' / '+end;
   item.cases.add(ref);
   item.symbols.add(symbol);
   if(p){
    item.related.add([ref,p.timing,p.scope].filter(Boolean).join(' · '));
    item.metrics.add(p.metric);
    return;
   }
   item.uses.add(symbol+' '+asOf+' / '+end+' '+role);
  }
  for(const p of w.samples??[])add({to:p.date,toValue:p.value,toUrl:p.url},'to','구간 표본 · 공개일 미확인 · 모델 제외');
  for(const side of ['from','to']){
   if(w.singleDay===side&&!w.alternateSession&&!w.samples?.some(p=>p.date===w[side]))
    add(w,side,'하루만 확인 · 사후 참고 · 증감 및 모델 제외');
   if(w.partial===side)add(w,side,'한 달만 확인 · 사후 참고 · 증감 및 모델 제외');
   if(!w.reason)add(w,side,w.status??'참고 대조');
   if(w.alternateSession)add(w.alternateSession,side,w.alternateSession.note);
   if(w.earlier?.from)add(w.earlier,side,'선행 참고');
  }
  for(const p of points){
   add({to:p.date,toValue:p.value,toUrl:p.url,toEdition:p.published,toVintage:p.vintage},'to',null,p);
  }
 });
 return {matrix,unique};
}

export function caseObservationsCsv(results){
 const {unique}=observationLedger(results);
 return encodeCsv([['지표 ID','지표','관측일 또는 월','값','단위','보고·추정','출처','원문 또는 게시 파일·코드',
  '상한 원문','발표·보도일','물가 인용판','확인된 최초 발표일','기존 관측표 용도별 참조 횟수','지수·전망 기준일 / 사례 종료일·활용','참조 사례 수(중복 제외)','관측표 구분','별도 근거 항목','별도 근거 참조 수','사례별 별도 근거 공개 시점·범위(모델 제외)'],
  ...Array.from(unique.values(),({fields,uses,cases,related,metrics})=>[...fields,uses.size,[...uses].join(' · '),cases.size,
   !uses.size?'별도 근거만':related.size?'관측·별도 근거 공통':'관측만',[...metrics].join(' / '),related.size,[...related].join(' | ')])]);
}

export function caseSupplementsCsv(results){
 const records=new Map();
 caseMatrixRows(results,(symbol,asOf,end,d,w,extra)=>{
  for(const p of extra){
   const key=JSON.stringify([d.id,p.metric,p.date,p.published,p.url]);
   if(!records.has(key))records.set(key,{p,label:d.label,uses:new Set()});
   const row=records.get(key);
   if(evidenceValue(row.p.value)!==evidenceValue(p.value)||row.p.unit!==p.unit)throw Error(d.id+' 별도 자료 충돌');
   row.uses.add(symbol+' '+asOf+' / '+end+' · '+p.timing);
  }
 });
 return encodeCsv([['지표 ID','지표','항목','기준일','공개일','값','단위','보고·추정','출처','원문','범위(모델 제외)',
  '지수·전망 기준일 / 사례 종료일·공개 시점'],
  ...Array.from(records.values(),({p,label,uses})=>[p.id,label,p.metric,p.date,p.published||'발표일 미확인',evidenceValue(p.value),
   p.unit,p.kind,p.source,p.url,p.scope,[...uses].join(' | ')])]);
}

// A public observation may support several cases. Keep timing per use.
export function indexEvidence(unique,symbol,asOf,end,d,p){
 // One source can quote multiple maturities or customer prices on the same day.
 const key=JSON.stringify([d.id,p.metric,p.date,p.published,p.vintage,p.url]);
 const fields=[d.id,d.label,p.metric,p.date,p.published||'발표일 미확인',evidenceValue(p.value),p.unit,p.kind,p.source,p.url];
 if(!unique.has(key))unique.set(key,{fields,vintage:p.vintage,uses:new Map()});
 const row=unique.get(key);
 if(!fields.every((v,i)=>v===row.fields[i]))throw Error(d.id+' 별도 근거 불일치 '+p.date);
 const ref=symbol+' '+asOf+' / '+end;
 const text=[ref,p.timing,p.scope].filter(Boolean).join(' · ');
 if(row.uses.has(ref)&&row.uses.get(ref).text!==text)throw Error(d.id+' 사례별 근거 불일치 '+ref);
 row.uses.set(ref,{symbol,end,timing:p.timing,text});
}

export function relatedEvidenceCsv(results){
 const unique=new Map();
 caseMatrixRows(results,(symbol,asOf,end,d,w,extra,points)=>{
  for(const p of points)indexEvidence(unique,symbol,asOf,end,d,p);
 });
 const symbols=Object.keys(results).sort();
 return encodeCsv([['지표 ID','지표','자료 구분','관측 기준일','발표·보도 또는 판본','값','단위','보고·추정','출처','원문',
  '참조 사례 수','지수·전망 기준일 / 사례 종료일·참고 범위(모델 제외)','인용판','참조 지수 수','공개 시점 판정 차이',
  ...symbols.map(s=>s+' 사례 종료일 · 공개 시점')],
  ...Array.from(unique.values(),({fields,vintage,uses})=>{
   const list=[...uses.values()];
   return [...fields,list.length,list.map(u=>u.text).join(' | '),vintage,new Set(list.map(u=>u.symbol)).size,
    new Set(list.map(u=>u.timing)).size>1?'판정 다름':'',
    ...symbols.map(s=>list.filter(u=>u.symbol===s).map(u=>u.end+' · '+u.timing).join(' | '))];
  })]);
}

// Read-only date alignment, not a second forecasting or ingestion path.
// A match is not proof that the report was available on that trading day.
import {publicIndexReference,DGS2_ROWS} from '../src/market/phase15-index-public-history.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

import {reportingCalendar} from '../src/phase25/receipt-calendar.mjs';
import {releaseSessions} from '../src/phase25/release-calendar.mjs';

// Match the observation period as well as the series. A publication on
// a given day can describe a different observation (notably SOFR).
export function releaseLookup(rows){
 const sessions=releaseSessions(rows,rows.length,reportingCalendar);
 return (id,period)=>{
  for(const day of sessions){
   const event=day.events.find(e=>e.period===period&&e.ids.includes(id));
   if(event)return {published:event.date,source:event.source,url:event.url,
    timing:event.afterClose?'장 마감 후 · 다음 거래일':'발표일',session:day.date};
  }
  return null;
 };
}

export function referenceCoverage(id,previous,cases,asOf){
 if(!['us2y','btc','nasdaq100_futures','dow','nasdaq','sox'].includes(id))return null;
 const ref=publicIndexReference(id,'3y');
 const rates=id==='us2y';
 // Use FRED alone. Do not splice in the later Treasury observation.
 const records=rates?DGS2_ROWS:ref.points;
 const dates=new Set();
 for(const p of records){
  if(!validDay(p.date)||!Number.isFinite(p.value)||dates.has(p.date))throw Error(id+' 공개 참고 이력 오류');
  if(p.date<=asOf)dates.add(p.date);
 }
 const pair=(from,to)=>from<to&&to<=asOf&&dates.has(from)&&dates.has(to);
 const count=cases.filter(c=>{
  if(!validDay(c.end)||!validDay(c.start)||c.end>asOf)return false;
  // Look up the actual preceding index session, not a calendar offset.
  const prior=previous.get(c.end);
  return prior&&prior>=c.start&&pair(prior,c.end);
 }).length;
 return {source:rates?'Federal Reserve H.15 · FRED DGS2':ref.source,
  url:rates?'https://fred.stlouisfed.org/data/DGS2':records.findLast(p=>p.date<=asOf)?.sourceUrl,
  kind:'보고 · 날짜 대조 전용',asOf,observations:dates.size,
  currentPair:pair(previous.get(asOf),asOf),matchedPairs:count,cases:cases.length,
  limitation:rates?'2026-12-30 공개판 · 과거 최초 발표판 미확인':
   id==='nasdaq100_futures'?'월물·정산 기준 미확인':id==='btc'?'일말 종가와 장중 보도 분리':'공개 종가 표본 · 연속 이력 미확인'};
}

export function previousSessions(rows){
 return new Map(rows.slice(1).map((r,i)=>[r.date,rows[i].date]));
}

// No account filenames, private values or internal receipt identifiers.
export function coverageCsv(results){
 const rows=[['지수','전망 기준일','지표 ID','지표','모델 활용','공개 입력 경로','전달 행 수','모델 입력 제외 사유',
  '표시값','관측·발표일','보고·추정','출처','출처 링크','변화량 또는 비교 보류 사유',
  '별도 이력 출처','별도 이력 링크','이력 구분','기준일까지 관측 수','현재 두 거래일 날짜 일치','두 거래일 날짜가 일치한 과거 사례 수','유사 사례 수','날짜 대조 한계',
  '발표일','발표 시점 구분','대응 거래일(참고용)','발표 일정 출처','발표 일정 링크']];
 for(const [symbol,{asOf,definitions}] of Object.entries(results)){
  if(definitions.length!==47||new Set(definitions.map(d=>d.id)).size!==47)throw Error(symbol+' 지표 목록 확인 필요');
  for(const d of definitions){
   const {observation:o,reference:r,connection:c,comparison:p}=d;
   const h=c?.separateHistory,e=c?.release;
   if(d.used!==!!o||!!p.change===!!p.hold||!c||d.used&&(!c.route||!c.rows||c.exclusion))
    throw Error(symbol+' '+d.id+' 활용 상태 확인 필요');
   rows.push([symbol,asOf,d.id,d.label,d.role,c.route,c.rows,d.reason,
    o?o.values.join(' / ')+' '+o.unit:r?.display,o?.date??r?.date,o?.classification??r?.kind,
    o?.source??r?.source,o?.url??r?.url,p.change??p.hold,h?.source,h?.url,h?.kind,h?.observations,
    h?(h.currentPair?'예':'아니오'):'',h?.matchedPairs,h?.cases,h?.limitation,
    e?.published,e?.timing,e?.session,e?.source,e?.url]);
  }
 }
 const quote=v=>{
  const text=String(v??'').replaceAll('"','""');
  return '"'+(/^\s*[=+@-]/.test(text)?"'":'')+text+'"';
 };
 return '\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
}

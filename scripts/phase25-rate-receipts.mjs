// Offline comparison of public observations to 1.5 normalized rows, not source bytes.
import {referenceRelease,releaseBoundary} from '../src/phase25/receipt-calendar.mjs';
import {nyFedReceipt,scalarSources} from '../src/phase25/scalar-reference.mjs';
import {createHash} from 'node:crypto';
import {h41BasisReference} from '../src/market/phase15-h41-basis-reference.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {treasurySource,treasuryEdition} from '../src/phase25/treasury-editions.mjs';
import {boardCompatible,boardEdition,closeBoundaryDay} from '../src/phase25/observation-status.mjs';

const labels={us2y:'미 국채 2년물',fed_assets:'연준 총자산',fed_treasuries:'연준 보유 국채',bank_reserves:'은행 준비금',tga:'재무부 일반계정'};
const fred='https://fred.stlouisfed.org/data/DGS2';

function checkEdition(q,treasury){
 const row={date:q.first,sourceUrl:q.url,version:q.rowsSha,series:q.series,
  source:treasury?treasurySource:'Federal Reserve Board'};
 if(treasury){
  const edition=treasuryEdition(row);
  return edition?.format==='XML'&&edition.url===q.url&&edition.first===q.first&&edition.last===q.last;
 }
 const issue=boardEdition(q.id,row.source,q.first);
 return q.first===q.last&&issue?.date===q.publishedOn&&issue?.url===q.url&&boardCompatible(q.id,row);
}

// A later receipt proves collection only. Require a known, single-day
// edition beyond the public snapshot. Never mask a missing historical row.
function beyondSnapshot(file,last,asOf){
 return file.recurring===true&&file.first===file.last&&file.count===1&&file.missing===0&&
  validDay(last)&&file.first>last&&file.first>asOf&&!!file.collectedAt;
}
// Preserve the receipt's publishedOn field. The calendar supplies separate
// evidence only for the exact observation period, never a retrieval date.
function periodEvidence(q,asOf){
 const event=q.first===q.last?referenceRelease(q.id,{date:q.last}):null;
 if(event&&q.publishedOn&&event.published!==q.publishedOn)
  throw Error(q.id+' 발표일 대조 불일치 '+q.last);
 const status=q.last>asOf?'기준일 이후 관측 · 비교 제외':
  event?releaseBoundary(event,asOf)||'기준일 전 발표':
  q.id==='sofr'&&q.last===asOf?'다음 영업일 공표 · 비교 제외':'발표 달력 미대조';
 return [event?.published??'',event?.url??'',status];
}

function metadataRow(release,label,q,unit,basis,asOf){
 return [release,label,q.first,q.last,q.count,'',unit,'보고 · 수집 기록만',basis,'',
  q.url,q.publishedOn??'미기록',q.collectedAt,asOf,'전망 기준일 이후 관측',
  '공개 대조값 미수록 · 보관 원값 미검증 · 모델 제외',...periodEvidence(q,asOf)];
}

export function rateRows(asOf,refs,yields,receipts,release){
 const rows=[['1.5 기준','지표','관측 시작','관측 종료','건수','마지막 값','단위','구분','관측 기준','공개 대조 출처','수집 원문','원문 발표일','수집 시각','전망 기준일','시점 구분','정규화 행 대조','발표 달력 일자','발표 달력 출처','관측·발표 시점']];
 const seen=new Set();
 for(const [id,label] of Object.entries(labels)){
  const treasury=id==='us2y',ref=refs[id],points=treasury?yields:ref.points;
  const files=receipts.filter(q=>q.id===id&&q.variant==='primary'&&q.first>=(treasury?'2023-12-29':'2026-12-16'));
  const basis=h41BasisReference(id,ref.asOf);
  if(basis&&(basis.sourceUrl!==ref.url||basis.wednesday!==ref.value))throw Error(label+' 수요일 잔액 불일치');
  if(!ref.points.some(p=>p.date===ref.asOf&&p.value===ref.value)||!files.length||ref.kind!=='보고'||ref.unit!==(treasury?'%':'USD 백만')||
    !ref.points.every(p=>points.some(r=>r.date===p.date&&r.value===p.value)))throw Error(label+' 공개 자료 불일치');
  for(const q of files){
   const batch=points.filter(p=>p.date>=q.first&&p.date<=q.last);
   const last=batch.at(-1),day=q.collectedAt?closeBoundaryDay(q.collectedAt):q.publishedOn;
   if(!validDay(day)||day<q.last||!checkEdition(q,treasury))throw Error(label+' 수집 범위 또는 출처 불일치 '+q.first);
   if(!batch.length&&beyondSnapshot(q,points.at(-1)?.date,asOf)){
    if(seen.has(id+' '+q.first))throw Error(label+' 중복 수집 기록');
    seen.add(id+' '+q.first);
    rows.push(metadataRow(release,label,q,ref.unit,treasury?'CMT 2년':'수요일 잔액',asOf));
    continue;
   }
   if(batch.length!==q.count||
     batch[0]?.date!==q.first||last?.date!==q.last)throw Error(label+' 수집 범위 또는 출처 불일치 '+q.first);
   const normalized=batch.map(({date,value})=>{
    const key=id+' '+date;
    if(seen.has(key)||!validDay(date)||!Number.isFinite(value)||
      (treasury?Number(value.toFixed(2))!==value:!Number.isInteger(value)))throw Error(key+' 중복 또는 형식 오류');
    seen.add(key);
    return [date,treasury?value.toFixed(2):String(value)];
   });
   if(createHash('sha256').update(JSON.stringify(normalized)).digest('hex')!==q.rowsSha)
    throw Error(label+' 관측값 불일치 '+q.first);
   rows.push([release,label,q.first,q.last,q.count,last.value,ref.unit,ref.kind,treasury?'CMT 2년':basis&&basis.observation===last.date?'수요일 잔액 · 표 1 대조':'수요일 잔액',treasury?(last.sourceUrl??fred):ref.url,
    q.url,q.publishedOn??'미기록',q.collectedAt??'미기록',asOf,
    day>asOf?'사후 확인':q.collectedAt?'기준 마감 이내 수집':'발표일만 확인','일치',...periodEvidence(q,asOf)]);
  }
  // Only these public windows have matching normalized 1.5 receipts.
  const required=treasury?points.filter(p=>p.date>='2024-01-02'&&(p.date<'2026-01-01'||p.date>='2026-12-15')):points;
  if(required.some(p=>!seen.has(id+' '+p.date)))throw Error(label+' 수집 구간 누락');
 }
 return rows;
}

// Single-day receipt metadata is not a verified copy of a private row.
// In particular the public NY Fed repo series and FRED RPONTSYD differ.
export function nyFedRows(asOf,receipts,release){
 const rows=[];
 for(const [id,label] of [['sofr','SOFR'],['on_rrp','ON RRP'],['srf','전체 담보 레포']]){
  const spec=scalarSources.get(id);
  const files=receipts.filter(r=>r.id===id&&r.recurring===true&&r.variant==='primary'&&r.first===r.last);
  for(const file of files){
   const date=file.first;
   const receipt=nyFedReceipt(id,date,asOf,receipts);
   const points=spec.rows.filter(p=>p.date===date);
   if(receipt&&!points.length&&beyondSnapshot(file,spec.rows.at(-1)?.date,asOf)){
    rows.push(metadataRow(release,label,file,spec.unit,spec.basis,asOf));
    continue;
   }
   if(!receipt||points.length!==1||!Number.isFinite(points[0].value)||points[0].estimated!==false)
    throw Error(label+' 단일 관측일 수집 기록 확인 필요 '+date);
   rows.push([release,label,date,date,1,points[0].value,spec.unit,'공개 보고값',spec.basis,spec.url,
    receipt.url,file.publishedOn??'미기록',receipt.collectedAt,asOf,
    receipt.late?'기준 종가 이후 수집':'기준 종가 이내 수집','수집 시각 대조만 · 보관 원값 미검증 · 모델 제외',...periodEvidence(file,asOf)]);
  }
 }
 return rows;
}

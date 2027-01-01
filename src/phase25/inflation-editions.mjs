import {referenceRelease} from './receipt-calendar.mjs';
import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {inflationRates} from '../market/phase15-analytics.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {pendingReason,publicationDay} from './observation-status.mjs';

export const priorYear=date=>(Number(date.slice(0,4))-1)+date.slice(4);

// Identify the specific public comparison, not the first availability of a value.
function archiveDay(url){
 const date=url.match(/^https:\/\/www\.bls\.gov\/news\.release\/archives\/(?:ppi|cpi)_(\d{2})(\d{2})(\d{4})\.(?:htm|pdf)(?:#.*)?$/);
 if(date){
  const day=date[3]+'-'+date[1]+'-'+date[2];
  if(validDay(day))return day;
 }
}
function referenceLabel(url){
 const day=archiveDay(url);
 if(day)return 'BLS '+day+' 발표판';
 // The 1.5 source note identifies the March table, but its URL rolls forward.
 if(url.startsWith('https://www.bls.gov/web/ppi/fdidperch.pdf#'))return 'BLS 2026-03판 기준 (갱신형 링크)';
 return '공개 비교 자료';
}

// Owner-only comparison at the reported precision. Never return levels,
// reconstruct omitted months or treat a matching rate as a release date.
export function inflationEditions(item){
 const id=item?.id;
 if(!/^(cpi|ppi|pce)_(headline|core)$/.test(id)||item.private!==true||item.modelEligible!==false||
    item.valueBasis!=='monthly-index-level'||item.estimated!==false||!item.rows?.length)return null;
 const ref=PUBLIC_GAP_REFS[id],bea=id.startsWith('pce_');
 const source=bea?'U.S. Bureau of Economic Analysis':'U.S. Bureau of Labor Statistics';
 const months=new Map();
 for(const row of item.rows){
  if(!validDay(row.date)||!row.date.endsWith('-01')||months.has(row.date))return null;
  months.set(row.date,row);
 }
 const differences=[],evidence=[];
 let matched=0,pending=0,missing=0;
 for(const {date,value,sourceUrl} of ref.points){
  const pair=[months.get(priorYear(date)),months.get(date)];
  if(!Number.isFinite(value)||pair.some(r=>!r||r.source!==source||r.estimated||
    !Number.isFinite(r.value)||r.value<=0)){missing++;continue;}
  if(pair.some(pendingReason)){pending++;continue;}
  const rate=inflationRates(pair,{basis:item.valueBasis})?.yoy?.value;
  if(!Number.isFinite(rate)){missing++;continue;}
  if(rate.toFixed(1)===value.toFixed(1))matched++;
  else{
   const month=date.slice(0,7),dates=pair.map(publicationDay);
   differences.push(month);
   const url=sourceUrl||ref.url;
   evidence.push({month,url,label:referenceLabel(url),archiveDate:dates[0]&&dates[0]===dates[1]?dates[0]:null});
  }
 }
 return {source:ref.source,kind:ref.kind,url:ref.url,first:ref.points[0].date.slice(0,7),
  last:ref.asOf.slice(0,7),basis:bea?'계절조정':'비조정',matched,pending,missing,differences,evidence};
}

// The edition used to read a historical point can postdate its first release.
// Keep that provenance out of the release calendar and v3 eligibility.
export function priceEdition(id,url,asOf,date,ref=PUBLIC_GAP_REFS[id]){
 if(!ref||!validDay(asOf))return;
 if(id==='cpi_headline')return {edition:'BLS 월별 역사표 · 갱신형 링크 · 판본일 미확인'};
 const bea=id.startsWith('pce_');
 const day=bea?ref.note.match(/^(\d{4}-\d{2}-\d{2}) 발표판/)?.[1]:archiveDay(url);
 const first=id==='ppi_core'&&ref.note.includes('4~6월 최초 발표')&&
  {'2026-04-01':'2026-05-13','2026-05-01':'2026-06-11','2026-06-01':'2026-07-15'}[date]===day&&validDay(day);
 const label=first?'BLS '+day+' 최초 발표판':bea&&validDay(day)?'BEA '+day+' 발표판 · FRED 지수로 계산':referenceLabel(url);
 // A dated archive identifies the cited edition, not necessarily the vintage
 // that was available on the observation date. A month is not a day.
 const editionDate=validDay(day)?day:url.startsWith('https://www.bls.gov/web/ppi/fdidperch.pdf#')?'2026-03':undefined;
 const later=editionDate>asOf;
 return {editionDate,edition:label+(later?' · 기준일 이후 판본 · 사후 참고':''),firstRelease:first?day:undefined};
}

// Split on missing months even when the next point uses the same document.
export function priceCitations(samples){
 const groups=[];
 for(const p of samples){
  if(!p.edition)continue;
  const last=groups.at(-1),month=p.date.slice(0,7);
  if(last&&last.url===p.url&&last.edition===p.edition&&p.monthly&&!p.monthly.gap)last.end=month;
  else groups.push({start:month,end:month,url:p.url,edition:p.edition,previous:p.monthly?.previousEdition});
 }
 return groups.map(({start,end,url,edition,previous})=>({source:'관측월별 인용판',
  detail:start+(start===end?'':'~'+end)+' · '+edition+(previous?' · '+start+' 전월 비교는 판본 간 수정 가능':''),url}));
}

// Compare the two displayed annual rates, never the index levels. Publication
// of a month does not imply that earlier values belong to that same edition.
export function inflationSpread(id,ref,asOf,refs=PUBLIC_GAP_REFS){
 const match=/^(cpi|ppi|pce)_(headline|core)$/.exec(id);
 if(!match||!validDay(asOf)||!validDay(ref?.date+'-01'))return;
 const family=match[1],keys=[family+'_headline',family+'_core'];
 const published=referenceRelease(id,ref)?.published;
 if(!validDay(published)||published>=asOf||ref.url!==refs[id]?.url)return;
 const [headline,core]=keys.map(key=>refs[key]);
 if(!keys.every(key=>refs[key]?.unit==='%'&&refs[key].asOf===ref.date+'-01'&&
    referenceRelease(key,ref)?.published===published))return;
 function pair(month){
  const rates=[];
  for(const key of keys){
   const series=refs[key];
   if(!Array.isArray(series.points)||!series.source||!series.kind||!series.note)return;
   const rows=series.points.filter(p=>p?.date?.slice(0,7)===month);
   if(rows.length!==1||rows[0].date!==month+'-01'||!Number.isFinite(rows[0].value))return;
   const p=rows[0],url=p.sourceUrl??series.url;
   if(!url?.startsWith('https://')||url!==series.url)return;
   const edition=priceEdition(key,url,asOf,p.date,series)?.editionDate;
   if(edition!==published&&!(key==='cpi_headline'&&month===ref.date&&!edition))return;
   rates.push(Math.round(Number(p.value.toFixed(1))*10));
  }
  return {rates,gap:rates[0]-rates[1]};
 }
 const fmt=n=>(n/10).toFixed(1);
 const current=pair(ref.date);
 if(!current||ref.display!==fmt(current.rates[keys.indexOf(id)])+' %')return;
 const previous=new Date(ref.date+'-01T00:00:00Z');
 previous.setUTCDate(0);
 const priorMonth=previous.toISOString().slice(0,7),prior=pair(priorMonth);
 const [a,b]=current.rates;
 const other=id===keys[0]?core:headline;
 const detail=ref.date+' 전년 동월비 · 전체 '+fmt(a)+'% − 근원 '+fmt(b)+'% = '+fmt(current.gap)+
  '%p (표시값 기준 계산) · 전체 '+headline.kind+' · 근원 '+core.kind+
  (prior?' · 같은 발표판 '+priorMonth+' 격차 '+fmt(prior.gap)+'%p → '+ref.date+' '+fmt(current.gap)+'%p':
   ' · 전월 격차 비교 보류')+(family==='ppi'?' · 근원에 무역서비스 포함':'')+
  (family==='cpi'?' · 전체 역사표 판본일 미확인':'')+' · 모델 입력 제외';
 return {detail,comparisonSource:other.source,comparisonUrl:other.url};
}

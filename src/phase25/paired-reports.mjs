// Join on the session, never on publication date or array position.
// These are discrepancies between reported levels, not changes over time.
import {validDay} from '../market/phase15-model.mjs';

export function pairedReports(left,right,through){
 if(!validDay(through))return [];
 function index(rows){
  const days=new Map();
  for(const p of rows){
   if(!validDay(p.date)||p.date>through)continue;
   // Ambiguous or incomplete observations cannot contribute a match.
   days.set(p.date,days.has(p.date)||!Number.isFinite(p.value)?null:p);
  }
  return days;
 }
 const a=index(left),b=index(right);
 return [...a.keys()].sort().filter(day=>a.get(day)&&b.get(day)).map(date=>{
  const first=a.get(date),second=b.get(date);
  return {date,first,second,difference:Math.abs(first.value-second.value)};
 });
}

export function pairSummary(pairs){
 if(!pairs.length)return '공통 관측일 없음';
 const count=pairs.filter(p=>p.difference!==0).length;
 return '공통 관측 '+pairs.length+'일 중 '+count+'일 불일치';
}

// Count dates actually retained by either publisher, not expected exchange
// sessions. Do not treat a duplicate or invalid price as a missing report.
export function nqCoverage(left,right,through){
 if(!validDay(through)||left?.unit!=='pt'||right?.unit!=='pt')return;
 function dates(rows){
  if(!Array.isArray(rows))return;
  const days=new Set();
  for(const p of rows){
   if(!validDay(p.date))return;
   if(p.date>through)continue;
   if(days.has(p.date)||!Number.isFinite(p.value)||p.value<=0||!p.sourceUrl?.startsWith('https://'))return;
   days.add(p.date);
  }
  return [...days].sort();
 }
 const a=dates(left.points),b=dates(right.points);
 if(!a?.length||!b?.length)return;
 const start=a[0]>b[0]?a[0]:b[0];
 const end=a.at(-1)<b.at(-1)?a.at(-1):b.at(-1);
 if(start>end)return;
 const days=[...new Set([...a,...b])].filter(day=>day>=start&&day<=end).sort();
 const onlyFirst=days.filter(day=>!b.includes(day)),onlySecond=days.filter(day=>!a.includes(day));
 const common=days.length-onlyFirst.length-onlySecond.length;
 const describe=dates=>dates.length+'일'+(dates.length?' (최근 '+dates.at(-1)+')':'');
 return start+'~'+end+' 보관 표본 · 한 곳 이상 보고 '+days.length+'일 중 양쪽 보고 '+common+
  '일 · Profitabul만 '+describe(onlyFirst)+' · Little Bird Trading만 '+describe(onlySecond)+
  ' · 한쪽만 있는 날은 가격 대조 제외 · 전체 거래일 수와 구분';
}

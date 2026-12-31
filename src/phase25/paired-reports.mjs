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

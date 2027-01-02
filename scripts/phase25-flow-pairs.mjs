// USD millions, offline only. Preserve conflicts outside the matched series.
import {validDay} from '../src/market/phase15-model.mjs';
import {FARSIDE_B174_BLANK_DATES} from '../src/market/phase15-btc-farside-audit.mjs';
import {isKnownIndexSession} from '../src/phase25/index-sessions.mjs';

function parse(text){
 const rows=new Map();
 let last='';
 for(const line of text.trim().split(/\r?\n/)){
  const [day,value,...extra]=line.split(',');
  if(extra.length||!validDay(day)||day<=last||!value?.trim()||!Number.isFinite(Number(value)))throw Error('ETF 날짜·순유입 확인 '+day);
  last=day;
  if(isKnownIndexSession(day)&&!FARSIDE_B174_BLANK_DATES.includes(day))rows.set(day,Number(value));
 }
 return rows;
}
export function flowPairs(first,second,asOf){
 const a=parse(first),b=parse(second),quotes=new Map(),conflicts=[];
 for(const [day,value] of a){
  if(day>asOf||!b.has(day))continue;
  if(value===b.get(day))quotes.set(day,value);
  else conflicts.push(day);
 }
 return {quotes,conflicts};
}

// Retrospective only. Daily flows can be negative or zero. Require exact
// consecutive prior sessions, without filling conflicting or missing totals.
export function priorFlowDirection(quotes,sessions){
 const previous=new Map(sessions.map((d,i)=>[d,sessions[i-1]]));
 return day=>{
  const date=previous.get(day),previousDate=previous.get(date);
  if(!previousDate||!(previousDate<date&&date<day))return;
  const a=quotes.get(previousDate),b=quotes.get(date);
  if(!Number.isFinite(a)||!Number.isFinite(b))return;
  return {previousDate,date,source:'Farside·Bitbo 재게시 일별 순유입 · 직전 거래일 적용 가정',
   estimated:false,fields:[b],signs:[Math.sign(b-a)]};
 };
}

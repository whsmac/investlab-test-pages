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

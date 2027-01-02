// Yahoo NQ=F checked against archived daily closes. No assumption about CME settlements.
import {validDay} from '../src/market/phase15-model.mjs';

function closes(text,openBB=false){
 const [header,...rows]=text.trim().split(/\r?\n/);
 if(header.toLowerCase()!==(openBB?'date,settle':'date,open,high,low,close,volume'))throw Error('NQ=F 열 확인');
 const map=new Map();
 let last='';
 for(const line of rows){
  const cells=line.split(',');
  const date=cells[0],raw=cells[openBB?1:4];
  if(!validDay(date)||date<=last)throw Error('NQ=F 날짜 확인');
  last=date;
  if(date<='2026-12-29'&&+raw>0&&Number.isSafeInteger(+raw*4))map.set(date,+raw);
 }
 return map;
}
export function nqDirections(first,second,sessions,early){
 const a=closes(first),b=closes(second);
 // OpenBB's exporter calls the close Settle. Use it only for the missing prefix.
 const old=closes(early,true);
 for(const [date,value] of old)if(date<'2017-01-03')b.set(date,value);
 const pairs=new Map();
 // Compare consecutive equity sessions and only use the prior session's move.
 for(let i=2;i<sessions.length;i++){
  const previousDate=sessions[i-2],date=sessions[i-1],day=sessions[i];
  const x=a.get(previousDate),y=a.get(date);
  if(!x||!y||x!==b.get(previousDate)||y!==b.get(date)||Date.parse(day)-Date.parse(previousDate)>7*86400000)continue;
  // B151 and B160 differ by 26 points on 24 Dec. Only accept a direction
  // unchanged over that entire discrepancy. Never pass through a price.
  if([previousDate,date].includes('2026-12-24')&&Math.abs(y-x)<=26)continue;
  pairs.set(day,{previousDate,date,source:'Yahoo Finance NQ=F · 두 재게시본',estimated:true,signs:[Math.sign(y-x)]});
 }
 return day=>pairs.get(day);
}

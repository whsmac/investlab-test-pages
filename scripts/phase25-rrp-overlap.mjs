// Offline definition check only. Never substitute Wednesday balances for daily awards.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {PUBLIC_SCALAR_HISTORY} from '../src/market/phase15-public-scalar-history.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

export function rrpOverlap(csv,awards){
 const [header,...lines]=csv.trim().split(/\r?\n/);
 if(header!=='series_id,date,value'||!lines.length)throw Error('잔액 자료 확인');
 const saved=new Map();
 for(const r of awards){
  if(!validDay(r.date)||saved.has(r.date)||r.estimated!==false||!Number.isFinite(r.value)||r.value<0||
     r.sourceUrl!=='https://fred.stlouisfed.org/series/RRPONTSYD')throw Error('1.5 낙찰액 확인');
  saved.set(r.date,r.value);
 }
 const differences=[];
 let prior,matched=0,equal=0,pairs=0,same=0,from;
 for(const row of lines){
  const [series,date,raw,...extra]=row.split(','),value=Number(raw);
  if(series!=='WLRRAOL'||extra.length||!validDay(date)||new Date(date).getUTCDay()!==3||
     prior?.date>=date||!raw?.trim()||!Number.isFinite(value)||value<0)throw Error('수요일 잔액 확인');
  from??=date;
  const award=saved.get(date);
  if(award!==undefined){
   matched++;
   equal+=Number(award===value);
   if(award!==value)differences.push({date,delta:value-award});
   if(prior?.award!==undefined&&Date.parse(date)-Date.parse(prior.date)===7*86400000){
    pairs++;
    same+=Number(Math.sign(value-prior.value)===Math.sign(award-prior.award));
   }
  }
  prior={date,value,award};
 }
 return {from,through:prior.date,n:lines.length,matched,equal,pairs,same,differences};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const input=PUBLIC_SCALAR_HISTORY.on_rrp;
 if(input.unit!=='USD 백만')throw Error('낙찰액 단위 확인');
 const dir=process.argv[2];
 const read=name=>readFileSync(dir+'/'+name+'.csv','utf8').trim().split(/\r?\n/);
 const [header,...rows]=read('long');
 if(header!=='date,value')throw Error('재게시 열 확인');
 const series=new Map(rows.map(row=>row.split(',')));
 const second=read('others');
 rrpOverlap(second.join('\n'),input.rows);
 for(const line of second.slice(1)){
  const [,day,raw]=line.split(',');
  if(Number(series.get(day))!==Number(raw))throw Error('재게시 자료 불일치 '+day);
 }
 const stats=rrpOverlap(['series_id,date,value',...rows.map(row=>'WLRRAOL,'+row)].join('\n'),input.rows);
 console.log('export const rrpReview='+JSON.stringify({...stats,crossChecked:second.length-1})+';');
}

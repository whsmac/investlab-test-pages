import {readFileSync} from 'node:fs';
import {validDay} from '../src/market/phase15-model.mjs';

// Approximate the active series by its March/September window. Compare
// consecutive index sessions only, never a price across a contract roll.
export function creditPairs(sessions,quotes,kind){
 const pairs=new Map();
 if(!['ig','hy'].includes(kind))throw Error('CDX 유형 확인');
 for(let i=2;i<sessions.length;i++){
  const [previousDate,date,published]=sessions.slice(i-2,i+1);
  const a=quotes.get(previousDate),b=quotes.get(date);
  if(!a||!b||a.series!==b.series||published<=date||date<=previousDate)continue;
  if([a,b].some(x=>!Number.isFinite(x.value)||x.value<=0||!Number.isInteger(x.series)))throw Error('CDX 호가 확인');
  const source=kind==='ig'?'DROP · CDX.NA.IG 5Y QuotedSpread':'Markit 재게시 · CDX.NA.HY 5Y PX_MID 가격';
  pairs.set(published,{previousDate,date,published,source,estimated:true,series:b.series,
   signs:[Math.sign(b.value-a.value)]});
 }
 return pairs;
}

export function creditArchive(dir,sessions){
 const read=name=>readFileSync(dir+'/'+name,'utf8').trim().split(/\r?\n/).map(line=>line.split(','));
 const ig=new Map(),hy=new Map();
 function add(target,series,date,value){
  if(!validDay(date)||!Number.isFinite(value)||value<=0)throw Error('CDX 자료 형식 확인');
  const year=2003+Math.floor(series/2);
  const start=year+(series%2?'-09-20':'-03-20');
  const end=series%2?(year+1)+'-03-20':year+'-09-20';
  if(date<start||date>=end)return;
  if(target.has(date))throw Error('CDX 날짜 중복');
  target.set(date,{series,value});
 }
 for(let s=15;s<=26;s++){
  const csv=read('CDXNAIGS'+s+'5YReconstitutor.csv');
  if(csv.shift().slice(-2).join()!=='CreditIndexName,QuotedSpread')throw Error('IG 열 확인');
  for(const row of csv){
   if(row.at(-2)!=='CDX.NA.IG.S'+s+'.5Y')throw Error('IG 계약 확인');
   const [day,month,year]=row[0].split('-');
   const m='JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').indexOf(month)+1;
   add(ig,s,year+'-'+String(m).padStart(2,'0')+'-'+day,+row.at(-1));
  }
 }
 const [names,types,header,...rows]=read('cdx%20price.csv');
 const [codes,contracts]=read('cdx%20info.csv');
 for(let i=1;i<=4;i++){
  const s=35-i;
  if(names[i]!=='CDX HY CDSI S'+s+' 5Y PRC Corp'||codes[i]!==names[i]||
    !contracts[i].startsWith('MARKIT CDX.NA.HY.'+s+' ')||types[i]!=='PX_MID'||header[0]!=='date')throw Error('HY 가격 열 확인');
  for(const row of rows)if(row[i])add(hy,s,row[0],+row[i]);
 }
 return {cdx_ig:creditPairs(sessions,ig,'ig'),cdx_hy:creditPairs(sessions,hy,'hy')};
}

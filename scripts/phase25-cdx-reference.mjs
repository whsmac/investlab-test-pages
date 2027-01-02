// Generic 5Y history does not identify the contract or roll time.
// Only compare the signs on existing, same-contract observations.
import {readFileSync} from 'node:fs';
import {validDay} from '../src/market/phase15-model.mjs';
import {creditArchive} from './phase25-cdx-history.mjs';
import {loadArchive} from './phase25-archive.mjs';
import {pathToFileURL} from 'node:url';

export function compareGeneric(csv,contracts){
 const [header,...lines]=csv.trim().split(/\r?\n/);
 if(header.split(',').slice(9,11).join()!=='CDX IG CDSI GEN 5Y,CDX HY CDSI GEN 5Y PRC')throw Error('CDX 5Y 열 확인');
 const series={cdx_ig:new Map(),cdx_hy:new Map()};
 let previous='';
 for(const line of lines){
  const cells=line.split(',');
  const [month,day,year]=cells[0].split('/');
  const date=year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');
  if(!validDay(date)||date<=previous||cells.length!==header.split(',').length)throw Error('거래일·열 확인');
  previous=date;
  for(const [id,i] of [['cdx_ig',9],['cdx_hy',10]]){
   if(!cells[i])continue;
   const value=Number(cells[i]);
   if(!Number.isFinite(value)||value<=0)throw Error('CDX 값 확인');
   series[id].set(date,value);
  }
 }
 return Object.fromEntries(Object.entries(series).map(([id,quotes])=>{
  const dates=[...quotes.keys()];
  let n=0,same=0;
  for(const pair of contracts[id].values()){
   if(!quotes.has(pair.previousDate)||!quotes.has(pair.date))continue;
   n++;
   if(Math.sign(quotes.get(pair.date)-quotes.get(pair.previousDate))===pair.signs[0])same++;
  }
  return [id,{from:dates[0],through:dates.at(-1),days:dates.length,n,same}];
 }));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const dir=process.argv[3],{extended}=await loadArchive(process.argv[2],dir);
 const result=compareGeneric(readFileSync(dir+'/cdx275/alternatives.csv','utf8'),creditArchive(dir+'/cdx268',[...extended.SPX.keys()]));
 console.log('export const cdxReference='+JSON.stringify(result,null,1)+';');
}

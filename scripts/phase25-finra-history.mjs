// Personal diagnostic only. Never substitute quarterly Z.1 for monthly FINRA.
import {FINRA_REFERENCE} from '../src/market/phase15-finra-reference.mjs';
import {readFileSync} from 'node:fs';

function read(text,column){
 const values=new Map();
 for(const line of text.trim().split(/\r?\n/).slice(1)){
  const cells=line.split(',');
  const month=column===2&&cells[0].endsWith('-01')?cells[0].slice(0,7):cells[0];
  const value=Number(cells[column]);
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)||!Number.isSafeInteger(value)||value<=0||values.has(month))
   throw Error('FINRA 월·백만 달러 단위 확인');
  values.set(month,value);
 }
 return values;
}
export function finraRows(dir){
 const load=name=>readFileSync(dir+'/finra-246/'+name+'.csv','utf8');
 return joinedFinra(load('ndxbots'),load('stock-index-engine'));
}
export function joinedFinra(first,second){
 const a=read(first,1),b=read(second,2);
 const official=new Map(FINRA_REFERENCE.rows);
 const start=FINRA_REFERENCE.rows.at(-1)[0];
 const levels=new Map(official);
 for(const source of [a,b]){
  let overlap=0;
  for(const [month,value] of official)if(source.has(month)){
   if(source.get(month)!==value)throw Error('FINRA 1.5 대조 불일치 '+month);
   overlap++;
  }
  if(!overlap)throw Error('FINRA 1.5 연결 월 없음');
 }
 for(const [month,value] of a)if(month<start&&b.get(month)===value)levels.set(month,value);
 return [...levels].sort().map(([month,value])=>{
  const [y,m]=month.split('-').map(Number);
  const end=offset=>new Date(Date.UTC(y,m+offset,0)).toISOString().slice(0,10);
  // For November the archived article provides an earlier public observation.
  const cutoff=month==='2026-11'?FINRA_REFERENCE.corroboration.publishedOn:end(1);
  return [end(0),cutoff,String(value)];
 });
}

import {readFileSync} from 'node:fs';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
export async function loadArchive(snapshot,dir){
const {indices,items}=await publishedSnapshot(snapshot,new Date(),new Map());
function read(name){
 const rows=new Map();
 let last='';
 for(const line of readFileSync(dir+'/'+name+'.csv','utf8').trim().split(/\r?\n/)){
  const [d,v,...extra]=line.split(',');
  if(!validDay(d)||d<=last||extra.length||!Number.isFinite(+v)||+v<=0)throw Error('일별 지수 자료 확인 '+d);
  rows.set(d,+v); last=d;
 }
 return rows;
}
const earlier={NDX:read('ndx-full-before'),SPX:read('spx-before')};
const check=read('ndx-before');
const dates=[...read('vix-daily-reported').keys()].filter(d=>d>='2010-01-04'&&d<='2021-12-31');
if(dates.length!==3021||Object.values(earlier).some(m=>m.size!==dates.length||dates.some(d=>!m.has(d))))throw Error('지수 거래일 불일치');
// NASDAQ100 public archive corroborates the missing date and three disputed closes.
const exceptions=read('ndx-crosscheck');
for(const [day,close] of earlier.NDX){
 const other=exceptions.get(day)??check.get(day);
 if(!other||Math.abs(close-other)>.006)throw Error('NDX 대조 필요 '+day);
}
const extended={};
for(const symbol of ['NDX','SPX']){
 const before=read(symbol.toLowerCase()+'-early');
 if(before.size!==2516||before.get('2010-01-04')!==earlier[symbol].get('2010-01-04'))throw Error('장기 시계열 연결 확인');
 const initial=read(symbol.toLowerCase()+'-1990');
 if(initial.size!==2529||initial.get('2000-01-03')!==before.get('2000-01-03'))throw Error('1990년대 연결 확인');
 extended[symbol]=new Map([...initial,...before,...earlier[symbol]]);
}
if([...extended.NDX].some(([day])=>!extended.SPX.has(day)))throw Error('과거 지수 거래일 확인');
const histories=new Map();
for(const [symbol,recent] of indices){
 const past=earlier[symbol];
 if(recent[0].date!=='2021-12-30'||recent.slice(0,2).some(r=>Math.abs(past.get(r.date)-r.close)>.006)||
    recent.some(r=>r.breakBefore))throw Error('1.5 연결 확인 필요');
 const rows=[...past].filter(([date])=>date<recent[0].date).map(([date,close])=>({date,close})).concat(recent);
 const prefix=[...extended[symbol]].filter(([date])=>date<rows[0].date).map(([date,close])=>({date,close}));
 histories.set(symbol,{recent,rows,prefix});
}
return {histories,items,extended};
}

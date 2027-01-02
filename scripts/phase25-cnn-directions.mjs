import {isKnownIndexSession,nextIndexSession} from '../src/phase25/index-sessions.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {readFileSync} from 'node:fs';

// Three reposts can share an upstream feed. Agreement is not proof of a vintage.
// Stop before the Benzinga overlap as a block, never select individual winners.
export function agreedCnn(csv,ohlc,timed){
 function quotes(text,header,decode){
  const values=new Map();
  for(const line of text.trim().split(/\r?\n/).slice(header)){
   const [date,value]=decode(line.split(','));
   if(!validDay(date)||!value?.trim()||!(+value>=0&&+value<=100))throw Error('CNN 날짜·점수 확인 '+date);
   if(date<'2021-02-01'||date>='2026-06-03'||!isKnownIndexSession(date))continue;
   values.set(date,values.has(date)&&values.get(date)!==+value?null:+value);
  }
  return values;
 }
 const a=quotes(csv,1,([d,v])=>[d,v]);
 const b=quotes(ohlc,0,([d,,,,c])=>[d.replace(/^(\d{4})(\d\d)(\d\d)T$/,'$1-$2-$3'),c]);
 const c=quotes(timed,1,([d,,v])=>[d,v]);
 const agreed=new Map(),pairs=new Map();
 for(const [date,value] of a){
  if(value!==null&&value===b.get(date)&&c.get(date)!=null&&Math.abs(c.get(date)-value)<=0.00000051)
   agreed.set(date,value);
 }
 for(const [previousDate,prior] of agreed){
  const date=nextIndexSession(previousDate),value=agreed.get(date);
  if(value==null)continue;
  const published=nextIndexSession(date);
  if(!published||published>='2026-06-03')continue;
  const sign=Math.sign(value-prior);
  if(sign!==Math.sign(c.get(date)-c.get(previousDate)))continue;
  pairs.set(published,{date,previousDate,published,source:'CNN 주식 심리 · 재게시 3종 · 전 거래일 방향 추정',
   estimated:true,signs:[sign]});
 }
 if(!pairs.size)throw Error('CNN 대조 구간 없음');
 return {matched:agreed.size,pairs};
}
export function archivedCnn(dir){
 return agreedCnn(...['cnn-247','cnn263b','cnn263c'].map(name=>readFileSync(dir+'/'+name+'.csv','utf8')));
}

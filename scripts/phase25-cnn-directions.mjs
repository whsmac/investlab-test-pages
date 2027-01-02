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

// Earlier integer reposts are a separate edition. Use actual archived index
// sessions, without projecting the modern exchange calendar into the past.
export function earlyCnn(dir,days){
 function read(name,decode){
  const map=new Map();
  for(const row of readFileSync(dir+'/'+name+'.csv','utf8').trim().split(/\r?\n/)){
   const [date,value]=decode(row.split(','));
   if(!date||date<'2011-01-03'||date>'2020-09-18')continue;
   if(!validDay(date)||!value?.trim()||!(+value>=0&&+value<=100))throw Error('과거 심리 자료 확인 '+name);
   map.set(date,map.has(date)&&map.get(date)!==+value?null:+value);
  }
  return map;
 }
 function us([date,value]){
  if(!date.includes('/'))return [];
  const [m,d,y]=date.split('/');
  return [y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0'),value];
 }
 const first=read('cnn316/hackingthemarkets',us);
 const rest=[read('cnn263',x=>x),read('cnn263b',([d,,,,v])=>[d.replace(/^(\d{4})(\d\d)(\d\d)T$/,'$1-$2-$3'),v]),
  read('cnn316/openstockalert',us),read('cnn316/archive_org',x=>x)];
 const values=new Map(),pairs=new Map();
 let conflicts=0;
 for(const date of days){
  const value=first.get(date);
  if(value==null||!rest[0].has(date)||!rest[1].has(date))continue;
  if(rest.some(m=>m.has(date)&&m.get(date)!==value)){conflicts++;continue;}
  values.set(date,value);
 }
 for(let i=2;i<days.length;i++){
  const previousDate=days[i-2],date=days[i-1],published=days[i];
  if(!values.has(date)||!values.has(previousDate))continue;
  pairs.set(published,{date,previousDate,published,source:'CNN 정수 재게시 · 과거판 전 거래일 방향 추정',
   estimated:true,signs:[Math.sign(values.get(date)-values.get(previousDate))]});
 }
 if(!pairs.size)throw Error('과거 심리 연결 확인');
 return {matched:values.size,conflicts,pairs};
}

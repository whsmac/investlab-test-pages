import {validDay} from '../src/market/phase15-model.mjs';

// Retrospective SPX only. A PRE system timestamp is not proof of first release.
// Stop at the next weekly cutoff even if that report has no usable timestamp.
export function esPairs(rows){
 const pairs=new Map(),day=86400000;
 for(const [i,r] of rows.entries()){
  if(!validDay(r.date)||!Number.isSafeInteger(r.net)||(i&&rows[i-1].date>=r.date))throw Error('ES 관측 순서·순계약 확인');
  if(!r.updated)continue;
  const date=r.date,published=r.updated.slice(0,10),lag=(Date.parse(published)-Date.parse(date))/day;
  if(!validDay(published)||!r.updated.endsWith('Z')||!Number.isFinite(Date.parse(r.updated))||!(lag>=2&&lag<=7))throw Error('ES 갱신일 확인');
  const prev=rows[i-1];
  if(!prev?.updated||prev.updated>=r.updated||Date.parse(date)-Date.parse(prev.date)!==7*day)continue;
  const next=rows[i+1];
  const end=Math.min(Date.parse(date)+10*day,next?Date.parse(next.date)+3*day:Infinity,
   next?.updated?Date.parse(next.updated.slice(0,10)):Infinity);
  for(let t=Date.parse(published)+day;t<=end;t+=day){
   const key=new Date(t).toISOString().slice(0,10);
   if(pairs.has(key))throw Error('ES 적용 구간 중복');
   pairs.set(key,{date,previousDate:prev.date,published,estimated:true,source:'CFTC TFF ES 13874A · PRE 갱신일 기준 추정',
    unit:'계약',fields:[r.net],signs:[Math.sign(r.net-prev.net)]});
  }
 }
 return date=>pairs.get(date);
}

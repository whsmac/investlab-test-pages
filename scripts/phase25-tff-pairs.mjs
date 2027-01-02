import {validDay} from '../src/market/phase15-model.mjs';

// Retrospective only. A PRE system timestamp is not proof of first release.
// Stop at the next weekly cutoff even if that report has no usable timestamp.
export function esPairs(rows){return weeklyNet(rows,'ES 13874A');}
export function nqPairs(data){
 if(data.contract!=='209742'||data.firstPublished!==null||data.rows.some(r=>r.date>'2026-11-24'))throw Error('NQ 단일 계약 범위 확인');
 return weeklyNet(data.rows,'NQ 209742 · 공통 시각 대안');
}
function weeklyNet(rows,contract){
 const pairs=new Map(),day=86400000;
 for(const [i,r] of rows.entries()){
  if(!validDay(r.date)||!Number.isSafeInteger(r.net)||(i&&rows[i-1].date>=r.date))throw Error(contract+' 관측 순서·순계약 확인');
  if(!r.updated)continue;
  const date=r.date,published=r.updated.slice(0,10),lag=(Date.parse(published)-Date.parse(date))/day;
  if(!validDay(published)||!r.updated.endsWith('Z')||!Number.isFinite(Date.parse(r.updated))||!(lag>=2&&lag<=7))throw Error(contract+' 갱신일 확인');
  const prev=rows[i-1];
  if(!prev?.updated||prev.updated>=r.updated||Date.parse(date)-Date.parse(prev.date)!==7*day)continue;
  const next=rows[i+1];
  const end=Math.min(Date.parse(date)+10*day,next?Date.parse(next.date)+3*day:Infinity,
   next?.updated?Date.parse(next.updated.slice(0,10)):Infinity);
  for(let t=Date.parse(published)+day;t<=end;t+=day){
   const key=new Date(t).toISOString().slice(0,10);
   if(pairs.has(key))throw Error(contract+' 적용 구간 중복');
   pairs.set(key,{date,previousDate:prev.date,published,estimated:true,source:'CFTC TFF '+contract+' · PRE 갱신일 기준 추정',
    unit:'계약',fields:[r.net],signs:[Math.sign(r.net-prev.net)]});
  }
 }
 return date=>pairs.get(date);
}

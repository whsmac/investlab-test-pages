import {el,fold,fmt,select} from './ui.mjs';
import {trackerDefinitions} from './tracker-model.mjs';

const names=new Map(trackerDefinitions.map(v=>[v.id,v.label]));
const horizons=[1,5,10];
// Report only observed sessions through the issue's base close. Never feed
// these post-release returns into weights or count them as issued forecasts.
export function releaseOutcomes(sessions,history,asOf){
 const rows=history.filter(r=>r.date<=asOf);
 if(!Array.isArray(sessions)||rows.at(-1)?.date!==asOf)return [];
 const results=[];
 for(const day of sessions){
  if(!Array.isArray(day?.events)||![-1,0,1].includes(day.direction))continue;
  const i=rows.findIndex(r=>r.date===day.date);
  if(i<1||rows[i-1].date!==day.previous)continue;
  const base=rows[i].close;
  if(!Number.isFinite(base)||base<=0)continue;
  const outcomes=[];
  for(let j=1;j<=10&&i+j<rows.length;j++){
   const end=rows[i+j],gap=Date.parse(end.date)-Date.parse(rows[i+j-1].date);
   if(!(gap>0&&gap<=4*86400000)||end.breakBefore||!Number.isFinite(end.close)||end.close<=0)break;
   if(horizons.includes(j))outcomes.push({session:j,date:end.date,close:end.close,change:(end.close/base-1)*100});
  }
  const ids=[...new Set(day.events.flatMap(e=>e?.ids??[]))].filter(id=>names.has(id));
  if(ids.length)results.push({date:day.date,base,ids,direction:day.direction,outcomes});
 }
 return results;
}
// Compare only identical sequences of closes, including the preceding session.
// A missing intervening close cannot be bridged by a matching end date.
export function pairedReleases(sessions,history,peer,asOf){
 const primary=releaseOutcomes(sessions,history,asOf);
 if(!peer?.length)return primary;
 const other=new Map(releaseOutcomes(sessions,peer,asOf).map(d=>[d.date,d]));
 const dates=rows=>new Map(rows.map((r,i)=>[r.date,i]));
 const left=dates(history),right=dates(peer);
 if(left.size!==history.length||right.size!==peer.length)return primary;
 for(const d of primary){
  const second=other.get(d.date);
  if(!second)continue;
  const i=left.get(d.date),k=right.get(d.date);
  for(const v of d.outcomes){
   const match=second.outcomes.find(r=>r.session===v.session&&r.date===v.date);
   if(!match||history.slice(i,i+v.session+1).some((r,j)=>peer[k+j]?.date!==r.date))break;
   v.peerChange=match.change;
   v.spread=v.change-match.change;
  }
 }
 return primary;
}
export function outcomePanel(parent,record,history,peer){
 if(!record.events?.breadth)return;
 const data=pairedReleases(record.events.sessions,history,peer,record.date);
 if(!data.length)return;
 const panel=fold(parent,'제안 · 발표 이후 실제 지수 등락');
 el(panel,'small','Yahoo Finance 보고 종가 · '+record.date+'까지의 과거 관측입니다. 발표 대응일 종가를 기준으로 계산하며 전망 적중률에 포함하지 않습니다. 같은 거래일 발표는 한 번만 셉니다.');
 const horizon=select(panel,'발표 대응일 이후',Object.fromEntries(horizons.map(n=>[n,n+'거래일'])));
 const details=el(panel,'div');
 function draw(){
  details.replaceChildren();
  const pairs=data.map(d=>[d,d.outcomes.find(v=>v.session===+horizon.value)]);
  el(details,'p','종가 확인 '+pairs.filter(([,v])=>v).length+'/'+data.length+'일');
  const paired=pairs.filter(([,v])=>Number.isFinite(v?.spread));
  const other=record.symbol==='NDX'?'S&P 500':'나스닥100';
  el(details,'small','제안 v38 · '+other+'과 거래일 일치 '+paired.length+'일 · 선택 지수 수익률에서 비교 지수 수익률을 뺀 차이입니다.');
  for(const [d,v] of pairs){
   el(details,'p',d.ids.map(id=>names.get(id)).join(' · ')+' · 당시 '+['하락','중립','상승'][d.direction+1]+' 가정');
   el(details,'small',d.date+' '+fmt(d.base)+' → '+(v?v.date+' '+fmt(v.close)+' ('+fmt(v.change)+'%)':'기준일 내 연속 종가 부족'));
   if(Number.isFinite(v?.spread))el(details,'small',other+' '+fmt(v.peerChange)+'% · 차이 '+fmt(v.spread)+'%p');
  }
 }
 horizon.onchange=draw;draw();
}

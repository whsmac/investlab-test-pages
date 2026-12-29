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
export function outcomePanel(parent,record,history){
 if(!record.events?.breadth)return;
 const data=releaseOutcomes(record.events.sessions,history,record.date);
 if(!data.length)return;
 const panel=fold(parent,'제안 · 발표 이후 실제 지수 등락');
 el(panel,'small','Yahoo Finance 보고 종가 · '+record.date+'까지의 과거 관측입니다. 발표 대응일 종가를 기준으로 계산하며 전망 적중률에 포함하지 않습니다. 같은 거래일 발표는 한 번만 셉니다.');
 const horizon=select(panel,'발표 대응일 이후',Object.fromEntries(horizons.map(n=>[n,n+'거래일'])));
 const details=el(panel,'div');
 function draw(){
  details.replaceChildren();
  const pairs=data.map(d=>[d,d.outcomes.find(v=>v.session===+horizon.value)]);
  el(details,'p','종가 확인 '+pairs.filter(([,v])=>v).length+'/'+data.length+'일');
  for(const [d,v] of pairs){
   el(details,'p',d.ids.map(id=>names.get(id)).join(' · ')+' · 당시 '+['하락','중립','상승'][d.direction+1]+' 가정');
   el(details,'small',d.date+' '+fmt(d.base)+' → '+(v?v.date+' '+fmt(v.close)+' ('+fmt(v.change)+'%)':'기준일 내 연속 종가 부족'));
  }
 }
 horizon.onchange=draw;draw();
}

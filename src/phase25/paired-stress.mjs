import {releaseRisk} from './release-risk.mjs';
import {closingIntervals} from './held-alignment.mjs';

// Today's two observed scales are retrospective scenarios, never historical
// signals. A breach requires both indices to cross on the same trading day.
export function pairedStress(indices,symbol,cases,coverage){
 if(!['NDX','SPX'].includes(symbol)||!cases?.length||cases.length!==coverage?.weights?.length)return null;
 const market=closingIntervals(indices),rows=indices.get(symbol);
 if(!market||rows.length<31)return null;
 const risk=releaseRisk(coverage.events,market.asOf,rows.at(-1).close);
 if(!risk||[risk.event,risk.control].some(s=>s.slice(0,2).some(v=>!Number.isFinite(v)||v<=0)))return null;
 const pos=new Map(rows.map((r,i)=>[r.date,i]));
 const [main,peer]=symbol==='NDX'?['ndx','spx']:['spx','ndx'];
 const used=new Set(),paths=[];
 for(const [i,c] of cases.entries()){
  const start=pos.get(c.end),end=pos.get(c.outcomeEnd),weight=coverage.weights[i];
  if(end-start!==10||end>=rows.length-20||!Number.isFinite(weight)||weight<=0||c.futurePathPct?.length!==10)return null;
  const base=market.prices.get(c.end);
  if(!base)return null;
  let prev=base;
  const days=[];
  for(let j=start+1;j<=end;j++){
   const date=rows[j].date,b=market.prices.get(date);
   if(!b||b.block!==base.block||used.has(date)||b.previous!==rows[j-1].date)return null;
   used.add(date);
   const cumulative=100*(b[main]/base[main]-1);
   const recorded=c.futurePathPct[j-start-1];
   if(!Number.isFinite(recorded)||Math.abs(cumulative-recorded)>1e-7)return null;
   days.push({ndx:b.ndx,spx:b.spx,own:100*(b[main]/prev[main]-1),other:100*(b[peer]/prev[peer]-1),cumulative});
   prev=b;
  }
  paths.push({weight,days,base});
 }
 if(paths.length<3)return null;
 const total=paths.reduce((s,p)=>s+p.weight,0);
 function study([own,other]){
  const hits=paths.map(p=>p.days.findIndex(d=>d.own<=-own&&d.other<=-other));
  const horizons=[1,5,10].map(session=>{
   const subset=paths.filter((_,i)=>hits[i]>=0&&hits[i]<session);
   const weight=subset.reduce((s,p)=>s+p.weight,0);
   const estimate=subset.length<3?null:subset.reduce((s,p)=>s+p.weight*p.days[session-1].cumulative,0)/weight;
   return {session,count:subset.length,share:weight/total,estimate};
  });
  // Give every first breach five complete subsequent sessions. Do not
  // reclassify a late hit as a failed recovery or count repeat hits.
  const recovery={eligible:0,recovered:0,late:0,weight:null};
  let eligible=0,recovered=0;
  hits.forEach((at,i)=>{
   if(at<0)return;
   if(at>4){recovery.late++;return;}
   const {days,weight,base}=paths[i],before=at?days[at-1]:base;
   eligible+=weight;recovery.eligible++;
   if(days.slice(at+1,at+6).some(d=>d.ndx>=before.ndx&&d.spx>=before.spx)){
    recovered+=weight;recovery.recovered++;
   }
  });
  if(recovery.eligible>=3)recovery.weight=recovered/eligible;
  return {own,other,horizons,recovery};
 }
 return {asOf:market.asOf,symbol,count:paths.length,event:study(risk.event),control:study(risk.control)};
}

export function pairedText(r){
 const lines=[r.asOf+' 기준 · Yahoo Finance 보고 종가 · '+r.symbol+' 유사 사례 '+r.count+'개 · 현재 기준을 과거에 적용한 사후 추정입니다.',
  '각 사례 이후 두 지수가 같은 날 각자의 하루 절대 등락률 중앙값 이상 하락하면 한 번만 셉니다. 비중은 기존 사례 가중치 기준이며 발생 확률이 아닙니다.'];
 for(const [name,arm] of [['발표 대응일',r.event],['비교일',r.control]]){
  lines.push(name+' 기준 · '+r.symbol+' '+arm.own.toFixed(3)+'% · '+(r.symbol==='NDX'?'SPX':'NDX')+' '+arm.other.toFixed(3)+'%');
  for(const h of arm.horizons)lines.push('+'+h.session+'거래일까지 동반 하락 '+h.count+'개 · 비중 '+(100*h.share).toFixed(1)+'% · 해당 사례의 기준일부터 누적 가중 수익률 '+(h.estimate===null?'3개 미만 보류':h.estimate.toFixed(2)+'%'));
  const a=arm.recovery;
  lines.push('제안 v108 · 첫 동반 하락 직전 종가를 이후 5거래일 내 같은 날 두 지수 모두 회복 '+a.recovered+'/'+a.eligible+'개 · '+(a.weight===null?'가중 비중 보류':'가중 비중 '+(100*a.weight).toFixed(1)+'%')+' · 후속 기간 부족 '+a.late+'개 제외');
 }
 return lines;
}

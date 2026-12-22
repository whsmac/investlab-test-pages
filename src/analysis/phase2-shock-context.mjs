// Reuse the validated case packet. Each historical and comparison cutoff is the end of D-1 UTC.
import {eventRiskCheckpointScope} from './phase2-event-risk-study.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {compareStructuralPeriods,structuralPace} from './phase2-structural-period-compare.mjs';
import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';

export function shockContext(packet,result){
 const ids=new Set(packet.rules.map(r=>r.indicatorId));
 const eligible=new Set(CORE_INDICATORS.filter(i=>ids.has(i.id)&&i.domainId!=='R03').map(i=>i.id));
 const bindings=packet.risk.bindings.filter(b=>eligible.has(b.seriesId));
 const records=packet.risk.records.filter(r=>eligible.has(r.seriesId));
 const riskAt=date=>{
  const end=eventRiskCheckpointScope(date).find(c=>c.label==='D-1');
  if(!end?.inScope||!bindings.length)return new Map();
  const {asOf}=end;
  const [current]=buildRiskTimeline(records,{checkpoints:[{label:'D-1',asOf}],bindings}).snapshots;
  const periods=compareStructuralPeriods({asOf,records,bindings},current);
  return new Map(structuralPace(periods).map(row=>[row.id,row]));
 };
 const now=riskAt(result.comparisonDate);
 return result.cases.map(c=>{
  const past=now.size?riskAt(c.date):new Map();
  const paired=[];
  for(const [id,first] of past){
   const second=now.get(id);
   if(!second||first.unit!==second.unit)continue;
   for(const [key,period] of [['recent','3개월'],['prior','직전 3개월'],['early','12~6개월 전']]){
    const a=first[key],b=second[key];
    if(!a||!b||a.to>=b.from)continue;
    paired.push({id,label:first.label,unit:first.unit,period,past:a,current:b,
     sameDirection:Math.sign(a.speed)===Math.sign(b.speed)});
   }
  }
  const prices=c.pricePathComparison.map(x=>{
   const ready=x.status==='complete'&&!x.overlap;
   return {window:x.window,status:x.overlap?'overlap':x.status,
    pastReturn:ready?x.historical.returnPct:null,currentReturn:ready?x.current.returnPct:null,
    pastDrawdown:ready?x.historical.maxDrawdownPct:null,currentDrawdown:ready?x.current.maxDrawdownPct:null,
    gap:ready?x.meanAbsoluteGapPct:null};
  });
  return {id:c.id,date:c.date,paired,prices};
 });
}

// Use only D-1 snapshots. Streak spans describe observations, not continuous
// market conditions. Never rank adverse risk by the sign of a raw series.
const dayMs=86400000;
function span(rule){
 const p=rule?.points.find(x=>x.days===1);
 if(!p||p.state==='unknown'||!p.sourceId||!p.unit||!p.observationDate||
    !Number.isInteger(p.streakDays)||p.streakDays<=0||!Number.isFinite(p.rate))return null;
 const start=new Date(Date.parse(p.observationDate)-p.streakDays*dayMs).toISOString().slice(0,10);
 return {start,end:p.observationDate,days:p.streakDays,direction:p.direction,rate:p.rate,
  matches:p.state==='match',source:p.sourceId,unit:p.unit,ref:p.evidenceRef};
}
function common(a,b){
 const start=a.start>b.start?a.start:b.start;
 const end=a.end<b.end?a.end:b.end;
 return {days:Math.max(0,(Date.parse(end)-Date.parse(start))/dayMs),
  shared:a.source===b.source||!!(a.ref&&a.ref===b.ref)};
}
function display({start,end,days,direction,rate,matches}){
 return {start,end,days,direction,rate,matches};
}
export function shockPersistence(past,current){
 const rows=[],eligible=[],excluded={missing:0,overlap:0,flatRule:0};
 const previous=new Map(past.map(r=>[r.indicatorId,r]));
 for(const rule of current){
  const {indicatorId:id,domainId,label,direction}=rule;
  if(domainId==='R03')continue;
  if(direction==='unchanged'){excluded.flatRule++;continue;}
  const old=previous.get(id),a=span(old),b=span(rule);
  if(!a||!b||old.direction!==direction||a.unit!==b.unit||a.source!==b.source){excluded.missing++;continue;}
  if(a.end>=b.start){excluded.overlap++;continue;}
  const row={id,domainId,label,domain:RISK_DOMAINS.find(d=>d.id===domainId).label,unit:a.unit,
   direction,past:display(a),current:display(b),both:a.matches&&b.matches};
  rows.push(row);
  if(row.both)eligible.push({row,a,b});
 }
 rows.sort((x,y)=>Number(y.both)-Number(x.both)||Number(y.current.matches)-Number(x.current.matches)||
  y.current.days-x.current.days||x.id.localeCompare(y.id));
 const peers=[];
 let sharedWindow=0;
 for(const [i,x] of eligible.entries())for(const y of eligible.slice(i+1)){
  if(x.row.domainId===y.row.domainId)continue;
  if(x.a.end>=y.b.start||y.a.end>=x.b.start){sharedWindow++;continue;}
  const a=common(x.a,y.a),b=common(x.b,y.b);
  peers.push({left:x.row.label,right:y.row.label,pastDays:a.days,currentDays:b.days,shared:a.shared||b.shared});
 }
 return {rows,peers,sharedWindow,excluded};
}

// Rank only pre-anchor observations. Follow-up availability and losses cannot
// break a tie or change the order. Deduplication belongs to the separate audit.
export function shockAnalogues(result){
 return [20,60].map(window=>{
  const candidates=[];
  let missing=0,overlap=0;
  for(const c of result.cases){
   const p=c.pricePathComparison.find(x=>x.window===window);
   if(p?.status!=='complete'||!Number.isFinite(p.meanAbsoluteGapPct)){missing++;continue;}
   if(p.overlap||c.date>=p.current.startDate){overlap++;continue;}
   candidates.push({id:c.id,date:c.date,start:p.historical.startDate,end:p.historical.endDate,
    currentStart:p.current.startDate,currentEnd:p.current.endDate,gap:p.meanAbsoluteGapPct,
    sameSteps:p.sameSteps,totalSteps:p.totalSteps});
  }
  candidates.sort((a,b)=>a.gap-b.gap||a.date.localeCompare(b.date));
  const selected=[];
  const audit=candidates.map(x=>{
   const c=result.cases.find(r=>r.id===x.id);
   if(c.outcomeStatus!=='complete'||!c.endDate)return {id:x.id,status:'missing'};
   if(c.endDate>=x.currentStart)return {id:x.id,status:'current-overlap'};
   const earlier=selected.find(a=>a.start<=c.endDate&&x.start<=a.end);
   if(earlier)return {id:x.id,status:'duplicate',withId:earlier.id};
   selected.push({id:x.id,start:x.start,end:c.endDate});
   return {id:x.id,status:'included',end:c.endDate,min:c.minReturnPct,hit:c.outcome==='event',first:c.firstBreachDate};
  });
  return {window,missing,overlap,candidates,audit,included:selected.length,
   reached:audit.filter(x=>x.hit).length,probability:null,modelEligible:false};
 });
}

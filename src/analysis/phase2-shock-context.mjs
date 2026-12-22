// Reuse the validated case packet. Each historical and comparison cutoff is the end of D-1 UTC.
import {eventRiskCheckpointScope} from './phase2-event-risk-study.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {compareStructuralPeriods,structuralPace} from './phase2-structural-period-compare.mjs';
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';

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

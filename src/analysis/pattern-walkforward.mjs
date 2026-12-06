import {analyzeHistoricalPatterns} from './historical-patterns.mjs';
const round=x=>Math.round(x*1e6)/1e6;
const pct=(a,b)=>100*(b/a-1);
export function walkForward(rows,{priceBasis,startDate='2020-01-01',window=40,horizon=20,minMatches=20,maxMatches=30,crashThresholdPct=10,maxDistancePct=8,alertThresholdPct=30}={}){
 if(!Number.isFinite(alertThresholdPct)||alertThresholdPct<0||alertThresholdPct>100)throw Error('경보 기준 오류');
 const outcomes=[],skipped={insufficient:0,invalid:0};let total=0;
 for(let i=window-1;i+horizon<rows.length;i++){
  if(rows[i].date<startDate)continue;
  total++;
  // Use only the history available on the forecast date.
  const opts={asOf:rows[i].date,priceBasis,window,horizon,minMatches,maxMatches,crashThresholdPct,maxDistancePct};
  const r=analyzeHistoricalPatterns(rows.slice(0,i+1),opts);
  if(r.statistics){
   // Unconditional historical baseline, disjoint horizon blocks, ending before query window.
   let n=0,c=0;
   for(let end=i-window-horizon;end>=0;end-=horizon){
    let trough=0;for(let k=1;k<=horizon;k++)trough=Math.min(trough,pct(rows[end].close,rows[end+k].close));
    n++;c+=Number(trough<=-crashThresholdPct);
   }
   if(n<minMatches)skipped.insufficient++;
   else{
    let trough=0,lead=null;
    for(let k=1;k<=horizon;k++){trough=Math.min(trough,pct(rows[i].close,rows[i+k].close));if(lead===null&&trough<=-crashThresholdPct)lead=k;}
    const frequency=r.statistics.observedCrashFrequencyPct,base=100*c/n,actual=Number(lead!==null);
    outcomes.push({date:rows[i].date,through:rows[i+horizon].date,frequency,baselineFrequency:base,actual,lead,alert:frequency>=alertThresholdPct,baselineAlert:base>=alertThresholdPct,matchCount:r.matchCount,actualReturnPct:pct(rows[i].close,rows[i+horizon].close)});
   }
  }else skipped.insufficient++;
  // Disjoint future outcome windows; this is a retrospective fixed-parameter experiment.
  i+=horizon-1;
 }
 function score(key,prob){
  const a=outcomes;let tp=0,fp=0,tn=0,fn=0,brier=0;const leads=[];
  for(const x of a){const yes=x[key];if(yes&&x.actual){tp++;leads.push(x.lead);}else if(yes)fp++;else if(x.actual)fn++;else tn++;brier+=(x[prob]/100-x.actual)**2;}
  const ratio=(a,b)=>b?round(a/b):null;
  return {tp,fp,tn,fn,precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),falsePositiveRate:ratio(fp,fp+tn),brier:ratio(brier,a.length),meanLeadSessions:ratio(leads.reduce((a,b)=>a+b,0),leads.length)};
 }
 return {startDate,total,eligible:outcomes.length,coverage:total?round(outcomes.length/total):null,skipped,parameters:{window,horizon,minMatches,maxMatches,crashThresholdPct,maxDistancePct,alertThresholdPct},pattern:score('alert','frequency'),baseline:score('baselineAlert','baselineFrequency'),outcomes,researchOnly:true};
}

import {analyzeHistoricalPatterns} from './historical-patterns.mjs';
const pct=(a,b)=>100*(b/a-1), mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;
const quantile=(a,q)=>{const s=a.slice().sort((x,y)=>x-y),j=(s.length-1)*q,k=Math.floor(j);return s[k]+(s[Math.min(k+1,s.length-1)]-s[k])*(j-k)};
const ratio=(n,d)=>d?n/d:null;
// Fixed parameters. No model selection from the held-out results. The outcome
// windows are disjoint within each window/horizon pair; different pairs overlap.
export function evaluateShortPatternPaths(rows,{priceBasis,window,horizon,startDate='2020-01-01',crashThresholdPct=10,alertThresholdPct=30}={}){
 if(![5,20].includes(window)||![5,10,20].includes(horizon))throw Error('fixed short-pattern research parameters required');
 const points=[];let total=0;
 for(let i=window-1;i+horizon<rows.length;i++){
  if(rows[i].date<startDate)continue;
  total++;
  const r=analyzeHistoricalPatterns(rows.slice(0,i+1),{asOf:rows[i].date,priceBasis,window,horizon,crashThresholdPct});
  if(r.statistics){
   const blocks=[];for(let end=i-window-horizon;end>=0;end-=horizon)blocks.push(Array.from({length:horizon},(_,j)=>pct(rows[end].close,rows[end+j+1].close)));
   if(blocks.length>=20){
    const actual=Array.from({length:horizon},(_,j)=>pct(rows[i].close,rows[i+j+1].close));
    const baseline=Array.from({length:horizon},(_,j)=>quantile(blocks.map(b=>b[j]),.5));
    const median=r.statistics.medianPathPct;
    const lower=Array.from({length:horizon},(_,j)=>quantile(r.matches.map(m=>m.futurePathPct[j]),.1)),upper=Array.from({length:horizon},(_,j)=>quantile(r.matches.map(m=>m.futurePathPct[j]),.9));
    const event=Number(actual.some(v=>v<=-crashThresholdPct)),freq=r.statistics.observedCrashFrequencyPct/100,baseFreq=mean(blocks.map(b=>Number(b.some(v=>v<=-crashThresholdPct))));
    points.push({date:rows[i].date,through:rows[i+horizon].date,mae:mean(actual.map((v,j)=>Math.abs(v-median[j]))),baseMae:mean(actual.map((v,j)=>Math.abs(v-baseline[j]))),flatMae:mean(actual.map(Math.abs)),terminalError:Math.abs(actual.at(-1)-median.at(-1)),baseTerminalError:Math.abs(actual.at(-1)-baseline.at(-1)),coverage:mean(actual.map((v,j)=>Number(v>=lower[j]&&v<=upper[j]))),event,freq,baseFreq,lead:event?actual.findIndex(v=>v<=-crashThresholdPct)+1:null});
   }
  }
  i+=horizon-1;
 }
 const n=points.length;let tp=0,fp=0,tn=0,fn=0;const leads=[];
 for(const p of points){const alert=p.freq>=alertThresholdPct/100;if(alert&&p.event){tp++;leads.push(p.lead);}else if(alert)fp++;else if(p.event)fn++;else tn++;}
 const metrics={n,total,coverage:ratio(n,total),events:tp+fn,tp,fp,tn,fn,precision:ratio(tp,tp+fp),recall:ratio(tp,tp+fn),falsePositiveRate:ratio(fp,fp+tn),meanLead:mean(leads),patternPathMAE:mean(points.map(p=>p.mae)),historicalPathMAE:mean(points.map(p=>p.baseMae)),flatPathMAE:mean(points.map(p=>p.flatMae)),patternTerminalMAE:mean(points.map(p=>p.terminalError)),historicalTerminalMAE:mean(points.map(p=>p.baseTerminalError)),pointwiseCoverage:mean(points.map(p=>p.coverage)),patternBrier:mean(points.map(p=>(p.freq-p.event)**2)),historicalBrier:mean(points.map(p=>(p.baseFreq-p.event)**2))};
 const pathImprovement=n>0&&metrics.patternPathMAE<metrics.historicalPathMAE&&metrics.patternPathMAE<metrics.flatPathMAE;
 const riskImprovement=n>0&&metrics.historicalBrier>0&&metrics.patternBrier<=.95*metrics.historicalBrier;
 const candidate=n>=50&&metrics.events>=10&&metrics.coverage>=.8&&metrics.precision>=.5&&metrics.recall>=.5&&metrics.falsePositiveRate<=.3&&pathImprovement&&riskImprovement;
 return {window,horizon,crashThresholdPct,alertThresholdPct,startDate,metrics,pathImprovement,riskImprovement,status:candidate?'REVIEW_CANDIDATE':'RESEARCH_BLOCKED',notificationsEnabled:false,independentProspectiveValidationRequired:true,points};
}

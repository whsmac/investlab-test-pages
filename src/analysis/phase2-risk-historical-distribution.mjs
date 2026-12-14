// Descriptive point-in-time raw-level baseline; not a calibrated danger threshold.
// Inputs are the same-source, same-unit vintage selection and known dates from the timeline.
export const HISTORICAL_DISTRIBUTION_VERSION='raw-level-midrank-v1';
const MIN_DATE='2000-01-01',MIN_POOLED=20,MIN_SEASONAL=5;
function summarize(dates,selected,current,minCount){
 const values=dates.map(d=>selected.get(d)?.value).filter(Number.isFinite);
 const n=values.length,missing=dates.length-n;
 const base={expectedKnownCount:dates.length,numericCount:n,knownUnusableCount:missing,minCount,firstDate:dates[0]??null,lastDate:dates.at(-1)??null,mean:null,sampleStdDev:null,percentile:null,zScore:null};
 if(missing)return {...base,status:'known-unusable'};
 if(n<minCount)return {...base,status:'insufficient-sample'};
 let mean=0,m2=0,less=0,equal=0,i=0;
 for(const x of values){i++;const delta=x-mean;mean+=delta/i;m2+=delta*(x-mean);if(x<current)less++;else if(x===current)equal++;}
 const sd=Math.sqrt(m2/(n-1)),percentile=100*(less+equal/2)/n;
 if(!Number.isFinite(mean)||!Number.isFinite(sd))return {...base,status:'numeric-overflow'};
 const z=sd>0?(current-mean)/sd:null;
 return {...base,mean,sampleStdDev:sd,percentile,zScore:Number.isFinite(z)?z:null,status:sd===0?'constant-baseline':Number.isFinite(z)?'descriptive':'numeric-overflow'};
}
export function describeHistoricalDistribution({dates,selected,latest,status,frequency}){
 const base={version:HISTORICAL_DISTRIBUTION_VERSION,observationDate:latest?.observationDate??null,frequency,calendarVerified:false,seasonalAdjustmentVerified:false,riskDirection:null,riskScore:null,modelEligible:false};
 if(!latest||status!=='available-for-review')return {...base,status:'current-unavailable',pooled:null,sameCalendarMonth:null};
 if(latest.observationDate<MIN_DATE)return {...base,status:'outside-research-period',pooled:null,sameCalendarMonth:null};
 const prior=dates.filter(d=>d>=MIN_DATE&&d<latest.observationDate);
 const pooled=summarize(prior,selected,latest.value,MIN_POOLED);
 // Exact monthly/quarterly registry cadence only. This is a comparison, not seasonal adjustment.
 const seasonal=['월간','분기'].includes(frequency)?summarize(prior.filter(d=>d.slice(5,7)===latest.observationDate.slice(5,7)),selected,latest.value,MIN_SEASONAL):null;
 return {...base,status:'raw-distribution-review',pooled,sameCalendarMonth:seasonal};
}

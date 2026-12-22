// Descriptive point-in-time raw-level baseline; not a calibrated danger threshold.
// Inputs are the same-source, same-unit vintage selection and known dates from the timeline.
export const HISTORICAL_DISTRIBUTION_VERSION='raw-level-midrank-v2';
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
// Calendar buckets describe the known input, never an official release schedule.
function periodCoverage(prior,selected,currentDate,frequency){
 if(!['월간','분기'].includes(frequency))return null;
 const step=frequency==='분기'?3:1;
 const key=d=>Number(d.slice(0,4))*(12/step)+Math.floor((Number(d.slice(5,7))-1)/step);
 const current=key(currentDate),groups=new Map();
 for(const d of prior){const k=key(d);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(d);}
 const currentPeriodEarlierDates=groups.get(current)?.length??0;
 groups.delete(current);
 const first=groups.size?groups.keys().next().value:current;
 let singleNumericPeriods=0,unusablePeriods=0,multipleDatePeriods=0;
 for(const ds of groups.values()){
  if(ds.length>1)multipleDatePeriods++;
  else if(Number.isFinite(selected.get(ds[0])?.value))singleNumericPeriods++;
  else unusablePeriods++;
 }
 const spanPeriods=current-first,absentPeriods=spanPeriods-groups.size;
 return {basis:step===3?'calendar-quarter':'calendar-month',spanPeriods,singleNumericPeriods,unusablePeriods,multipleDatePeriods,absentPeriods,currentPeriodEarlierDates,calendarVerified:false};
}
export function describeHistoricalDistribution({dates,selected,latest,status,frequency}){
 const base={version:HISTORICAL_DISTRIBUTION_VERSION,observationDate:latest?.observationDate??null,frequency,calendarVerified:false,seasonalAdjustmentVerified:false,riskDirection:null,riskScore:null,modelEligible:false,periodCoverage:null,sameCalendarQuarter:null};
 if(!latest||status!=='available-for-review')return {...base,status:'current-unavailable',pooled:null,sameCalendarMonth:null};
 if(latest.observationDate<MIN_DATE)return {...base,status:'outside-research-period',pooled:null,sameCalendarMonth:null};
 const prior=dates.filter(d=>d>=MIN_DATE&&d<latest.observationDate);
 const pooled=summarize(prior,selected,latest.value,MIN_POOLED);
 // Exact monthly/quarterly registry cadence only. This is a comparison, not seasonal adjustment.
 const coverage=periodCoverage(prior,selected,latest.observationDate,frequency);
 const periodKey=d=>frequency==='분기'?d.slice(0,4)+'-Q'+Math.ceil(Number(d.slice(5,7))/3):d.slice(0,7);
 const counts=new Map();if(coverage)for(const d of prior){const k=periodKey(d);counts.set(k,(counts.get(k)??0)+1);}
 const seasonalDates=prior.filter(d=>d.slice(5,7)===latest.observationDate.slice(5,7));
 function seasonalSummary(sample){
  const stats=summarize(sample,selected,latest.value,MIN_SEASONAL);
  if(coverage.currentPeriodEarlierDates||sample.some(d=>counts.get(periodKey(d))>1)){
   return {...stats,status:'ambiguous-period',mean:null,sampleStdDev:null,percentile:null,zScore:null};
  }
  return stats;
 }
 const sameCalendarMonth=coverage?seasonalSummary(seasonalDates):null;
 // Calendar quarters use observation dates, never the later publication month.
 // A quarter containing more than one observation is not a single seasonal sample.
 let sameCalendarQuarter=null;
 if(frequency==='분기'){
  const key=periodKey(latest.observationDate);
  const sample=prior.filter(d=>periodKey(d)!==key&&periodKey(d).slice(4)===key.slice(4));
  sameCalendarQuarter=seasonalSummary(sample);
 }
 return {...base,status:'raw-distribution-review',pooled,sameCalendarMonth,sameCalendarQuarter,periodCoverage:coverage};
}

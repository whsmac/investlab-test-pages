// Descriptive audit of stored anonymous SEP bands and recorded year-end target range.
// Half-bp band expansion is an explicit sensitivity convention, not a claim about raw dot precision.
const need=(v,m)=>{if(!v)throw Error(m)};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
export function reviewStoredSepDistribution(p,{asOf='2026-12-15'}={}){
 need(day(asOf),'cutoff');
 need(p?.format==='INVESTLAB_SEP_POLICY_SAMPLES_V1'&&p.historyComplete===false&&p.firstAvailableVerified===false&&p.modelEligible===false,'source gates');
 need(Array.isArray(p.projections)&&p.projections.length===3&&Array.isArray(p.outcomes)&&p.outcomes.length===1,'bounded sample');
 const targetYear=2024,dates=['2023-09-20','2023-12-13','2024-06-12'];
 const projections=dates.map(date=>{const a=p.projections.filter(r=>r.releaseDate===date);need(a.length===1,'projection identity');return a[0]});
 const o=p.outcomes[0];
 need(o.targetYear===targetYear&&o.effectiveDate==='2024-12-19'&&day(o.reviewedOn)&&o.reviewedOn>='2025-01-01'&&integer(o.lowerHundredths,0,3000)&&integer(o.upperHundredths,0,3000)&&o.upperHundredths-o.lowerHundredths===25,'outcome range');
 need(o.statementUrl==='https://www.federalreserve.gov/newsevents/pressreleases/monetary20241218a.htm'&&o.historyUrl==='https://www.federalreserve.gov/monetarypolicy/openmarket.htm','outcome source');
 const outcome=asOf>'2024-12-31'&&o.reviewedOn<=asOf?{effectiveDate:o.effectiveDate,reviewedOn:o.reviewedOn,rangeBp:[o.lowerHundredths,o.upperHundredths],midpointBp:(o.lowerHundredths+o.upperHundredths)/2}:null;
 const checked=projections.map(r=>{
  need(r.targetYear===targetYear&&r.participantCount===19&&integer(r.medianTenths,0,300)&&r.sourceUrl==='https://www.federalreserve.gov/monetarypolicy/fomcprojtabl'+r.releaseDate.replaceAll('-','')+'.htm'&&Array.isArray(r.bands)&&r.bands.length>0&&r.bands.length<=19,'projection definition');
  let total=0,previous=-1,medianBand=null;
  for(const b of r.bands){need(Array.isArray(b)&&b.length===3,'band shape');const [lo,hi,n]=b;need(integer(lo,0,3000)&&integer(hi,lo,3000)&&lo>previous&&integer(n,1,19),'ordered band');previous=hi;total+=n;if(!medianBand&&total>=10)medianBand=[...b];}
  need(total===19,'participant total');
  const v=r.medianTenths*10;
  need(medianBand&&v+5>=medianBand[0]-.5&&v-5<=medianBand[1]+.5,'published median incompatible with band');
  return {r,v,medianBand};
 });
 const rows=[];let last=null;
 for(const {r,v,medianBand} of checked.filter(x=>x.r.releaseDate<asOf)){
  const counts=outcome?{definitelyAbove:0,definitelyBelow:0,overlapOrTouch:0}:null;
  if(counts)for(const [lo,hi,n] of r.bands){if(lo-.5>outcome.midpointBp)counts.definitelyAbove+=n;else if(hi+.5<outcome.midpointBp)counts.definitelyBelow+=n;else counts.overlapOrTouch+=n;}
  const diff=outcome?v-outcome.midpointBp:null;
  rows.push({releaseDate:r.releaseDate,participantCount:r.participantCount,bandCount:r.bands.length,medianBand,medianCompatible:true,medianPublishedBp:v,revisionBp:last===null?null:v-last,nominalDifferenceBp:diff,roundedDifferenceBp:diff===null?null:Math.sign(diff)*Math.round(Math.abs(diff)/10)*10,counts});last=v;
 }
 return {targetYear,observedProjectionCount:rows.length,outcome,rows,bandBoundarySensitivityBp:.5,publishedMedianPrecisionBp:10,anonymousPoints:true,individualAttributionAllowed:false,firstAvailableVerified:false,historyComplete:false,rawSourceReverified:false,actualForecastSkill:null,marketReaction:null,matchedThreeSourceWindows:0,modelEligible:false,sharedPublicationAllowed:false,newProviderRequests:0,databaseWrites:0,requirementsPromoted:0};
}

// Use the validated archived band counts. No identities or individual rates inferred.
export function sepBandHistory(packet,{asOf}={}){
 need(day(asOf),'explicit day required');
 const review=reviewStoredSepDistribution(packet,{asOf});
 let previous=null;
 return review.rows.map(r=>{
  const {bands}=packet.projections.find(x=>x.releaseDate===r.releaseDate);
  const [lo,hi,inside]=r.medianBand;
  const below=bands.reduce((n,[,upper,count])=>upper<lo?n+count:n,0);
  const above=r.participantCount-inside-below;
  const midpoint=([a,b])=>(a+b)/2;
  const center=bands.reduce((sum,b)=>sum+b[2]*midpoint(b),0)/r.participantCount;
  const variance=bands.reduce((sum,b)=>sum+b[2]*(midpoint(b)-center)**2,0)/r.participantCount;
  const result={releaseDate:r.releaseDate,medianBp:r.medianPublishedBp,medianChangeBp:r.revisionBp,
   lowerBand:bands[0].slice(0,2),upperBand:bands.at(-1).slice(0,2),medianBand:[lo,hi],
   below,inside,above,midpointVarianceBp2:variance,
   change:previous?{from:previous.releaseDate,below:below-previous.below,above:above-previous.above,varianceBp2:variance-previous.midpointVarianceBp2}:null};
  previous=result;
  return result;
 });
}

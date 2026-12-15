// Independent JS descriptive reconciliation of the already reviewed TFF sample.
// No fabricated availability instant; never create a derivative research input packet.
const need=(ok,m)=>{if(!ok)throw Error(m)};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e10;
const markets={'209742':'NQ','13874A':'ES','097741':'6J'};
const categories=['dealer','asset-manager','leveraged-funds','other-reportables','nonreportable'];
// Net/OI in basis points of OI; round magnitude to nearest integer, half away from zero.
const bp=(n,d)=>Math.sign(n)*Math.floor((2*Math.abs(n)*10000+d)/(2*d))||0;
export function reviewStoredTffQuality(p,{asOf='2026-12-15'}={}){
 need(day(asOf),'cutoff');
 need(p?.format==='INVESTLAB_TFF_SOURCE_SAMPLE_V1'&&p.reviewDate==='2026-12-15'&&['firstAvailableVerified','rightsVerified','modelEligible','historyComplete'].every(k=>p[k]===false),'source gates');
 need(Array.isArray(p.records)&&p.records.length===3,'bounded sample');
 const seen=new Set(),rows=[];
 for(const r of p.records){
  need(exact(r,['marketCode','root','scope','observationDate','scheduledReleaseDate','reviewedDate','sourceUrl','openInterest','positions']),'row schema');
  need(Object.hasOwn(markets,r.marketCode)&&markets[r.marketCode]===r.root&&!seen.has(r.marketCode)&&r.scope==='futures-only','market scope');seen.add(r.marketCode);
  need(r.observationDate==='2026-12-08'&&r.scheduledReleaseDate==='2026-12-11'&&r.reviewedDate===p.reviewDate&&r.sourceUrl==='https://www.cftc.gov/dea/futures/financial_lf.htm','dated source');
  need(integer(r.openInterest)&&r.openInterest>0&&exact(r.positions,categories),'position scope');
  const netPositions={},netShareBp={};let spreading=0,longTotal=0,shortTotal=0,reportableNet=0;
  for(const k of categories){const v=r.positions[k];need(Array.isArray(v)&&v.length===(k==='nonreportable'?2:3)&&v.every(integer),'position quantity');const [l,s,spread=0]=v;longTotal+=l+spread;shortTotal+=s+spread;spreading+=spread;netPositions[k]=l-s;netShareBp[k]=bp(l-s,r.openInterest);if(k!=='nonreportable')reportableNet+=l-s;}
  need(longTotal===r.openInterest&&shortTotal===r.openInterest&&reportableNet+netPositions.nonreportable===0,'open interest reconciliation');
  if(r.scheduledReleaseDate<asOf&&r.reviewedDate<=asOf)rows.push({marketCode:r.marketCode,root:r.root,scope:r.scope,observationDate:r.observationDate,scheduledReleaseDate:r.scheduledReleaseDate,reviewedDate:r.reviewedDate,openInterest:r.openInterest,longTotal,shortTotal,netPositions,netShareBp,spreading,spreadingShareBp:bp(spreading,r.openInterest),reportableNet,nonreportableNet:netPositions.nonreportable,openInterestReconciled:true,weeklyNetChange:null});
 }
 return {asOf,rows,counts:{reviewedRows:rows.length,reconciledRows:rows.length,excludedByDate:3-rows.length,weeklyComparablePairs:0,eligibleDerivativeRows:0},firstAvailableVerified:false,sourceIndependentlyVerified:false,rightsVerified:false,historyComplete:false,directionInferred:false,marketPolicyProbability:null,derivativePacket:null,actualMarketReturns:null,modelEligible:false,sharedPublicationAllowed:false,newProviderRequests:0,databaseWrites:0,requirementsPromoted:0};
}

// Local retrospective pairing with the exact archived extract, not a live feed.
import {reviewStoredSepDistribution} from './phase2-stored-sep-distribution.mjs';
const version='82562ec10848df0828aca699ab6a7043ec8c535c99560a5be79a7dff5725d4f5';
const ordered=x=>Array.isArray(x)?x.map(ordered):x&&typeof x==='object'
 ?Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordered(x[k])])):x;
const canonical=x=>JSON.stringify(ordered(x));
const need=ok=>{if(!ok)throw Error('보관 판본·기준일·이용 동의 확인 필요');};

export async function sepClaimArchive(packet,{consent=false,asOf}={}){
 need(consent===true&&typeof asOf==='string');
 const data=structuredClone(packet);
 const review=reviewStoredSepDistribution(data,{asOf});
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(data)));
 need(Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')===version);
 const records=review.rows.map(row=>{
  const source=data.projections.find(p=>p.releaseDate===row.releaseDate);
  const original={
   sourceId:'FRB/fomcprojtabl'+source.releaseDate.replaceAll('-',''),sourceUrl:source.sourceUrl,
   releaseDate:source.releaseDate,targetYear:source.targetYear,
   claim:{type:'year-end-appropriate-policy-rate-median',basisPoints:row.medianPublishedBp,precisionBp:review.publishedMedianPrecisionBp},
   evidence:{participantCount:row.participantCount,medianBand:[...row.medianBand],bandCount:row.bandCount},
   verification:{storedExtractMatched:true,originalReverified:false,firstAvailabilityVerified:false}
  };
  const observed=data.outcomes.find(o=>o.targetYear===original.targetYear);
  const outcome=review.outcome?{sourceId:'FRB/monetary20241218a',sourceUrl:observed.statementUrl,historyUrl:observed.historyUrl,
   observedDate:original.targetYear+'-12-31',effectiveDate:observed.effectiveDate,reviewedOn:observed.reviewedOn,
   rangeBp:[...review.outcome.rangeBp],midpointBp:review.outcome.midpointBp,
   medianMinusMidpointBp:row.nominalDifferenceBp}:null;
  return {original,outcome};
 });
 return {format:'INVESTLAB_SEP_CLAIM_ARCHIVE_V1',asOf,version,records,modelEligible:false,retrospective:true};
}

// Reconstruct the saved cutoff first. Only then calculate the later view separately.
export async function reopenSepClaims(saved,packet,opts){
 need(opts?.consent===true&&typeof saved?.asOf==='string'&&saved.asOf<=opts.asOf);
 const earlier=structuredClone(saved),input=structuredClone(packet);
 const original=await sepClaimArchive(input,{consent:true,asOf:earlier.asOf});
 need(canonical(original)===canonical(earlier));
 const current=await sepClaimArchive(input,opts);
 const rows=original.records.map(x=>{
  const now=current.records.find(y=>y.original.sourceId===x.original.sourceId);
  need(now&&canonical(now.original)===canonical(x.original));
  return {...x,newOutcome:x.outcome===null?now.outcome:null};
 });
 return {saved:original,rows};
}

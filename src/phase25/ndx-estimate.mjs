import {NDX_PE_CANONICAL,NDX_PE_PROVIDER,NDX_PE_SERIES,ndxPeSource,validNdxPeRow} from '../market/phase15-dollarliquidity-ndx-policy.mjs';
import {pendingReason,publicationDay} from './observation-status.mjs';

// Recognize the independent estimate even after an export drops private flags.
// Recognizing an origin is deliberately less strict than accepting its data.
export function ndxEstimateOrigin(r){
 return r.source===NDX_PE_PROVIDER||[r.source,r.url,r.sourceUrl,r.series,r.seriesId].some(v=>
  v===NDX_PE_SERIES||typeof v==='string'&&v.split(/[?#]/,1)[0]===NDX_PE_CANONICAL);
}

export function usableNdxEstimate(r,asOf){
 const published=publicationDay(r);
 return r.source===NDX_PE_PROVIDER&&r.estimated===true&&!pendingReason(r)&&
  (r.sourceUrl===NDX_PE_CANONICAL||ndxPeSource(r.sourceUrl))&&
  [r.series,r.seriesId].every(v=>v==null||v===NDX_PE_SERIES)&&
  (r.unit==null||r.unit==='배')&&Number.isFinite(r.value)&&validNdxPeRow([r.date,String(r.value)])&&
  r.date<=asOf&&(published===undefined||published>=r.date&&published<=asOf);
}

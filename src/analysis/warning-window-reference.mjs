// Restrict cross-page coordinates to a known local page, index, dates and a UTC cutoff.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const day=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d>='2000-01-01'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function warningWindowHash({ticker,start,anchor,cutoff}={}){
 const t=parseResearchInstant(cutoff);
 if(!['NDX','SPX'].includes(ticker)||!day(start)||!day(anchor)||start>=anchor||t===null)return null;
 return '#'+new URLSearchParams({warningWindow:'1',ticker,start,anchor,cutoff:new Date(t).toISOString()});
}
export function readWarningWindow(hash){
 if(typeof hash!=='string'||hash.length>160||!hash.startsWith('#warningWindow='))return null;
 const {ticker,start,anchor,cutoff}=Object.fromEntries(new URLSearchParams(hash.slice(1)));
 const point={ticker,start,anchor,cutoff};
 return warningWindowHash(point)===hash?point:null;
}

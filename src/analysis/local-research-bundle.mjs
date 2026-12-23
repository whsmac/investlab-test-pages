// One local bundle for the existing short/long/event screens. No network or persistence.
import {RESEARCH_START} from './phase2-event-discovery.mjs';
import {fixedResearchOptions,prepareLocalComparison,M2_BREAK} from './local-comparison.mjs';
import {describePriorEnvironment} from './short-environment-matching.mjs';
export const BUNDLE_FORMAT='INVESTLAB_LOCAL_RESEARCH_BUNDLE_V1';
export const MAX_BUNDLE_BYTES=8_000_000;
export function readResearchBundle(b,options={}){
 const {consent=false}=fixedResearchOptions(options,['consent']);
 if(consent!==true||b?.format!==BUNDLE_FORMAT||Object.keys(b).sort().join('|')!=='daily|format|m2|packet|regime'||!Array.isArray(b.daily)||!Array.isArray(b.m2))throw Error('local bundle format or permission');
 const prepared=prepareLocalComparison(b.packet,b.daily,b.m2,{consent:true,regime:b.regime});
 return {packet:b.packet,daily:b.daily,m2:b.m2,regime:b.regime,prepared};
}
export function eventEnvironment(bundle,cutoff){
 const {packet,daily,m2,regime}=bundle,dates=packet.calendarSessions.slice(0,packet.rows.length).filter(d=>d>=RESEARCH_START),i=dates.indexOf(cutoff);
 if(i<0)return [];
 const selected=dates.slice(Math.max(0,i-60),i+1).filter(d=>(d<M2_BREAK)===(regime==='pre_break'));
 if(!selected.length)return [];
 return describePriorEnvironment(dates,daily.filter(r=>r.date>=RESEARCH_START&&r.date<=packet.asOf),m2.filter(r=>r.periodEnd>=RESEARCH_START&&r.documentDate<=packet.asOf),selected);
}

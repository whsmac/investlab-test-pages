import {weeklyMeans} from './weekly-bridge.mjs';
import {weeklyOutcomes} from './weekly-outcomes.mjs';

const sign=x=>[-1,0,1].includes(x);
export function compare(weekly,paths,sample,variants){
 if(!sample.length)return null;
 const pools=variants.map(variant=>weeklyMeans(weekly,paths,sample.map(r=>{
  const {profile,extra}=variant(r);
  return {extra,profiles:[profile]};
 })));
 if(pools.some(p=>p?.n!==sample.length))return null;
 return {n:sample.length,first:sample[0].start,last:sample.at(-1).end,
  horizons:pools[0].horizons.map((h,i)=>({session:h.session,means:pools.map(p=>p.horizons[i].means)}))};
}

// Treasury holdings already have their own vote inside the four-slot
// liquidity count. Rebuild that count if the observation week changes.
function separate(row,source){
 const {fed_treasuries}=source.profile;
 const p=row.profile;
 const votes=[p.on_rrp,p.srf,p.sofr,fed_treasuries];
 return {extra:row.extra,profile:{...p,fed_treasuries,fed_assets:source.remainder,
  up:votes.filter(x=>x>0).length,down:votes.filter(x=>x<0).length}};
}

export function balanceStudy(weekly,paths,rows,indices){
 const sample=rows.filter(r=>sign(r.remainder));
 const byEnd=new Map(sample.map(r=>[r.end,r]));
 if(byEnd.size!==sample.length||sample.some(({profile:p})=>
  ![p.fed_treasuries,p.fed_assets,p.on_rrp,p.srf,p.sofr].every(sign)))return null;
 const current=r=>r,split=r=>separate(r,r);
 const result=compare(weekly,paths,sample,[current,split]);
 if(!result)return null;
 const matched=new Map(),counts={up:0,down:0,opposite:0,flat:0};
 for(const {end,remainder,profile} of sample){
  const bonds=profile.fed_treasuries;
  const k=!bonds||!remainder?'flat':bonds!==remainder?'opposite':bonds>0?'up':'down';
  counts[k]++;
  matched.set(end,k);
 }
 const paired=sample.filter(r=>byEnd.has(r.start));
 const lag=compare(weekly,paths,paired,[current,split,r=>separate(r,byEnd.get(r.start))]);
 return {...result,counts,lag,changed:sample.filter(r=>r.remainder!==r.profile.fed_assets).length,
  outcomes:weeklyOutcomes(matched,indices)};
}

// Headline PCE has its own slot. Restore it to a two-sided assumption
// in both controls so the price adjustment is not counted a second time.
export function purchasingStudy(weekly,paths,rows,months){
 if(!months?.size)return null;
 const sample=rows.filter(r=>r.extra.includes('m2')&&r.extra.includes('pce_headline')&&months.has(r.period));
 return realComparison(weekly,paths,sample,months,r=>r);
}

function realComparison(weekly,paths,sample,months,prepare){
 if(!sample.length||sample.some(r=>months.get(r.period).nominal!==r.profile.m2||!sign(months.get(r.period).real)))return null;
 const adjust=(r,real)=>{
  const {profile,extra}=prepare(r);
  return {profile:real?{...profile,m2:months.get(r.period).real}:profile,extra:extra.filter(id=>id!=='pce_headline')};
 };
 const result=compare(weekly,paths,sample,[prepare,r=>adjust(r,false),r=>adjust(r,true)]);
 if(!result)return null;
 const periods=[...new Set(sample.map(r=>r.period))];
 return {...result,months:periods.length,changed:periods.filter(k=>months.get(k).nominal!==months.get(k).real).length};
}

// Keep the same 47 slots in each arm. Never mix a short purchasing-power
// window into the longer balance comparison by silently falling back.
export function liquidityControls(weekly,paths,sample,adjusted,months){
 if(sample.length!==adjusted.length)return null;
 const paired=sample.map((r,i)=>({...r,adjusted:adjusted[i]})).filter(r=>sign(r.remainder));
 const base=r=>r,market=r=>r.adjusted,split=r=>separate(r.adjusted,r);
 const balance=compare(weekly,paths,paired,[base,market,split]);
 if(!balance)return null;
 const subset=paired.filter(r=>months?.has(r.period)&&r.extra.includes('pce_headline')&&r.extra.includes('m2'));
 const real=realComparison(weekly,paths,subset,months,split);
 return {balance,real};
}

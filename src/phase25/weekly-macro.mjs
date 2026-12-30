import {weeklyMeans} from './weekly-bridge.mjs';
import {m2Revisions} from './m2-revisions.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Owner-only retrospective sensitivity. A later edition bounds the interval
// but never supplies a value to a week before its publication.
export function moneyWindows(item,through){
 if(!m2Revisions(item))return [];
 const editions=item.editionHistory.editions;
 return editions.flatMap((e,i)=>{
  const [a,b]=e.rows.slice(-2);
  // An open edition is usable only through the available market close.
  // Do not invent a release date or extend the weekly comparison window.
  const next=editions[i+1]?.releaseDate;
  if(!next&&(!validDay(through)||through<=e.releaseDate))return [];
  const until=next??new Date(Math.min(Date.parse(through),Date.parse(e.releaseDate)+42*86400000)).toISOString().slice(0,10);
  if(a.month<'2026-07'||Date.parse(until)-Date.parse(e.releaseDate)>42*86400000)return [];
  return [{date:e.releaseDate,until,url:e.sourceUrl,month:b.month,sign:Math.sign(+b.value- +a.value)}];
 });
}

const votes=new Map([['상승',-1],['하락',1],['보합',0]]);
const priceIds=['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core'];
function run(weekly,paths,groups){
 const pool=weeklyMeans(weekly,paths,groups);
 return pool?.horizons.map(h=>({session:h.session,...h.means}));
}

export function weeklyMacro(weekly,paths,rows,monthly,windows=[]){
 const used=new Set(paths.flatMap(p=>p.ids));
 const series=new Map(monthly?.series.map(s=>[s.id,s.points]));
 const prices=priceIds.every(id=>series.has(id)&&!used.has(id));
 const money=[],paired=[],seen=new Map();
 let changed=0,added=0,agree=0;
 for(const {start,end,extra,profile,period} of rows){
  if(!validDay(start)||!validDay(end)||start>=end||end.slice(0,7)!==period)return null;
  const matches=windows.filter(w=>w.date<start&&start<=w.until);
  if(matches.length>1)return null;
  const [window]=matches;
  if(window&&!used.has('m2')){
   const {date,url,month,sign}=window;
   seen.set(date,{date,url,month});
   if(!extra.includes('m2'))added++;
   else if(profile.m2!==sign)changed++;
   money.push({extra,profile,sign});
  }
  if(!prices||!priceIds.every(id=>extra.includes(id)))continue;
  const annual={...profile},consensus=[];
  let complete=true;
  for(const id of priceIds){
   const point=series.get(id).get(period);
   if(!votes.has(point?.annual)||votes.get(point.mom)!==profile[id]){complete=false;break;}
   annual[id]=votes.get(point.annual);
   if(annual[id]===profile[id])consensus.push(id);
  }
  if(complete){
   agree+=consensus.length;
   paired.push({period,extra,profile,annual,consensus});
  }
 }
 const result={};
 if(money.length){
  const current=run(weekly,paths,money.map(r=>({extra:r.extra,profiles:[r.profile]})));
  const prior=run(weekly,paths,money.map(r=>({extra:[...r.extra.filter(id=>id!=='m2'),'m2'],profiles:[{...r.profile,m2:r.sign}]})));
  if(current&&prior)result.money={n:money.length,added,changed,sources:[...seen.values()],current,prior};
 }
 if(paired.length){
  const current=run(weekly,paths,paired.map(r=>({extra:r.extra,profiles:[r.profile]})));
  const annual=run(weekly,paths,paired.map(r=>({extra:r.extra,profiles:[r.annual]})));
  // Run each month once. Recombine its mean using either the number of
  // matched weeks or one month as the unit of weight.
  const groups=new Map();
  for(const r of paired){
   if(!groups.has(r.period))groups.set(r.period,[]);
   groups.get(r.period).push({
    extra:r.extra.filter(id=>!priceIds.includes(id)||r.consensus.includes(id)),profiles:[r.profile]
   });
  }
  const months=[...groups.values()].map(g=>({n:g.length,means:run(weekly,paths,g)}));
  if(current&&annual&&months.every(m=>m.means)){
   const average=byWeek=>current.map(({session},i)=>{
    const mean=k=>months.reduce((sum,m)=>sum+m.means[i][k]*(byWeek?m.n:1),0)/(byWeek?paired.length:months.length);
    return {session,ndx:mean('ndx'),spx:mean('spx')};
   });
   result.prices={n:paired.length,agree,current,annual,consensus:average(true),equalMonths:average(false),
    months:months.length,first:paired[0].period,last:paired.at(-1).period};
  }
 }
 return result;
}

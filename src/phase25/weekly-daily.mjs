import {sequentialStudy} from './weekly-selection.mjs';
import {compare} from './weekly-liquidity.mjs';
import {weeklyOutcomes} from './weekly-outcomes.mjs';
const ids=['on_rrp','srf','sofr','us2y','btc'];

// All five feeds use the same equity sessions. No calendar-day fill for BTC.
export function sessionAverages(maps,sessions){
 if(sessions.length<3||sessions.length>5||maps.length!==ids.length)return null;
 const values={};
 for(const [i,id] of ids.entries()){
  const rows=sessions.map(date=>maps[i]?.get(date));
  if(rows.some(r=>!Number.isFinite(r?.value)||r.breakBefore||r.provisional||r.estimated||r.private||
     r.state==='revision'||r.modelEligible===false||r.historicalPointInTimeEligible===false))return null;
  values[id]=rows.reduce((sum,r)=>sum+r.value,0)/rows.length;
 }
 return values;
}

export function meanDirections(previous,current,keys=ids){
 if(!previous||!current)return null;
 const directions={};
 for(const id of keys){
  const a=previous[id],b=current[id];
  if(!Number.isFinite(a)||!Number.isFinite(b))return null;
  const tolerance=Number.EPSILON*16*Math.max(1,Math.abs(a),Math.abs(b));
  directions[id]=Math.abs(b-a)<=tolerance?0:Math.sign(b-a)*(['btc','btc_etf','nasdaq100_futures'].includes(id)?1:-1);
 }
 return directions;
}

function replace(row,values){
 const p={...row.profile,...values};
 const votes=[p.on_rrp,p.srf,p.sofr,p.fed_treasuries];
 p.up=votes.filter(x=>x>0).length;
 p.down=votes.filter(x=>x<0).length;
 return {extra:row.extra,profile:p};
}

export function dailyStudy(weekly,paths,rows,indices,expanded=false){
 const keys=expanded?[...ids,...additional]:ids;
 const sample=rows.filter(r=>r.average);
 const byEnd=new Map(sample.map(r=>[r.end,r]));
 if(!sample.length||byEnd.size!==sample.length||sample.some(r=>keys.some(id=>
  ![-1,0,1].includes(r.average[id])||![-1,0,1].includes(r.profile[id]))))return null;
 const changes=keys.map(id=>({id,changed:0,opposed:0}));
 const matched=new Map(),counts={same:0,flat:0,opposite:0};
 for(const {end,profile,average} of sample){
  let key='same';
  for(const c of changes){
   const a=profile[c.id],b=average[c.id];
   if(a===b)continue;
   c.changed++;
   if(a*b<0){c.opposed++;key='opposite';}
   else if(key==='same')key='flat';
  }
  counts[key]++;
  matched.set(end,key);
 }
 const base=r=>r,mean=r=>replace(r,r.average);
 const agreed=r=>replace(r,Object.fromEntries(keys.map(id=>[id,r.profile[id]===r.average[id]?r.profile[id]:0])));
 const study=compare(weekly,paths,sample,[base,mean,agreed]);
 if(!study)return null;
 const paired=sample.filter(r=>byEnd.has(r.start));
 const lag=compare(weekly,paths,paired,[base,mean,r=>replace(r,byEnd.get(r.start).average)]);
 const windows=[];
 const comparisons=expanded?keys.map(id=>({id,all:score(),spaced:score()})):null;
 const outcomes=weeklyOutcomes(matched,indices,comparisons?(day,spaced,start,five,ten)=>{
  const {profile,average}=byEnd.get(day);
  if(spaced)windows.push({row:byEnd.get(day),start,five,ten});
  for(const c of comparisons){
   if(profile[c.id]*average[c.id]!==-1)continue;
   tally(c.all,profile[c.id],start,five,ten);
   if(spaced)tally(c.spaced,profile[c.id],start,five,ten);
  }
 }:null);
 const selection=expanded?sequentialStudy(weekly,paths,windows,keys,replace):null;
 return {...study,counts,changes,lag,outcomes,comparisons,selection};
}

const additional=['hy_spread','nasdaq100_futures','btc_etf'];
// The ETF comparison measures a change in average signed flow, not a
// second vote for inflows. Never splice weeks across an incomplete window.
export function expandedStudy(weekly,paths,rows,indices){
 const history=new Map(),complete=[];
 for(const row of rows){
  if(history.has(row.end))return null;
  history.set(row.end,row.marketMean);
  if(!row.average||!additional.every(id=>row.extra.includes(id)))continue;
  const extra=meanDirections(history.get(row.start),row.marketMean,additional);
  if(extra)complete.push({...row,average:{...row.average,...extra}});
 }
 return dailyStudy(weekly,paths,complete,indices,true);
}

// Both signals must be directional and opposite. A flat index is a tie.
// Start one session later, with spacing chosen before signal selection.
function score(){
 return {n:0,horizons:[5,10].map(session=>({session,ndx:[0,0,0],spx:[0,0,0]}))};
}
function tally(group,sign,start,five,ten){
 group.n++;
 for(const h of group.horizons){
  const end=h.session===5?five:ten;
  for(const k of ['ndx','spx']){
   const move=Math.sign(end[k]-start[k]);
   h[k][!move?2:move===sign?0:1]++;
  }
 }
}

import {validDay} from '../market/phase15-model.mjs';
import {contractLabel,QUARTERS} from '../market/phase15-contracts.mjs';
import reviewed from './reviewed-scenario.mjs';
import {scenarioGroups} from './scenario.mjs';

const products=[['dram','dram_price','일반 DRAM'],['ssd_nand','nand_price','NAND 전체']];

// Only ranges for the same product and quarter are comparable. A newer
// qualitative note is not a numeric release. Never splice an older range
// into a conflict, nor turn a zero endpoint into a directional forecast.
export function contractReader(groups,now){
 const releases=scenarioGroups(reviewed,reviewed.reviewed,now)?.[0]??[];
 return origin=>{
  if(!validDay(origin))return null;
  const q=Number(origin.slice(0,4))*4+Math.floor((Number(origin.slice(5,7))-1)/3);
  function select(n){
   const target=Math.floor(n/4)+'-Q'+(n%4+1);
   if(!QUARTERS.includes(target))return [];
   const result=[];
   for(const [key,id,label] of products){
    if(contractLabel(key,target)!==label)continue;
    const candidates=[];
    for(const g of groups){
     if(g.id!==key||g.label!==label||g.target!==target||g.kind!=='forecast-range'||
        g.source!=='TrendForce'||g.unit!=='% QoQ'||g.axis!=='report-edition'||g.dateKind!=='발표일')continue;
     for(const date of g.conflicts)candidates.push({date});
     for(const p of g.points)candidates.push({date:p.date,values:p.values,url:p.evidence[0]?.url});
    }
    if(target==='2027-Q1')for(const r of releases){
     if(r.id===id&&r.source==='TrendForce')candidates.push({date:r.date,values:r.fields,url:r.url});
    }
    const prior=candidates.filter(r=>validDay(r.date)&&r.date<origin);
    const date=prior.map(r=>r.date).sort().at(-1);
    const latest=prior.filter(r=>r.date===date);
    if(!latest.length||latest.some(r=>!r.values||r.values.length!==2||!r.values.every(Number.isFinite)||
      r.values[0]<-100||r.values[0]>r.values[1]||r.values.some((x,i)=>x!==latest[0].values[i])))continue;
    const {values:[low,high],url}=latest[0];
    const signs=[...new Set([Math.sign(low),Math.sign(high)])];
    result.push({id,label,target,date,low,high,url,signs,source:'TrendForce'});
   }
   return result;
  }
  return {current:select(q),next:select(q+1)};
 };
}

// Replace both slots as a pair. No single-product substitution and no
// weighting the same market twice. Monotonic group weights bound the paths.
export function contractBounds(next,votes,estimate){
 if(next?.length!==2||!products.every(([,id])=>next.some(r=>r.id===id))||
    next[0].target!==next[1].target)return null;
 const others=votes.filter(([id])=>!next.some(r=>r.id===id));
 const edge=i=>estimate([...others,...next.map(r=>[r.id,r.signs.at(i)])],i===0?'low':'high');
 const low=edge(0),high=edge(-1);
 return low>0&&high>=low?{low,high}:null;
}

// Sweep fixed CTA and range endpoints over the same dates, not daily
// winners. Keep the current-quarter comparison on the identical sample.
export function contractStudy(runs,symbol){
 const rows=runs.map(r=>r.results.find(x=>x.symbol===symbol)?.daily).filter(d=>
  d?.settlement>0&&!d.withoutCTA&&d.cases.length===3&&d.cases.every(c=>c.forward)&&
  d.contracts.current.length===2&&d.contracts.current.every(r=>r.signs.length===1));
 if(!rows.length)return null;
 const paths=[];
 for(let i=0;i<3;i++)for(const key of ['low','high']){
  const path={hold:0,publicOnly:0,current:0,next:0,hits:0,eligible:0};
  for(const r of rows){
   const c=r.cases[i],value=c.forward[key];
   path.hold+=r.hold.error;
   path.publicOnly+=r.publicOnly.error;
   path.current+=c.all.error;
   path.next+=100*Math.abs(value/r.settlement-1);
   if(r.actual!==0){
    path.eligible++;
    if(Math.sign(value-r.hold.value)===r.actual)path.hits++;
   }
  }
  for(const field of ['hold','publicOnly','current','next'])path[field]/=rows.length;
  paths.push(path);
 }
 return {count:rows.length,paths};
}

import {trackerDefinitions} from './tracker-model.mjs';
import {voteMass} from './shared-assumptions.mjs';
import {validDay} from '../market/phase15-model.mjs';

const baseObserved=new Set(['on_rrp','srf','sofr','fed_treasuries','fed_assets','us2y','btc']);
const sign=x=>[-1,0,1].includes(x);
const positive=x=>Number.isFinite(x)&&x>0;

// Owner-only alternative to the dated personal comparison. Use only the
// current public paths and aligned historical direction counts. No dated
// valuation, monthly snapshot or previous issue is carried into a new run.
export function weeklyBridge(weekly,paths,extra=[],onDistribution){
 return evaluate(weekly,paths,extra,onDistribution,false);
}

// Each unresolved vote has equal positive and negative mass. The projected
// level is linear in opposition for a fixed path, so its mean needs no
// distribution. Quantiles and joint outcomes still use the full evaluator.
export function weeklyMeans(weekly,paths,groups){
 if(!weekly||!groups.length)return null;
 const horizons=[1,5,10].map(session=>({session,means:{ndx:0,spx:0}}));
 let n=0;
 for(const {extra,profiles} of groups){
  if(profiles.some(p=>p.n!==1))return null;
  const sample=evaluate({...weekly,profiles,n:profiles.length},paths,extra,null,true);
  if(!sample||sample.n!==profiles.length)return null;
  n+=sample.n;
  for(const h of horizons)for(const p of paths){
   const move=p.path[h.session-1]-p.base;
   h.means[p.symbol.toLowerCase()]+=sample.n*p.base+move*(sample.n-(move>0?sample.down:sample.up));
  }
 }
 if(!n||n>weekly.n)return null;
 for(const h of horizons)for(const k of ['ndx','spx'])h.means[k]/=n;
 return {n,horizons};
}

function evaluate(weekly,paths,extra,onDistribution,meanOnly){
 const observed=new Set([...baseObserved,...extra]);
 if(observed.size!==baseObserved.size+extra.length)return null;
 if(!weekly?.profiles?.length||paths?.length!==2)return null;
 const [a,b]=['NDX','SPX'].map(symbol=>paths.find(r=>r.symbol===symbol));
 if(!a||!b||!validDay(a.date)||b.date!==a.date||a.model!==b.model||
    !['yearReview','yearFollow','rollingFollow','rollingDecline'].includes(a.model)||
    ![weekly.first,weekly.through,weekly.start,weekly.end].every(validDay)||
    !(weekly.first<weekly.through&&weekly.through<=weekly.start&&weekly.start<weekly.end&&weekly.end<=a.date))return null;
 const used=new Set(a.ids);
 if(!used.size||used.size!==a.ids.length||used.size!==b.ids.length||new Set(b.ids).size!==used.size||
    b.ids.some(id=>!used.has(id))||[...observed].some(id=>used.has(id))||
    [a,b].some(r=>!positive(r.base)||r.path.length!==10||!r.path.every(positive)))return null;
 const unused=trackerDefinitions.filter(d=>!used.has(d.id));
 if(unused.length+used.size!==47)return null;
 const sizes=new Map();
 for(const d of unused)sizes.set(d.group,(sizes.get(d.group)??0)+1);
 const weight=group=>1/(4*sizes.size*sizes.get(group));
 const residual=unused.filter(d=>!observed.has(d.id)).map(({id,group,label})=>({id,group,label,size:sizes.get(group)}));
 const additions=unused.filter(d=>extra.includes(d.id));
 if(additions.length!==extra.length||weekly.profiles.some(p=>extra.some(id=>!sign(p[id]))))return null;
 const mass=meanOnly?null:voteMass(residual);
 const span=residual.reduce((s,d)=>s+weight(d.group),0);
 if((!meanOnly&&!mass)||weekly.profiles.some(p=>!Number.isSafeInteger(p.n)||p.n<=0||!sign(p.btc)||
  ![p.up,p.down].every(x=>Number.isInteger(x)&&x>=0)||p.up+p.down>4||![0,1].includes(p.policy))||
  weekly.profiles.reduce((n,p)=>n+p.n,0)!==weekly.n)return null;
 const profiles=weekly.profiles.filter(p=>sign(p.fed_assets)&&sign(p.us2y));
 const n=profiles.reduce((sum,p)=>sum+p.n,0),variants=2**residual.length;
 if(!n||!Number.isSafeInteger(n*variants))return null;
 // Every unresolved positive vote reduces opposition to an upward path
 // and increases opposition to a downward path by exactly the same share.
 const bySize=new Map();
 for(const row of residual){
  if(!bySize.has(row.size))bySize.set(row.size,[]);
  bySize.get(row.size).push(row.label);
 }
 const joint=[];
 const sums={n,up:0,down:0};
 for(const p of profiles){
  let up=(p.up+Number(p.fed_assets>0))*weight('liquidity')+
   (Number(p.btc>0)+Number(p.us2y>0))*weight('rates');
  let down=(p.down+Number(p.fed_assets<0))*weight('liquidity')+
   (Number(p.btc<0)+Number(p.us2y<0))*weight('rates');
  for(const {id,group} of additions){
   if(p[id]>0)up+=weight(group);
   if(p[id]<0)down+=weight(group);
  }
  if(meanOnly){
   sums.up+=p.n*(up+span/2);
   sums.down+=p.n*(down+span/2);
   continue;
  }
  for(const {fraction,count} of mass)
   joint.push({up:up+span*fraction,down:down+span*(1-fraction),count:p.n*count,policy:p.policy});
 }
 if(meanOnly)return sums;
 const sets=[null,0,1].flatMap(policy=>{
  const rows=policy===null?joint:joint.filter(r=>r.policy===policy);
  const total=rows.reduce((s,r)=>s+r.count,0);
  if(!total)return [];
  const horizons=[0,4,9].map(i=>{
   const move=r=>r.path[i]-r.base;
   const value=(r,w)=>r.base+move(r)*(1-(move(r)>0?w.down:w.up));
   const points=rows.map(w=>{
    const ndx=value(a,w),spx=value(b,w);
    return {ndx,spx,gap:100*(ndx/a.base-spx/b.base),count:w.count};
   });
   if(policy===null)onDistribution?.([0,4,9].indexOf(i),points,variants);
   let ndxWins=0,spxWins=0;
   for(const p of points){
    if(p.gap>1e-9)ndxWins+=p.count;
    else if(p.gap< -1e-9)spxWins+=p.count;
   }
   const distribution=key=>{
    points.sort((a,b)=>a[key]-b[key]);
    let cumulative=0,median;
    for(const p of points){
     cumulative+=p.count;
     if(cumulative>=total/2){median=p[key];break;}
    }
    return {low:points[0][key],median,high:points.at(-1)[key]};
   };
   // Switching one residual vote from negative to positive shifts both
   // indices by a fixed amount, independent of the other votes' directions.
   const impact=[...bySize].map(([size,labels])=>{
    const unit=1/(4*sizes.size*size);
    const ndx=Math.abs(move(a))*unit,spx=Math.abs(move(b))*unit;
    return {labels,ndx,spx,gap:100*(ndx/a.base-spx/b.base)};
   }).sort((x,y)=>y.ndx+y.spx-x.ndx-x.spx);
   const ndx=distribution('ndx'),spx=distribution('spx'),gap=distribution('gap');
   const widths={};
   for(const [key,d] of Object.entries({ndx,spx,gap})){
    const assumptions=impact.reduce((v,r)=>v+r.labels.length*Math.abs(r[key]),0);
    widths[key]={assumptions,weekly:Math.max(0,d.high-d.low-assumptions)};
   }
   return {session:i+1,ndx,spx,gap,impact,widths,
    ndxWins,spxWins,ties:total-ndxWins-spxWins};
  });
  return [{policy,weeks:total/variants,total,horizons}];
 });
 return {date:a.date,model:a.model,used:used.size,observed:observed.size,residual,variants,n,excluded:weekly.n-n,sets};
}

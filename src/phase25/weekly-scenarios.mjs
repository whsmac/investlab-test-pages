// Private retrospective sensitivity only. No raw values, forecast writes
// or mapping of an unobserved policy decision to an unchanged rate.
const liquidity=['on_rrp','srf','sofr','fed_treasuries'];
const remaining=[...liquidity,'btc','fed_target_range','nasdaq100_forward_pe'];

export function weeklyScenarios(weekly,paired){
 const profiles=weekly?.profiles;
 if(!profiles?.length||paired?.length!==2||paired[0].date!==paired[1].date||
    !(weekly.through<=weekly.start&&weekly.end<=paired[0].date)||
    !['NDX','SPX'].every(symbol=>paired.some(r=>r.symbol===symbol))||
    profiles.some(p=>![0,1].includes(p.policy)||![-1,0,1].includes(p.btc)||
      ![p.up,p.down,p.n].every(Number.isInteger)||p.n<1||Math.min(p.up,p.down)<0||p.up+p.down>4)||
    profiles.reduce((n,p)=>n+p.n,0)!==weekly.n)return null;
 // Only fill slots still unresolved after the owner's file selection.
 const extra=['fed_assets','us2y','m2'].filter(id=>paired[0].unresolved.some(r=>r.id===id));
 const valid=v=>[-1,0,1].includes(v);
 if(extra.includes('m2')&&!valid(weekly.m2?.sign))return null;
 const common=profiles.filter(p=>extra.every(id=>id==='m2'||valid(p[id])));
 const n=common.reduce((a,p)=>a+p.n,0);
 if(!n)return null;
 const indices=[];
 for(const r of paired){
  if(r.version!=='v132'||r.unset!==7+extra.length||r.unresolved.length!==r.unset||r.ranges.length!==10)return null;
  const byId=new Map(r.unresolved.map(t=>[t.id,t]));
  if(![...remaining,...extra].every(id=>byId.has(id)))return null;
  const horizons=[];
  for(const i of [0,4,9]){
   const {value,low,high}=r.ranges[i];
   const width=id=>byId.get(id).widths[i];
   const unit=width('sofr'),btc=width('btc');
   const policy=width('fed_target_range'),pe=width('nasdaq100_forward_pe');
   const additional=extra.reduce((sum,id)=>sum+width(id),0);
   if(!extra.every(id=>Number.isFinite(width(id))&&width(id)>=0))return null;
   if(!liquidity.every(id=>width(id)===unit)||![unit,btc,policy,pe].every(x=>Number.isFinite(x)&&x>=0)||
      ![value,low,high,r.base].every(x=>Number.isFinite(x)&&x>0)||
      Math.abs(high-low-(4*unit+btc+policy+pe+additional))>1e-8)return null;
   const dir=Math.sign(value-r.base);
   const scenarios=common.map(p=>{
    const opposed=dir>0?p.down:p.up;
    const impact=opposed*unit+(dir*p.btc<0?btc:0)+extra.reduce((sum,id)=>{
     const sign=id==='m2'?weekly.m2.sign:p[id];
     return sign*dir<0?sum+width(id):sum;
    },0);
    return {...p,level:value-dir*impact};
   });
   const sets=[null,0,1].flatMap(flag=>{
    const rows=scenarios.filter(p=>flag===null||flag===p.policy);
    const n=rows.reduce((sum,p)=>sum+p.n,0);
    if(!n)return [];
    const levels=rows.map(p=>p.level);
    const mean=rows.reduce((sum,p)=>sum+p.n*p.level,0)/n;
    // Both unassigned votes stay neutral for the mean. Endpoints also
    // include their most adverse combination, with the same denominators.
    return [{flag,n,mean,low:Math.min(...levels)-(dir>0?policy+pe:0),
     high:Math.max(...levels)+(dir<0?policy+pe:0)}];
   });
   horizons.push({session:i+1,sets,policy,pe,dir});
  }
  indices.push({symbol:r.symbol,horizons});
 }
 return {indices,n,extra,excluded:weekly.n-n,m2:extra.includes('m2')?weekly.m2:null,first:weekly.first,through:weekly.through};
}

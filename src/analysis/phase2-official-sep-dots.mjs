import {OFFICIAL_SEP_DOTS} from './phase2-official-sep-dots-data.mjs';
import {officialSepTable1,SEP_TARGETS} from './phase2-official-sep-table1.mjs';

const check=ok=>{if(!ok)throw Error('SEP Figure 2 original distribution mismatch');};
const median=values=>(values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2;
const precisionMatch=(a,b)=>Math.abs(a/100-b)<=.05000001;
const sum=(values)=>values.reduce((a,b)=>a+b,0);

// The graph itself is rounded to 1/8 percentage point, not unrounded participant values.
export function officialSepDots(asOf,{packet=OFFICIAL_SEP_DOTS}={}){
 const all=officialSepTable1('9999-12-31T23:59:59Z');
 const visible=new Set(officialSepTable1(asOf).map(r=>r.releaseDate));
 check(packet?.format==='INVESTLAB_OFFICIAL_SEP_FIGURE2_V1'&&packet.unit==='eighth-percent'&&Array.isArray(packet.releases)&&packet.releases.length===all.length);
 let prior=null;
 const rows=packet.releases.map((release,i)=>{
  const table=all[i];
  check(release.releaseDate===table.releaseDate&&release.pdfSha256===table.pdfSha256&&release.figurePage===4&&release.targets.length===5);
  const targets=release.targets.map((target,j)=>{
   check(target.target===SEP_TARGETS[j]&&Number.isInteger(target.participantCount)&&target.participantCount>=17&&target.participantCount<=18&&Array.isArray(target.dots)&&target.dots.length>0&&target.dots.length<=target.participantCount);
   let last=-1;
   const values=[];
   for(const pair of target.dots){
    check(Array.isArray(pair)&&pair.length===2&&Number.isInteger(pair[0])&&pair[0]>last&&pair[0]<=48&&Number.isInteger(pair[1])&&pair[1]>0&&pair[1]<=target.participantCount);
    last=pair[0];
    for(let k=0;k<pair[1];k++)values.push(pair[0]*12.5);
   }
   check(values.length===target.participantCount);
   const med=median(values),lower=values[0],upper=values.at(-1),central=[values[3],values.at(-4)];
   const t=table.targets.find(x=>x.metric==='federal_funds'&&x.target===target.target);
   check([med,...central,lower,upper].every((x,k)=>precisionMatch(x,[t.median,...t.central,...t.range][k])));
   const mean=sum(values)/values.length,variance=sum(values.map(x=>(x-mean)**2))/values.length;
   const below=values.filter(x=>x<med).length,above=values.filter(x=>x>med).length;
   const p=prior?.targets[j];
   return {target:target.target,participantCount:values.length,medianBp:med,centralBp:central,rangeBp:[lower,upper],populationVarianceBp2:variance,
    below,at:values.length-below-above,above,distribution:target.dots.map(([eighths,count])=>({rateBp:eighths*12.5,count})),
    change:p?{from:prior.releaseDate,medianBp:med-p.medianBp,varianceBp2:variance-p.populationVarianceBp2,participantCount:values.length-p.participantCount,below:below-p.below,above:above-p.above}:null};
  });
  check(sum(targets.map(t=>t.participantCount))===88);
  const row={releaseDate:release.releaseDate,publisherReleaseAt:table.publisherReleaseAt,pdfSha256:release.pdfSha256,figurePage:4,targets,
   firstAvailableVerified:false,marketImpliedAvailable:false,modelEligible:false};
  prior=row;return row;
 });
 return rows.filter(r=>visible.has(r.releaseDate));
}

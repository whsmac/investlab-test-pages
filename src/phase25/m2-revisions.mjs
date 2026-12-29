import {validDay} from '../market/phase15-model.mjs';

// Compare consecutive H.6 publications already decoded by the owner reader.
// The first stored edition of a month need not be its initial release.
// Neither raw values nor a market vote may leave this projection.
export function m2Revisions(item){
 if(item?.binding?.route!=='private-board-h6-existing'||item.archiveCoverage?.complete!==true||
    item.modelEligible!==false||item.estimated!==false)return null;
 const editions=item.editionHistory?.editions;
 if(!Array.isArray(editions)||editions.length<2||editions.at(-1).releaseDate!==item.sourcePublishedOn)return null;
 const ordinal=m=>Number(m.slice(0,4))*12+Number(m.slice(5));
 const results=[];
 let prior;
 for(const e of editions){
  if(!validDay(e.releaseDate)||e.sourceUrl!=='https://www.federalreserve.gov/releases/h6/'+e.releaseDate.replaceAll('-','')+'/'||
     e.rows?.length!==17||e.rows.some((r,i)=>!/^20\d\d-(0[1-9]|1[0-2])$/.test(r.month)||
      r.month>=e.releaseDate.slice(0,7)||!Number.isFinite(+r.value)||+r.value<=0||
      i&&ordinal(r.month)!==ordinal(e.rows[i-1].month)+1))return null;
  if(prior){
   if(prior.releaseDate>=e.releaseDate||prior.rows[1].month!==e.rows[0].month)return null;
   const old=prior.rows.slice(1),next=e.rows.slice(0,-1);
   let raised=0,lowered=0,compared=0,changed=0;
   for(let i=0;i<old.length;i++){
    const d=+next[i].value-Number(old[i].value);
    raised+=Number(d>0);lowered+=Number(d<0);
    // Same definition boundary as the existing 1.5 M2 trend comparison.
    if(i&&old[i-1].month>='2026-07'){
     compared++;
     changed+=Number(Math.sign(old[i].value-old[i-1].value)!==Math.sign(next[i].value-next[i-1].value));
    }
   }
   results.push({prior:prior.releaseDate,date:e.releaseDate,url:e.sourceUrl,first:old[0].month,last:old.at(-1).month,
    raised,lowered,unchanged:old.length-raised-lowered,compared,changed});
  }
  prior=e;
 }
 return results;
}

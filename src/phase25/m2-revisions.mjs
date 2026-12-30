import {validDay} from '../market/phase15-model.mjs';

export const sameBasisFrom='2026-07';

// Compare consecutive H.6 publications already decoded by the owner reader.
// The first stored edition of a month need not be its initial release.
// Neither raw values nor a market vote may leave this projection.
function checkedEditions(item){
 if(item?.binding?.route!=='private-board-h6-existing'||item.archiveCoverage?.complete!==true||
    item.modelEligible!==false||item.estimated!==false)return null;
 const editions=item.editionHistory?.editions;
 if(!Array.isArray(editions)||editions.length<2||editions.at(-1).releaseDate!==item.sourcePublishedOn)return null;
 const ordinal=m=>Number(m.slice(0,4))*12+Number(m.slice(5));
 let prior;
 for(const e of editions){
  if(!validDay(e.releaseDate)||e.sourceUrl!=='https://www.federalreserve.gov/releases/h6/'+e.releaseDate.replaceAll('-','')+'/'||
     e.rows?.length!==17||e.rows.some((r,i)=>!/^20\d\d-(0[1-9]|1[0-2])$/.test(r.month)||
      r.month>=e.releaseDate.slice(0,7)||
      i&&ordinal(r.month)!==ordinal(e.rows[i-1].month)+1))return null;
  if(prior){
   if(prior.releaseDate>=e.releaseDate||prior.rows[1].month!==e.rows[0].month)return null;
  }
  prior=e;
 }
 return editions;
}

// Inspect only the calendar of each original edition. The latest revised
// month series is not evidence of what was published at a historical close.
export function h6Windows(item,ends,asOf){
 if(item?.id!=='m2'||item.private!==true)return null;
 const editions=checkedEditions(item);
 if(!editions)return null;
 const available=editions.filter(e=>e.releaseDate<asOf);
 if(!available.length)return null;
 let matched=0,comparable=0;
 const distinct=new Set();
 for(const end of ends){
  // Unknown release time: never count the release-day close.
  const e=available.findLast(e=>e.releaseDate<end);
  if(!e||Date.parse(end)-Date.parse(e.releaseDate)>42*86400000)continue;
  matched++;
  distinct.add(e.releaseDate);
  if(e.rows.at(-2).month>=sameBasisFrom)comparable++;
 }
 return {matched,comparable,distinct:distinct.size,first:available[0].releaseDate,last:available.at(-1).releaseDate};
}

export function m2Revisions(item){
 const editions=checkedEditions(item);
 if(!editions||editions.some(e=>e.rows.some(r=>!Number.isFinite(+r.value)||+r.value<=0)))return null;
 const results=[];
 let prior;
 for(const e of editions){
  if(prior){
   const old=prior.rows.slice(1),next=e.rows.slice(0,-1);
   let raised=0,lowered=0,compared=0,changed=0;
   for(let i=0;i<old.length;i++){
    const d=+next[i].value-Number(old[i].value);
    raised+=Number(d>0);lowered+=Number(d<0);
    // Same definition boundary as the existing 1.5 M2 trend comparison.
    if(i&&old[i-1].month>=sameBasisFrom){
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

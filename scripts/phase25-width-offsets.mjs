// Pass the four --history-width exports in order. These calendars overlap.
// Retain separate counts and never pool them as independent predictions.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {widthStudy as base} from '../src/analysis/history-width.mjs';

const files=process.argv.slice(2);
if(files.length!==4)throw Error('평가 기준일 네 구간 확인');
const result={};
for(const [i,file] of files.entries()){
 const {widthStudy:s}=await import(pathToFileURL(resolve(file)));
 for(const symbol of ['NDX','SPX']){
  const periods=result[symbol]??=[];
  for(const [j,original] of base[symbol].entries()){
   const {h,width,scheduled}=original;
   const p=s[symbol][j],{fixed:f,offset,from,through,gaps,policy=[]}=p;
   if(h!==p.h||width!==p.width||offset!==i*h/4||scheduled!==f.n+gaps.length||
      (!i?JSON.stringify(original.fixed)!==JSON.stringify(f):through>=periods[j].runs[i-1].through)||
      policy.length!==(f.direct.fed_target_range??0))throw Error('평가 구간 대조 '+symbol+h);
   const block=periods[j]??={h,width,scheduled,gaps,nearest:{},runs:[]};
   for(const [id,x] of Object.entries(p.nearest)){
    if(!f.direct[id]&&(!block.nearest[id]||block.nearest[id].missing>x.missing))
     block.nearest[id]={...x,offset};
   }
   const {n,hits,up,error,hold,direct}=f;
   block.runs.push({offset,from,through,n,hits,up,error,hold,direct:Object.keys(direct),policy});
  }
 }
}
console.log('export const offsetStudy='+JSON.stringify(result,null,1)+';');

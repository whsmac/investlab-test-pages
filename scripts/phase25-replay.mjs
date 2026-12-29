// Offline diagnostic only. A current snapshot cannot establish historical
// publication time, revisions or the accuracy of issued forecasts.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {forecast,models,proposal} from '../src/analysis/phase25-market-forecast.mjs';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';

// A single dated context cannot be projected into earlier forecast windows.
const historicalModels=Object.entries(models).filter(([id])=>!['contextual','sentiment','scenario','earnings'].includes(id));
export function replay(rows,items){
 const windows=[],held=[];
 const {horizon}=proposal;
 // Last 25 complete, nonoverlapping 10-session outcomes. Identical sample for all models.
 for(let end=rows.length-1-25*horizon;end+horizon<rows.length;end+=horizon){
  if(end<0)continue;
  const history=rows.slice(0,end+1),latest=history.at(-1);
  const asOf=latest.date;
  const visible=new Map([...items].map(([id,item])=>[id,{...item,rows:item.rows.filter(r=>
   r.date<=asOf&&(!r.availableOn||r.availableOn<=asOf)&&(!r.verifiedAvailableAt||r.verifiedAvailableAt.slice(0,10)<=asOf))}]));
  const predictions=historicalModels.map(([id,name])=>{
   const f=forecast(history,id,visible);
   const evidence=f.coverage?.used.map(({id,date,previousDate,source,estimated})=>({id,date,previousDate,source,estimated}))??[];
   return {id,name,estimate:f.estimates.at(-1)?.close,inputs:evidence.map(v=>v.id),evidence};
  });
  if(predictions.some(p=>!Number.isFinite(p.estimate))){held.push({asOf,reason:'모델 공통 표본 부족'});continue;}
  const actual=rows[end+horizon];
  if(rows.slice(end+1,end+horizon+1).some((r,i)=>Date.parse(r.date)-Date.parse(rows[end+i].date)>7*86400000)){
   held.push({asOf,reason:'거래일 공백'});continue;
  }
  windows.push({asOf,through:actual.date,base:latest.close,reported:actual.close,predictions});
 }
 const scores=historicalModels.map(([id],j)=>{
  const errors=windows.map(w=>Math.abs(100*(w.predictions[j].estimate/w.reported-1)));
  const hits=windows.filter(w=>Math.sign(w.predictions[j].estimate-w.base)===Math.sign(w.reported-w.base)).length;
  return {id,hits,n:windows.length,mapePct:errors.length?errors.reduce((a,b)=>a+b,0)/errors.length:null};
 });
 const flatMapePct=windows.length?windows.reduce((sum,w)=>sum+Math.abs(100*(w.base/w.reported-1)),0)/windows.length:null;
 return {windows,held,scores,flatMapePct,excluded:['contextual','sentiment','scenario','earnings']};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(!process.argv[2])throw Error('게시 자료 경로 필요');
 const {indices,items,reads}=await publishedSnapshot(process.argv[2]);
 const previous=process.argv[3]==='--previous';
 if(process.argv[3]&&!previous)throw Error('지원 옵션은 --previous 입니다.');
 const results=Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,replay(previous?rows.slice(0,-25*proposal.horizon):rows,items)]));
 console.log(JSON.stringify({scope:'제안 · 현 게시본 관측일 기준 사후 비교 · 실제 발행 실적 제외',
  source:'Yahoo Finance 보고 · 연준 H.10 DEXKOUS 보고',reads:Object.fromEntries(reads),results},null,2));
}

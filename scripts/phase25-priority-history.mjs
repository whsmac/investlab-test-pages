import {readFileSync} from 'node:fs';
// Run phase25-horizons with offset 20, then pass its phase25-ranking output as argv[3]. argv[4] is the current phase25-horizons JSON.
import {pathToFileURL} from 'node:url';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {study} from '../src/analysis/forecast-study.mjs';
import {forecast,horizons} from '../src/analysis/phase25-market-forecast.mjs';
import {modelRoles} from '../src/phase25/model-roles.mjs';
import {nextIndexSession} from '../src/phase25/index-sessions.mjs';

const {study:prior}=await import(pathToFileURL(process.argv[3]));
const {indices,items}=await publishedSnapshot(process.argv[2],new Date(),new Map());
const oldItems=new Map([...items].map(([id,item])=>[id,{...item,rows:(item.rows??[]).filter(v=>v.date<=prior.asOf)}]));
const ranking=prior.ranking.map(({id,score})=>({id,score}));
if(new Set(ranking.map(v=>v.id)).size!==study.ranking.length||ranking.length!==study.ranking.length)throw Error('모델 목록 확인');
const replay=JSON.parse(readFileSync(process.argv[4],'utf8'));
if(replay.asOf!==study.asOf||replay.from!==study.from)throw Error('모의 기준일 확인');
const periods={};
for(const [symbol,rows] of indices){
 if(rows.at(-21).date!==prior.asOf||rows.at(-1).date!==study.asOf||
   rows.slice(-20).some((r,i)=>nextIndexSession(rows.at(i-21).date)!==r.date))throw Error('순위 기준일 확인');
 periods[symbol]={};
 for(const {id,stats} of prior.ranking){
  const current=study.ranking.find(v=>v.id===id);
  periods[symbol][id]={};
  for(const h of horizons){
   function inputs(data,source){
    const result=id==='institution'?null:forecast(data,id,source,false,h);
    const roles=modelRoles(symbol,id,result);
    if(new Set(roles.map(v=>v.id)).size!==47)throw Error('지표 목록 확인');
    return roles.filter(v=>v.role==='직접 입력').map(v=>v.id);
   }
   const before=inputs(rows.slice(0,-20),oldItems),after=inputs(rows,items);
   const {n,points,ready}=stats[symbol].find(v=>v.h===h);
   if(id!=='institution'&&(!!before.length!==ready||!!after.length!==current.stats[symbol].find(v=>v.h===h).ready))throw Error('산출 여부 불일치');
   const samples=replay.results[symbol].find(v=>v.id===id&&v.horizon===h)?.samples??[];
   if(samples.length!==current.stats[symbol].find(v=>v.h===h).n)throw Error('표본 수 확인');
   const frequency={};
   for(const sample of samples){
    if(!sample.direct?.length||new Set(sample.direct).size!==sample.direct.length)throw Error('모의 직접 입력 확인');
    for(const key of sample.direct)frequency[key]=(frequency[key]??0)+1;
   }
   periods[symbol][id][h]={n,points,frequency,before:before.length,after:after.length,
    added:after.filter(v=>!before.includes(v)),removed:before.filter(v=>!after.includes(v))};
  }
 }
}
console.log('export const priorityHistory='+JSON.stringify({asOf:study.asOf,previous:prior.asOf,ranking,periods},null,1)+';');

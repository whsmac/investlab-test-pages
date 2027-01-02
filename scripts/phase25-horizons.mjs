// Offline walk-forward diagnostics. Never persist simulations in the issue archive.
import {modelRoles} from '../src/phase25/model-roles.mjs';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {researchIds,forecast,horizons,models} from '../src/analysis/phase25-market-forecast.mjs';
import {consecutiveIndexCloses,nextIndexSession} from '../src/phase25/index-sessions.mjs';
import {pathToFileURL} from 'node:url';

export function verifyHorizons(rows,items,rolling=false,symbol,span=720){
 const results=[];
 const candidates=researchIds.filter(id=>id!=="institution");
 for(const horizon of rolling?[120,240]:horizons){
  // Same trailing sessions, non-overlapping outcomes within each horizon.
  const series=candidates.map(model=>({id:model,model:models[model],horizon,ready:forecast(rows,model,items,false,horizon).estimates.length===horizon,samples:[],held:[]}));
  for(let i=rows.length-span-1;i>=0&&i+horizon<rows.length;i+=rolling?20:horizon){
   const history=rows.slice(0,i+1),base=rows[i],end=rows[i+horizon];
   const clean=rows.slice(i+1,i+1+horizon).every((v,j)=>consecutiveIndexCloses(rows[i+j],v,7)&&nextIndexSession(rows[i+j].date)===v.date);
   const through=new Map([...items].map(([id,item])=>[id,{...item,rows:(item.rows??[]).filter(r=>r.date<=base.date)}]));
   for(const [j,id] of candidates.entries()){
    const f=forecast(history,id,through,true,horizon);
    if(!clean||f.estimates.length!==horizon){
     series[j].held.push({date:base.date,reason:clean?(f.coverage?.hold??'사례 부족'):'종가 공백'});continue;
    }
    if(f.cases.some(c=>c.outcomeEnd>=f.actual[0].date||c.futurePathPct.length!==horizon))throw Error('사례 기간 중복');
    const predicted=f.estimates.at(-1).close;
    series[j].samples.push({direct:symbol?modelRoles(symbol,id,f).filter(v=>v.role==='직접 입력').map(v=>v.id):undefined,asOf:base.date,date:end.date,base:base.close,predicted,actual:end.close,
     holdError:100*Math.abs(base.close/end.close-1),correct:Math.sign(predicted-base.close)===Math.sign(end.close-base.close),error:100*Math.abs(predicted/end.close-1)});
   }
  }
  for(const row of series){
   const n=row.samples.length;
   row.mape=n?row.samples.reduce((s,r)=>s+r.error,0)/n:null;
   row.holdMape=n?row.samples.reduce((s,r)=>s+r.holdError,0)/n:null;
   row.hits=row.samples.filter(r=>r.correct).length;
   results.push(row);
  }
 }
 return results;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {indices,items}=await publishedSnapshot(process.argv[2],new Date(),new Map());
 const offset=Number(process.argv[3]??0);
 if(!Number.isInteger(offset)||offset<0||[...indices.values()].some(r=>r.length<721+offset))throw Error('평가 기간 확인');
 if(offset){
  for(const [symbol,rows] of indices)indices.set(symbol,rows.slice(0,-offset));
  const cutoff=indices.get('NDX').at(-1).date;
  for(const [id,item] of items)items.set(id,{...item,rows:(item.rows??[]).filter(v=>v.date<=cutoff)});
 }
 if(indices.get('NDX').at(-1).date!==indices.get('SPX').at(-1).date)throw Error('평가 기준일 불일치');
 console.log(JSON.stringify({scope:'1.5 저장본 사후 모의 · 실제 발행 성과 제외',source:'Yahoo Finance 보고 종가 · 트래커 저장본',
  rolling:Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,verifyHorizons(rows,items,true)])),
  from:indices.get("NDX").at(-721).date,asOf:indices.get("NDX").at(-1).date,results:Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,verifyHorizons(rows,items,false,symbol)]))},null,2));
}

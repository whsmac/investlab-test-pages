import {forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {modelRoles,inputEvidence} from '../src/phase25/model-roles.mjs';

const ids=new Set(trackerDefinitions.map(x=>x.id));

// Recompute from each origin. The third pass changes the comparison history,
// so only the first two passes are expected to use identical pattern windows.
export function inputBridge(symbol,recent,full,items,h,replay){
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const samples=[];
 for(let remaining=720;remaining>=0;remaining-=h){
  const rows=recent.slice(0,recent.length-remaining),origin=rows.at(-1).date;
  const history=full.slice(0,full.length-remaining);
  if(history.at(-1).date!==origin)throw Error('기준일 연결 확인');
  const clipped=new Map([...items].map(([key,item])=>[key,item.rows?.length?
   {...item,rows:item.rows.filter(r=>r.date<=origin)}:item]));
  const f=forecast(rows,'consensus',clipped,true,h);
  const roles=modelRoles(symbol,'consensus',f);
  if(roles.length!==ids.size||roles.some(v=>!ids.has(v.id)))throw Error('지표 연결 확인');
  const local={predicted:f.estimates.at(-1)?.close??null,cases:f.matches,
   direct:roles.filter(x=>x.role==='직접 입력').map(x=>x.id)};
  function archived(v){
   if(v.inputs.some(x=>x.date>origin||x.previousDate>=x.date||x.published>origin||
    !ids.has(x.id)||!x.source||typeof x.estimated!=='boolean'||x.comparable<v.minimum))
    throw Error('보관본 입력 확인 '+origin);
   return {predicted:v.predicted,cases:v.cases,direct:v.predicted==null?[]:[...new Set([index,...v.inputs.map(x=>x.id)])]};
  }
  const a=replay(rows,h),b=replay(history,h);
  if(JSON.stringify(a.windows)!==JSON.stringify(f.cases.map(c=>[c.start,c.end,c.outcomeEnd])))throw Error('비교 사례 변경');
  const series=[local,archived(a),archived(b)];
  if(!remaining){
   const sources=inputEvidence(symbol,f,clipped);
   const latest=series.map(({direct,cases},i)=>{
    if(!i)return {direct,cases,evidence:Object.fromEntries(roles.map(x=>[x.id,{role:x.role,text:sources.get(x.id)??x.reason}]))};
    const v=i===1?a:b;
    const evidence={};
    if(direct.length)evidence[index]='Yahoo Finance 보고 종가 · '+origin;
    for(const x of [...v.inputs,...v.held]){
     if(!ids.has(x.id)||x.id===index||!x.date)continue;
     if(x.date>origin||x.published>origin)throw Error('근거 시점 확인');
     evidence[x.id]=x.source+' · '+x.previousDate+' → '+x.date+' · '+(x.estimated?'추정':'보고')+
      ' · 비교 '+x.comparable+'건 / 최소 '+v.minimum+'건';
    }
    return {direct,cases,evidence};
   });
   return {h,origin,latest,
   scheduled:samples.length,totals:series.map((_,i)=>score(samples,i)),
   common:series.map((_,i)=>score(samples.filter(x=>x.series.every(v=>v.predicted!=null)),i))};
  }
  const base=rows.at(-1).close,actual=recent[rows.length-1+h].close;
  samples.push({base,actual,series});
 }
}

function score(samples,i){
 let n=0,hits=0,up=0,error=0,hold=0;
 const direct=new Set();
 for(const {base,actual,series} of samples){
  const v=series[i];
  if(v.predicted==null)continue;
  if(![base,actual,v.predicted].every(x=>Number.isFinite(x)&&x>0))throw Error('종가 확인');
  v.direct.forEach(id=>direct.add(id));
  n++;up+=Number(actual>base);
  hits+=Number(Math.sign(v.predicted-base)===Math.sign(actual-base));
  error+=100*Math.abs(v.predicted/actual-1);
  hold+=100*Math.abs(base/actual-1);
 }
 return {n,hits,up,error:n?+(error/n).toFixed(4):null,hold:n?+(hold/n).toFixed(4):null,direct:[...direct]};
}

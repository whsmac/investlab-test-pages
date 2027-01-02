import {forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {modelRoles,inputEvidence} from '../src/phase25/model-roles.mjs';

const ids=new Set(trackerDefinitions.map(x=>x.id));

// Recompute from each origin. The third pass changes the comparison history,
// so only the first two passes are expected to use identical pattern windows.
export function inputBridge(symbol,recent,full,items,h,replay){
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const samples=[],earlier=[];
 // Reserve the most recent 720 sessions for the existing comparison. At
 // every older origin the reader sees only the prefix ending on that day.
 if(full.length<=4800||full.slice(-4801).some((row,i,a)=>!(row.close>0)||i&&row.date<=a[i-1].date))
  throw Error('장기 평가 이력 확인');
 for(let remaining=4800;remaining>720;remaining-=h){
  const history=full.slice(0,-remaining);
  const v=replay(history,h),origin=history.at(-1).date;
  const direct=new Set(v.predicted==null?[]:[index,...v.inputs.map(x=>x.id)]);
  if(v.inputs.some(x=>!ids.has(x.id)||x.date>origin||x.previousDate>=x.date||x.published>origin||
      !x.source||typeof x.estimated!=='boolean'||x.comparable<v.minimum))throw Error('장기 입력 시점 확인 '+origin);
  const reference=new Set([...v.inputs,...v.held].filter(x=>x.date&&x.date<=origin&&
   (!x.published||x.published<=origin)&&!direct.has(x.id)).map(x=>x.id));
  earlier.push({base:history.at(-1).close,actual:full[history.length+h-1].close,
   series:[{predicted:v.predicted,direct:[...direct],reference}]});
 }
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
   const past=score(earlier,0);
   const rolesById=Object.fromEntries([...ids].map(id=>[id,[
    earlier.filter(s=>s.series[0].direct.includes(id)).length,
    earlier.filter(s=>s.series[0].reference.has(id)).length
   ]]));
   return {h,origin,latest,extension:{start:full.at(-4801).date,end:full.at(-721).date,
    scheduled:earlier.length,past,rolesById,combined:score([...earlier,...samples.map(s=>({...s,series:[s.series[2]]}))],0)},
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

// Research only. Dates are exchange sessions, not verified Fed release dates.
// Use the same weekly cutoff at the forecast origin and at every matched end.
export function weeklyFx(read,history){
 const day=86400000,iso=t=>new Date(t).toISOString().slice(0,10);
 const pairs=new Map();
 let monday,count=0;
 for(const {date} of history){
  const t=Date.parse(date),start=t-((new Date(t).getUTCDay()+6)%7)*day;
  if(start!==monday){monday=start;count=0;}
  // The exchange can open on Monday federal holidays. Do not count
  // Columbus Day or Veterans Day (including Sunday observance) as a release day.
  const md=iso(start).slice(5);
  if(t===start&&((md>='10-08'&&md<='10-14')||md==='11-11'||md==='11-12'))continue;
  if(++count<2)continue;
  // Last reported pair ending on Friday, or Thursday in a shortened week.
  const pair=read(iso(start-3*day))??read(iso(start-4*day));
  if(!pair||pair.estimated||pair.source!=='Federal Reserve H.10 DEXKOUS'||
     pair.previousDate<iso(start-7*day)||pair.previousDate>=pair.date||
     pair.date>=iso(start)||pair.date<iso(start-4*day))continue;
  pairs.set(date,{...pair,source:pair.source+' · 전주 마지막 관측 쌍, 다음 주 두 번째 지수 거래일부터 사용 가정(연방 휴일 월요일 제외)'});
 }
 return date=>pairs.get(date);
}

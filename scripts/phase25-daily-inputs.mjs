import {minimumCases} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

// Count input use, never outcomes. Consecutive forecast windows overlap.
export function dailyInputs(full,symbol,h,replay,observed){
 if(full.length<240)throw Error('최근 240거래일 확인');
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const usage=Object.fromEntries(trackerDefinitions.map(d=>[d.id,{n:0,short:0}]));
 let ready=0,caseShort=0,inputShort=0;
 for(let i=full.length-240;i<full.length;i++){
  const date=full[i].date;
  const result=replay(full.slice(0,i+1),h);
  observed?.(date,result);
  if(result.predicted==null){
   if(result.cases<minimumCases[h])caseShort++;
   else inputShort++;
   continue;
  }
  ready++;
  const ids=new Set([index]);
  for(const v of result.inputs){
   if(!usage[v.id]||v.date>date||v.published>date||v.previousDate>=v.date||v.comparable<result.minimum)throw Error('시점·비교 수 확인 '+v.id);
   if(v.id==='sp500_forward_pe'){
    const u=usage[v.id];
    const editions=u.editions??=[];
    let e=editions.find(x=>x.source===v.source);
    if(!e){
     e={source:v.source,estimated:v.estimated,n:0};
     editions.push(e);
    }
    e.n++;
    Object.assign(e,{asOf:date,date:v.date,published:v.published,comparable:v.comparable,minimum:result.minimum});
   }
   ids.add(v.id);
  }
  for(const id of ids){
   const row=usage[id];
   row.n++;
   row.first??=date;
   row.last=date;
  }
  for(const v of result.held)if(v.date&&!ids.has(v.id)&&usage[v.id]){
   const row=usage[v.id];
   row.short++;
   const gap=result.minimum-v.comparable;
   if(gap>0&&(!row.nearest||gap<=row.nearest.minimum-row.nearest.comparable))
    row.nearest={date,comparable:v.comparable,minimum:result.minimum};
  }
 }
 return {h,caseShort,inputShort,from:full.at(-240).date,through:full.at(-1).date,ready,usage};
}

// Pick the earliest eligible origin before reading its outcome. Overlapping
// forecasts and forecasts still awaiting a close never enter the average.
export function restoredMaturities(rows,h,forecasts){
 const result={matured:0,pending:0,n:0,hits:0,up:0,better:0,windows:[]};
 let end=-1,error=0,hold=0;
 for(let i=0;i<rows.length;i++){
  const {date,close:base}=rows[i];
  if(!forecasts.has(date))continue;
  const predicted=forecasts.get(date);
  if(!Number.isFinite(predicted)||predicted<=0)throw Error('전망값 확인');
  if(i+h>=rows.length){result.pending++;continue}
  result.matured++;
  if(i<end)continue;
  end=i+h;
  const {date:through,close:actual}=rows[end];
  if(![base,actual].every(v=>Number.isFinite(v)&&v>0))throw Error('기준·만기 종가 확인');
  const a=100*Math.abs(predicted-actual)/actual,b=100*Math.abs(base-actual)/actual;
  result.n++;error+=a;hold+=b;
  result.up+=Number(actual>base);
  result.hits+=Number(Math.sign(predicted-base)===Math.sign(actual-base));
  result.better+=Number(a<b);
  result.windows.push({date,through,error:+a.toFixed(4),hold:+b.toFixed(4)});
 }
 if(result.pending+result.matured!==forecasts.size)throw Error('기준일 대조 필요');
 if(result.n)Object.assign(result,{error:+(error/result.n).toFixed(4),hold:+(hold/result.n).toFixed(4)});
 return result;
}

// Fix the maturity calendar before looking at returns. Historical forecasts
// only receive the prefix ending h sessions before each reported close.
export function matureInputs(full,symbol,h,replay){
 if(full.length<240+h)throw Error('만기 구간 확인');
 const forecasts=new Map(),sources=new Map();
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const origins=full.slice(0,-h);
 const audit=dailyInputs(origins,symbol,h,replay,(date,r)=>{
  if(r.predicted==null)return;
  forecasts.set(date,r.predicted);
  const inputs=[{id:index,date,source:'Yahoo Finance · 1.5 지수 종가',estimated:false},...r.inputs.filter(x=>x.id!==index)];
  for(const v of inputs){
   if(!v.source||typeof v.estimated!=='boolean'||!v.date||v.date>date||v.published>date)
    throw Error('지표 근거 확인 '+v.id+' '+date);
   const key=JSON.stringify([v.id,v.source,v.estimated]);
   const entry=sources.get(key)??{id:v.id,source:v.source,estimated:v.estimated,n:0};
   entry.n++;
   entry.date=v.date;
   entry.asOf=date;
   sources.set(key,entry);
  }
 });
 const settlement=restoredMaturities(full,h,forecasts);
 if(settlement.pending||settlement.matured!==audit.ready)throw Error('만기 대조 누락');
 return {from:audit.from,through:audit.through,firstMaturity:full.at(-240).date,lastMaturity:full.at(-1).date,
  sources:[...sources.values()],reference:Object.fromEntries(Object.entries(audit.usage).filter(([,r])=>r.short).map(([k,r])=>[k,r.short])),settlement};
}

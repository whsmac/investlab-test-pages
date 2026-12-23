import {parseManualEventCsv,describeManualVolume} from './phase2-manual-event-csv.mjs';
// Local-only detail of exact selected cases. No new selection, no actual forecast.
const finite=Number.isFinite,req=(ok,m)=>{if(!ok)throw Error(m);},pct=(a,b)=>100*(a/b-1);
export const CASE_MA_PERIODS=Object.freeze([20,60,120,240]);
const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const macro=e=>e?{dailyDate:e.dailyDate,vix:e.vix,yieldPct:e.yieldPct,m2DocumentDate:e.m2DocumentDate,m2PeriodEnd:e.m2PeriodEnd,m2YoyPct:e.m2YoyPct,sourceVerified:false}:null;
// Descriptive date guard only. Calendar dates cannot establish intraday availability.
function environmentAt(row){
 const e=row.environment;
 if(!e)return null;
 const daily=validDay(e.dailyDate)&&e.dailyDate<=row.date;
 const monthly=validDay(e.m2DocumentDate)&&validDay(e.m2PeriodEnd)&&e.m2PeriodEnd<=e.m2DocumentDate&&e.m2DocumentDate<=row.date;
 return {dailyDate:daily?e.dailyDate:null,vix:daily&&finite(e.vix)?e.vix:null,yieldPct:daily&&finite(e.yieldPct)?e.yieldPct:null,
  m2DocumentDate:monthly?e.m2DocumentDate:null,m2PeriodEnd:monthly?e.m2PeriodEnd:null,m2YoyPct:monthly&&finite(e.m2YoyPct)?e.m2YoyPct:null,
  dailyHeld:!daily,monthlyHeld:!monthly,sourceVerified:false};
}
export function createOverviewCaseCollector(features,rawRows){
 const dates=new Map(features.map((r,i)=>[r.date,i])),rawIndex=new Map(rawRows.map((r,i)=>[r.date,i])),needed=new Set();
 // 240-day SMA is descriptive only. Missing supplied sessions invalidate it.
 const prefix=[0],missing=[0];
 for(const r of rawRows){prefix.push(prefix.at(-1)+(r.close??0));missing.push(missing.at(-1)+Number(!finite(r.close)));}
 const evidence=i=>{const f=features[i],j=rawIndex.get(f.date);const ma240=j>=239&&missing[j+1]===missing[j-239]?(prefix[j+1]-prefix[j-239])/240:null;
  return {index:i,date:f.date,close:f.close,ma:Object.fromEntries(CASE_MA_PERIODS.map(n=>[n,n===240?ma240:f.ma?.[n]??null])),volume:null,environment:macro(f.environment)};
 };
 function collect(result){
  const qEnd=dates.get(result.asOf),qStart=qEnd-result.window+1;
  const models={};
  for(const [id,m] of Object.entries(result.models??{})){
   req(m.matches.length===m.matchCount&&m.matches.length<=30,'사례 수 불일치');
   models[id]=m.matches.map((c,k)=>{
    const a=dates.get(c.start),b=dates.get(c.end),out=dates.get(c.outcomeEnd);
    req([qEnd,qStart,a,b,out].every(Number.isInteger)&&qStart>=0&&a>=0&&b-a+1===result.window&&out-b===result.horizon&&out<qStart&&features[a].segment===features[out].segment&&features[qStart].segment===features[qEnd].segment,'사례 시점 또는 구간 오류');
    req(Array.isArray(c.futurePathPct)&&c.futurePathPct.length===result.horizon&&c.futurePathPct.every((x,j)=>finite(x)&&Math.abs(x-pct(features[b+j+1].close,features[b].close))<1e-8),'사례 경로 불일치');
    req(finite(c.score)&&Array.isArray(c.components)&&c.components.length===3&&c.components.every(finite),'사례 거리 오류');
    for(let i=a;i<=out;i++)needed.add(i);for(let i=qStart;i<=qEnd;i++)needed.add(i);
    return {rank:k+1,startIndex:a,endIndex:b,outIndex:out,start:c.start,end:c.end,outcomeEnd:c.outcomeEnd,score:c.score,components:[...c.components],futurePathPct:[...c.futurePathPct]};
   });
  }
  return {queryStartIndex:Number.isInteger(qStart)&&qStart>=0?qStart:null,queryEndIndex:qEnd??null,models};
 }
 return {collect,evidence:()=>[...needed].sort((a,b)=>a-b).map(evidence)};
}
export function overviewCaseList(snapshot,periodId,modelId){
 const p=snapshot.periods?.find(x=>x.id===periodId),m=p?.models?.find(x=>x.id===modelId),cs=p?.caseWindow?.models?.[modelId];
 if(!Array.isArray(cs)||!m||cs.length!==m.count||cs.length>30)return [];
 return cs;
}
export function readOverviewCase(snapshot,periodId,modelId,rank){
 req(['NDX','SPX'].includes(snapshot.ticker)&&['A','B','C','D'].includes(modelId)&&Number.isInteger(rank)&&rank>0,'사례 선택 오류');
 const p=snapshot.periods.find(x=>x.id===periodId),cases=overviewCaseList(snapshot,periodId,modelId),c=cases[rank-1],q=p?.caseWindow;
 req(c&&c.rank===rank&&q&&[c.startIndex,c.endIndex,c.outIndex,q.queryStartIndex,q.queryEndIndex].every(Number.isInteger)&&c.startIndex>=0&&c.endIndex-c.startIndex+1===p.window&&c.outIndex-c.endIndex===p.horizon&&c.outIndex<q.queryStartIndex&&q.queryEndIndex-q.queryStartIndex+1===p.window,'사례 범위 오류');
 const source=snapshot.caseEvidence;
 req(Array.isArray(source)&&source.length<=12000&&new Set(source.map(r=>r.index)).size===source.length,'사례 관측자료 오류');
 const by=new Map(source.map(r=>[r.index,r]));
 const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>{const r=by.get(a+i);req(r&&finite(r.close)&&r.close>0&&validDay(r.date),'사례 관측 누락');return r;});
 const historical=range(c.startIndex,c.outIndex),current=range(q.queryStartIndex,q.queryEndIndex),anchor=historical[p.window-1],last=current.at(-1);
 req([historical,current].every(rows=>rows.every((r,i)=>!i||r.date>rows[i-1].date)),'사례 관측일 순서 오류');
 req(historical[0].date===c.start&&anchor.date===c.end&&historical.at(-1).date===c.outcomeEnd&&c.outcomeEnd<current[0].date&&last.date===snapshot.asOf&&last.close===snapshot.close,'사례 기준 불일치');
 req(c.futurePathPct.length===p.horizon&&c.futurePathPct.every((x,i)=>Math.abs(x-pct(historical[p.window+i].close,anchor.close))<1e-8),'선택 사례 경로 불일치');
 const actual=historical.map(r=>({date:r.date,close:r.close,...Object.fromEntries(CASE_MA_PERIODS.map(n=>['ma'+n,r.ma?.[n]??null]))}));
 const comparison=historical.map((r,i)=>({date:i<p.window-1?'D'+(i-p.window+1):i===p.window-1?'D0':'D+'+(i-p.window+1),historical:100*(r.close/anchor.close),current:i<p.window?100*(current[i].close/last.close):null,pastDate:r.date,currentDate:i<p.window?current[i].date:null}));
 let peak=100,mdd=0;for(const x of c.futurePathPct){peak=Math.max(peak,100+x);mdd=Math.min(mdd,100*((100+x)/peak-1));}
 return {ticker:snapshot.ticker,periodId,modelId,rank,caseCount:cases.length,aggregated:!!p.models.find(m=>m.id===modelId)?.medianPath,caseRef:c,currentStart:current[0].date,currentEnd:last.date,actual,comparison,anchorIndex:p.window-1,anchorClose:anchor.close,currentClose:last.close,caseEnvironment:environmentAt(anchor),currentEnvironment:environmentAt(last),caseMA:anchor.ma,currentMA:last.ma,terminal:c.futurePathPct.at(-1),maxRise:Math.max(0,...c.futurePathPct),maxDrop:Math.min(0,...c.futurePathPct),mdd,volumeAvailable:false,calendarVerified:false,modelEligible:false};
}

// Optional evidence belongs to the open comparison only, never the price snapshot.
export function compareCaseVolume(detail,raw,options={}){
 const {ticker,caseRef,anchorClose,currentEnd,currentClose}=detail;
 req(options.ticker===ticker,'선택한 지수와 거래량 지수가 다릅니다.');
 const series=parseManualEventCsv(raw,{...options,through:currentEnd}).series[ticker];
 const dates=[caseRef.end,currentEnd];
 const result=describeManualVolume(series,dates);
 req(result,'Date,Close,Volume 세 열이 필요합니다.');
 const prices=new Map(series.segments.flat().map(row=>[row.date,row.close]));
 for(const [i,expected] of [anchorClose,currentClose].entries()){
  req(prices.get(dates[i])===expected,dates[i]+' 종가 누락 또는 불일치');
 }
 const [past,current]=result.rows;
 const change=past.volume>0&&current.volume!==null?pct(current.volume,past.volume):null;
 return {...result,changePct:finite(change)?change:null};
}

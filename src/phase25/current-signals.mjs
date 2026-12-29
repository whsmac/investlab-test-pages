import edition from './reviewed-edition.mjs';
import {yahooBase,yahooHistory} from '../market/phase15-yahoo-vix.mjs';
import {byId} from '../market/phase15-registry.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Attach a reviewed edition to this exact published read. Never broadcast a
// recent snapshot to past pattern dates, private readers or copied replay maps.
const editions=new WeakMap();
const fred={dow:'DJIA',nasdaq:'NASDAQCOM',sox:'NASDAQSOX'};
const day=86400000;
export function bindCurrentSignals(items,indices,generatedOn,today){
 editions.delete(items);
 const {date,start,moves,weekly,reviewed}=edition;
 const now=today.toISOString().slice(0,10);
 if(generatedOn!==reviewed||now!==reviewed||date>=reviewed||start>=date||
    ![date,start,weekly.date,weekly.published,reviewed].every(validDay)||
    weekly.date>weekly.published||weekly.published>reviewed||
    Date.parse(date)-Date.parse(weekly.date)>7*day||weekly.date>date)return;
 const [a,b]=yahooBase.slice(-2);
 if(!a||!b||b[0]!==date||a[0]>=date||Date.parse(date)-Date.parse(a[0])>4*day||
    ![a[1],b[1]].every(v=>Number.isFinite(v)&&v>0))return;
 const anchors=[];
 for(const [id,symbol] of [['sp500','SPX'],['nasdaq100','NDX']]){
  const anchor=moves.find(m=>m.id===id),rows=indices.get(symbol);
  if(anchor?.symbol!==symbol||rows?.at(-1)?.date!==date||rows.at(-2)?.date!==a[0])return;
  const first=rows.find(r=>r.date===start),last=rows.at(-1);
  if(!first||Number(((last.close/first.close-1)*100).toFixed(4))!==anchor.change)return;
  anchors.push(rows);
 }
 const signals=[];
 function add(id,previousDate,end,value,unit,source,url,description,invert=false){
  const {label,group}=byId.get(id);
  signals.push({id,label,group,previousDate,date:end,fields:[value],unit,source,url,description,
   estimated:false,currentOnly:true,sign:Math.sign(value)*(invert?-1:1)});
 }
 for(const [id,series] of Object.entries(fred)){
  const m=moves.find(r=>r.id===id);
  if(!m?.url||new URL(m.url).searchParams.get('id')!==series||!(Date.parse(m.retrievedAt)<=today.getTime()))return;
  add(id,start,date,m.change,'%','FRED '+series,m.url,'1개월 수익률');
 }
 for(const id of ['bank_reserves','tga']){
  const metric=weekly.averages.find(r=>r.id===id);
  if(!metric)return;
  add(id,new Date(Date.parse(weekly.date)-7*day).toISOString().slice(0,10),weekly.date,
   metric.change,'USD 백만','연준 H.4.1 · '+weekly.published+' 발표',weekly.url,'주간 일평균 증감',id==='tga');
 }
 add('vix',a[0],date,b[1]-a[1],'포인트','Yahoo Finance ^VIX',yahooHistory,'종가 증감',true);
 if(signals.some(s=>!Number.isFinite(s.sign)))return;
 editions.set(items,{anchors,signals,date,reviewed});
}

// Half the move stays with v3. The other half is discounted by the mean
// opposing fraction across index breadth, liquidity and volatility.
export function currentAdjustment(items,rows,coverage,path){
 const data=editions.get(items);
 if(!data?.anchors.includes(rows)||rows.at(-1)?.date!==data.date||!path.length||
    !['sp500','nasdaq100'].every(id=>coverage.used.some(s=>s.id===id&&s.date===data.date))||
    data.signals.some(s=>coverage.used.some(u=>u.id===s.id)))return null;
 const groups=['indices','liquidity','risk'].map(g=>data.signals.filter(s=>s.group===g));
 const factors=path.map(v=>{
  if(v===0)return 1;
  const opposition=groups.reduce((sum,group)=>sum+group.filter(s=>s.sign===-Math.sign(v)).length/group.length,0)/groups.length;
  return 1-opposition*.5;
 });
 const signals=structuredClone(data.signals);
 coverage.used.push(...signals);
 coverage.excluded=coverage.excluded.filter(r=>!signals.some(s=>s.id===r.id));
 coverage.adjustment={reviewed:data.reviewed,factors,additional:signals.length};
 return path.map((v,i)=>v*factors[i]);
}

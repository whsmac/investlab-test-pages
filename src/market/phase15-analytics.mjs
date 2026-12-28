// Pure calculations on already available / approved input; no collector or second storage path.
import {periodView,validDay} from './phase15-model.mjs';
import {GROUPS} from './phase15-registry.mjs';
const DAY=86400000;
const ms=d=>Date.parse(d+'T00:00:00Z');
const good=x=>Number.isFinite(x);
const observed=rows=>Array.isArray(rows)&&rows.every((r,i)=>validDay(r.date)&&good(r.value)&&(!i||r.date>rows[i-1].date));
const priceRows=rows=>observed(rows)&&rows.every(r=>r.value>0);
// Last jointly observed index session, *not* an asserted exchange trading-calendar date.
export function closeBriefing(items){
 const required=['sp500','nasdaq100'], result={status:'비교 대기',current:null,baseline:null,lines:[]};
 const ix=required.map(id=>items.get(id));
 if(ix.some(x=>!x||x.status!=='정상'||!priceRows(x.rows)||x.rows.length<2))return result;
 const views=ix.map(x=>periodView(x,x.rows,'1d'));
 if(views.some(v=>!v.change)||views.some(v=>v.latest.date!==views[0].latest.date||v.baseline!==views[0].baseline))return {...result,status:'동일 관측일·직전일 불일치'};
 const current=views[0].latest.date,baseline=views[0].baseline;
 const line=(x,v)=>({id:x.id,label:x.label,value:v.latest.value,unit:x.unit,change:v.change,asOf:current,baseline,source:x.rows.at(-1)?.source||x.binding.source,sourceUrl:x.binding.route==='portfolio-fx'?(x.rows.at(-1)?.source==='Yahoo Finance KRW=X'?'https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json':'https://whsmac.github.io/investlab-test-pages/data/portfolio-public-history.json'):x.binding.sourceUrl});
 const lines=ix.map((x,i)=>line(x,views[i]));
 for(const id of ['us10y','wti','usdkrw','gold']){
  const x=items.get(id);if(!x||x.status!=='정상'||!observed(x.rows))continue;
  const v=periodView(x,x.rows,'1d');
  if(v.change&&v.latest.date===current&&v.baseline===baseline)lines.push(line(x,v));
 }
 const [a,b]=lines;
 const direction=a.change.value>0&&b.change.value>0?'두 지수 상승':a.change.value<0&&b.change.value<0?'두 지수 하락':a.change.value===0&&b.change.value===0?'두 지수 보합':'두 지수 방향·등락 혼재';
 return {status:'기존 종가 비교',current,baseline,lines,direction};
}
// Unlike units cannot share a return/intensity scale. Use direction only across indicator types.
export function groupChanges(items,p){
 return GROUPS.map(([id,label])=>({id,label,tiles:[...items.values()].filter(x=>x.group===id).map(x=>{
  const v=periodView(x,x.rows,p),readable=['정상','보존 자료 조회'].includes(x.status),change=readable&&v.change?{...v.change,unit:v.change.unit==='금액'?x.unit:v.change.unit}:null;
  const fields=x.kind==='range'?[['lower','하한'],['upper','상한']]:x.kind==='multi'?[['growth','성장률'],['margin','이익률']]:[];
  const changes=readable&&fields.length&&v.changes&&fields.every(([k])=>good(v.changes[k]?.value))?fields.map(([k,label])=>({label,...v.changes[k]})):null;
  return {id:x.id,label:x.label,change,changes,flow:readable?v.flow||null:null,asOf:v.latest?(x.datePrecision==='month'?v.latest.date.slice(0,7):v.latest.date):null,baseline:v.baseline?(x.datePrecision==='month'?v.baseline.slice(0,7):v.baseline):null,status:x.status==='정상'?v.status:x.status,archived:x.status==='보존 자료 조회',
   direction:!change?'unknown':change.value>0?'up':change.value<0?'down':'flat'};
 })}));
}
// Weekly balance comparison; daily/weekly estimates are not resampled or interpolated.
export function balanceWindows(def,rows){
 if(def.kind!=='balance'||!observed(rows)||!rows.length||!['일간','주간'].includes(def.cadence))return [];
 const latest=rows.at(-1);return [4,13,52].map(weeks=>{
  const cutoff=ms(latest.date)-weeks*7*DAY,prior=rows.findLast(r=>ms(r.date)<=cutoff);
  const span=prior?rows.filter(r=>r.date>=prior.date):[];
  const exact=def.cadence==='주간'?prior&&ms(prior.date)===cutoff:prior&&cutoff-ms(prior.date)<=7*DAY;
  const valid=exact&&!span.slice(1).some((r,i)=>r.breakBefore===true||def.cadence==='주간'&&ms(r.date)-ms(span[i].date)>10*DAY);
  const amount=valid?latest.value-prior.value:null;
  return {weeks,asOf:latest.date,baseline:valid?prior.date:null,amount,percent:valid&&prior.value>0?amount/prior.value*100:null};
 });
}
// Monthly balances are not weekly observations. Compare only exact calendar months,
// with no interpolation, extrapolation or prior-month fallback.
export function monthlyBalanceWindows(def,rows){
 if(def.kind!=='balance'||def.cadence!=='월간'||!observed(rows)||!rows.length)return [];
 const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
 const lookup=new Map();for(const row of rows){const m=month(row.date);if(lookup.has(m))return [];lookup.set(m,row);}
 const latest=rows.at(-1),end=month(latest.date);
 return [1,3,12].map(months=>{
  const prior=lookup.get(end-months);
  const complete=!!prior&&Array.from({length:months+1},(_,i)=>lookup.get(end-months+i)).every((r,i)=>r&&(i===0||!r.breakBefore));
  const amount=complete?latest.value-prior.value:null;
  return {months,asOf:latest.date.slice(0,7),baseline:complete?prior.date.slice(0,7):null,amount,percent:complete&&prior.value>0?amount/prior.value*100:null};
 });
}
// Only level series explicitly declared as such. Monthly dates must have exact calendar offsets.
export function inflationRates(rows,{basis}={}){
 if(basis!=='monthly-index-level'||!priceRows(rows)||!rows.length)return null;
 const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1;
 const latest=rows.at(-1),lookup=new Map();
 for(const r of rows){const key=month(r.date);if(lookup.has(key))return null;lookup.set(key,r);}
 const prev=n=>lookup.get(month(latest.date)-n);
 const calc=(n,annualize=1)=>{const start=prev(n);return start?{value:(Math.pow(latest.value/start.value,annualize)-1)*100,baseline:start.date}:null;};
 return {asOf:latest.date,mom:calc(1),yoy:calc(12),annualized3m:prev(1)&&prev(2)?calc(3,4):null};
}
// Returns a data-only percentile / average only for unbroken declared monthly sampling.
export function monthlyReference(rows,years){
 if(!observed(rows)||!rows.length||![1,3,10].includes(years))return null;
 const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7))-1,latest=rows.at(-1);
 const end=month(latest.date),window=rows.filter(r=>month(r.date)>end-years*12);
 if(window.length!==years*12||window.some((r,i)=>month(r.date)!==end-window.length+1+i))return null;
 const less=window.filter(r=>r.value<latest.value).length,equal=window.filter(r=>r.value===latest.value).length;
 return {asOf:latest.date,baseline:window[0].date,observations:window.length,average:window.reduce((s,r)=>s+r.value,0)/window.length,percentile:(less+equal*.5)/window.length*100};
}
// Re-export the common period-domain calculation; no second sum or persistence route.
export {flowWindow} from './phase15-model.mjs';
export const ETF_IDS=Object.freeze(['SPY','QQQ','DIA','SOXX']);
const held=(detail)=>({status:'보류',detail,tiles:[],breadth:null});
const https=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
// approved is caller-side eligibility supplied by the existing data layer, not an authorization system.
export function etfHeatmap(etf,holdings,series,period,{approved=false,asOf,priceAsOf=asOf,snapshot=false,stale=new Set()}={}){
 if(!ETF_IDS.includes(etf)||!approved||!holdings)return held('검증된 구성종목·실제 비중 및 이용조건 확인 대기');
 const {date,source,sourceUrl,version,members,complete}=holdings;
 const subset=complete===false&&holdings.displayScope==='top'&&Number.isSafeInteger(holdings.totalMembers)&&Array.isArray(members)&&holdings.totalMembers>members.length&&holdings.residualKind==='unknown';
 if(holdings.etf!==etf||!validDay(date)||!validDay(asOf)||date!==asOf||!validDay(priceAsOf)||(priceAsOf!==date&&!snapshot)||!source||!https(sourceUrl)||!version||(!subset&&complete!==true)||!Array.isArray(members)||!members.length||(complete===true&&(holdings.displayScope==='top'||(holdings.totalMembers!==undefined&&holdings.totalMembers!==members.length))))return held('구성비 기준일·완전성·출처 불충분');
 const seen=new Set();let weight=0;
 for(const m of members){if(typeof m.ticker!=='string'||!/^[A-Z0-9.^=\-]{1,25}$/.test(m.ticker)||/^(\^?VIX|\^?VXN)(?:$|[.=-])/.test(m.ticker)||seen.has(m.ticker)||typeof m.name!=='string'||!m.name.trim()||!good(m.weight)||m.weight<=0)return held('구성종목·실제 비중 오류');seen.add(m.ticker);weight+=m.weight;}
 if(weight>100+1e-8)return held('합계 100% 초과 — 비중 원본 확인 필요');
 if(subset&&weight>=100-1e-8)return held('일부 구성의 실제 비중·미표시 잔여 확인 필요');
 const def={kind:'price',cadence:'일간'};
 const etfRows=(series.get(etf)||[]).map(r=>({date:r.date,value:r.close}));
 const base=!stale.has(etf)&&priceRows(etfRows)&&etfRows.at(-1)?.date===priceAsOf?periodView(def,etfRows,period):null;
 const baseline=base?.change?base.baseline:null;
 const tiles=members.map(m=>{
  const rows=(series.get(m.ticker)||[]).map(r=>({date:r.date,value:r.close})),v=priceRows(rows)&&!stale.has(m.ticker)?periodView(def,rows,period):null;
  const change=baseline&&v?.latest?.date===priceAsOf&&v.baseline===baseline?v.change:null;
  return {...m,change:change?.value??null};
 });
 const known=tiles.filter(t=>good(t.change)),up=known.filter(t=>t.change>0).length,down=known.filter(t=>t.change<0).length;
 return {status:known.length===tiles.length&&!subset&&date===priceAsOf?'조회 가능':'부분 자료',date,priceDate:base?.latest?.date??null,compositionScope:subset?'top':'complete',totalMembers:subset?holdings.totalMembers:tiles.length,source,sourceUrl,version,period,baseline,tiles,weight,unallocated:Math.max(0,100-weight),breadth:{up,down,flat:known.length-up-down,known:known.length,total:tiles.length,knownWeight:known.reduce((s,t)=>s+t.weight,0)}};
}
// Each rectangle has exactly its fund weight's area, including a neutral residual.
// Recursive bisection avoids fixed minimum-area distortion; accessible table preserves tiny labels.
export function weightRectangles(tiles,width=1000,height=600){
 if(!Array.isArray(tiles)||!tiles.length||!good(width)||!good(height)||width<=0||height<=0||tiles.some(t=>!good(t.weight)||t.weight<=0))return [];
 const sorted=tiles.slice().sort((a,b)=>b.weight-a.weight);
 function split(list,x,y,w,h){
  if(list.length===1)return [{...list[0],x,y,w,h}];
  const total=list.reduce((s,t)=>s+t.weight,0);let sum=list[0].weight,i=1;
  while(i<list.length-1&&Math.abs(sum+list[i].weight-total/2)<Math.abs(sum-total/2)){sum+=list[i].weight;i++;}
  const ratio=sum/total;
  return w>=h?[...split(list.slice(0,i),x,y,w*ratio,h),...split(list.slice(i),x+w*ratio,y,w*(1-ratio),h)]:[...split(list.slice(0,i),x,y,w,h*ratio),...split(list.slice(i),x,y+h*ratio,w,h*(1-ratio))];
 }
 return split(sorted,0,0,width,height);
}


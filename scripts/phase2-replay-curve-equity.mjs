// A-01. Read existing private snapshot pairs and the phase-one publication in place.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describeCurveChange} from '../src/analysis/phase2-macro-credit.mjs';
const req=(ok,msg)=>{if(!ok)throw Error(msg)};
const day=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const number=x=>typeof x==='string'&&/^-?\d+(\.\d+)?$/.test(x)&&Number.isFinite(Number(x))?Number(x):null;
const mean=xs=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
export function replayCurveEquity(publication,pairs,{from,to,consent=false}={}){
 req(consent===true&&day(from)&&day(to)&&from>='2000-01-01'&&from<=to,'offline consent and scope');
 const yieldRows=new Map();
 for(const [,s] of pairs){
  if(s.seriesId!=='TREASURY_NOMINAL')continue;
  req(s.format==='INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1'&&s.scope==='private-descriptive-only'&&s.sourceProvider==='U.S. Department of the Treasury'&&s.unit==='percent'&&s.frequency==='daily','nominal snapshot');
  const [i,j]=['2 Yr','10 Yr'].map(k=>s.rowFields.indexOf(k));
  req(i>0&&j>0&&s.rowFields[0]==='observationDate','nominal terms');
  for(const row of s.rows){
   const date=row[0];req(day(date),'Treasury date');
   if(date<from||date>to)continue;
   req(!yieldRows.has(date),'duplicate Treasury observation');
   yieldRows.set(date,[number(row[i]),number(row[j])]);
  }
 }
 const indices=['NDX','SPX'].map(k=>{
  const input=publication.series[k];req(input?.status==='ok','both published indices required');
  return new Map(input.rows.filter(r=>r.date>=from&&r.date<=to).map(r=>[r.date,r.close]));
 });
 const coverage={treasury:yieldRows.size,missingLeg:0,missingIndex:0,common:0,breaks:0,unused:0};
 const segments=[];
 for(const [date,legs] of [...yieldRows].sort(([a],[b])=>a.localeCompare(b))){
  if(legs.includes(null)){coverage.missingLeg++;continue;}
  const closes=indices.map(m=>m.get(date));
  if(!closes.every(x=>Number.isFinite(x)&&x>0)){coverage.missingIndex++;continue;}
  const last=segments.at(-1)?.at(-1);
  if(!last||Date.parse(date)-Date.parse(last.date)>7*86400000){
   if(last)coverage.breaks++;
   segments.push([]);
  }
  segments.at(-1).push({date,legs,closes});coverage.common++;
 }
 // Reserve before classifying: no shared endpoint and no windows spanning large gaps.
 const windows=[];
 for(const rows of segments){
  coverage.unused+=rows.length%21;
  for(let i=0;i+20<rows.length;i+=21){
   const a=rows[i],b=rows[i+20],curve=describeCurveChange(...a.legs,...b.legs);
   const [ndx,spx]=a.closes.map((v,k)=>100*(b.closes[k]/v-1));
   windows.push({start:a.date,end:b.date,curve,ndx,spx});
  }
 }
 const falling=windows.filter(w=>w.curve.longDirection==='down');
 const groups=['up','flat','down'].map(spreadDirection=>{
  const rows=falling.filter(w=>w.curve.spreadDirection===spreadDirection);
  return {spreadDirection,count:rows.length,meanNDXPct:mean(rows.map(x=>x.ndx)),meanSPXPct:mean(rows.map(x=>x.spx)),
   bothDown:rows.filter(x=>x.ndx<0&&x.spx<0).length,opposite:rows.filter(x=>x.ndx*x.spx<0).length};
 });
 return {from,to,coverage,segments:segments.map(s=>[s[0].date,s.at(-1).date]),windows,falling:falling.length,groups,
  creditCondition:null,historicalPointInTimeEligible:false,modelEligible:false,causalityVerified:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [flag,from,to,prices,...paths]=process.argv.slice(2);
 req(flag==='--offline'&&paths.length,'--offline FROM TO PHASE1_JSON SNAPSHOT_JSON ...');
 const read=p=>JSON.parse(readFileSync(p,'utf8'));
 const pairs=paths.flatMap(path=>{const x=read(path);return typeof x[0]==='string'?[x]:x;});
 const {windows,...summary}=replayCurveEquity(read(prices),pairs,{from,to,consent:true});
 console.log(JSON.stringify({...summary,windowCount:windows.length}));
}

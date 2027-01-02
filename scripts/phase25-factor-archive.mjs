import {oilArchive} from './phase25-early-index.mjs';
// Historical diagnostics only. Keep private data out of the live forecast.
import {readFileSync} from 'node:fs';
import {loadArchive} from './phase25-archive.mjs';
import {prepend} from './phase25-extended-consensus.mjs';
import {commonSample} from './phase25-common-sample.mjs';
import {forecast,horizons} from '../src/analysis/phase25-market-forecast.mjs';
import {factors,factorVector} from '../src/analysis/forecast-periods.mjs';
import {modelRoles} from '../src/phase25/model-roles.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

import {pathToFileURL} from 'node:url';
import {compareNine,fallShare} from './phase25-nine.mjs';

export function factorArchiveInputs({items,extended},dir,replays){
const data=new Map(items);
function read(name,skip=0,column=1){
 const rows=readFileSync(dir+'/'+name+'.csv','utf8').trim().split(/\r?\n/).slice(skip).map(line=>{
  const fields=line.split(',');
  return {date:fields[0].slice(0,10),value:Number(fields[column])};
 });
 if(!rows.length||rows.some(({date,value},i)=>!validDay(date)||!Number.isFinite(value)||i&&date<=rows[i-1].date))
  throw Error(name+' 관측일·값 확인');
 return rows;
}
for(const key of ['us10y','wti','usdkrw']){
 const item=items.get(key),source='Federal Reserve H.10 DEXKOUS';
 const recent=item.rows.filter(v=>key!=='usdkrw'||v.source===source);
 const earlier=prepend(read(key+'-early'),read(key+'-before'),key);
 const past=key==='usdkrw'?earlier.map(r=>({...r,source})):
  key==='wti'&&replays?prepend(oilArchive(dir),earlier,key):earlier;
 data.set(key,{...item,rows:prepend(past,recent,key)});
}
for(const [symbol,key] of [['NDX','nasdaq100'],['SPX','sp500']]){
 const item=items.get(key);
 const past=[...extended[symbol]].map(([date,value])=>({date,value}));
 data.set(key,{...item,rows:prepend(past,item.rows,key)});
}
const gold=items.get('gold'),boundary=gold.rows[0].date;
const checks=[['giacomomaggiore',1],['azataiot',1,4],['skari',3]].map(args=>
 new Map(read('gold281/'+args[0],...args.slice(1)).map(r=>[r.date,r.value])));
let excluded=0;
const past=read('gold281/wenjianma',1).filter(r=>r.date<boundary).map(r=>{
 const matches=checks.filter(c=>c.has(r.date));
 const conflict=!matches.length||matches.some(c=>Math.abs(c.get(r.date)-r.value)>.001);
 if(conflict)excluded++;
 return {...r,source:'GC=F 보관 보고 종가',modelEligible:!conflict};
});
// The two editions disagree at the boundary. factorVector rejects mixed sources.
data.set('gold',{...gold,rows:past.concat(gold.rows.map(r=>({...r,source:'1.5 GC=F'})))});
const report={boundary,from:past[0].date,through:past.at(-1).date,accepted:past.length-excluded,excluded};
return {data,report};
}

export function factorStudy({items,histories,extended},dir,replays,shifted=false,prior=false,blocks=false){
const {data,report}=factorArchiveInputs({items,extended},dir,replays);
for(const [symbol,{prefix,rows,recent}] of histories){
 const entire=prefix.concat(rows);
 const ids=Object.keys(factors);
 const periods=horizons.map(h=>{
  // Shift every origin and maturity by half a horizon, keeping the same
  // number of slots. These windows overlap the original study, never pool them.
  // Earlier non-overlapping maturities end exactly at the base study's first origin.
  const full=prior?entire.slice(0,-2880):shifted?entire.slice(0,-h/2):entire,end=full.length-1;
  const series=ids.map(id=>({id,horizon:h,samples:[],inputs:[],primary:0}));
  for(let i=end-(blocks?5760:2880);i+h<=end;i+=h){
   const history=full.slice(0,i+1),{date:asOf,close:base}=full[i];
   for(const row of series){
    const id=row.id;
    if(!blocks&&!prior&&!shifted&&i>=end-720&&forecast(recent.filter(v=>v.date<=asOf),id,items,false,h).estimates.length===h)row.primary++;
    const f=forecast(history,id,data,true,h);
    if(f.estimates.length!==h)continue;
    if(f.cases.some(c=>c.outcomeEnd>=f.actual[0].date||c.futurePathPct.length!==h))throw Error('구간 중첩');
    const keys=[];
    factorVector(data,id)(f.actual[0].date,asOf,0,(key,a,b)=>{
     if(a.date>=f.actual[0].date||b.date>=asOf||a.source!==b.source)throw Error('입력 시점');
     keys.push(key);
    });
    if(keys.length!==factors[id].length)throw Error('입력 누락');
    row.inputs=modelRoles(symbol,id,f).filter(v=>v.role==='직접 입력').map(v=>v.id);
    row.samples.push({asOf,base,date:full[i+h].date,actual:full[i+h].close,downShare:fallShare(f.cases),predicted:f.estimates.at(-1).close});
   }
  }
  const comparison=replays&&compareNine(full,symbol,h,series,replays.get(symbol),blocks);
  if(blocks)return {h,comparison};
  if(prior||shifted)return {h,from:full[end-2880].date,asOf:full[end].date,comparison};
  const shared=commonSample(series,ids,h);
  const down=commonSample(series.map(r=>({...r,samples:r.samples.filter(s=>s.actual<s.base)})),ids,h);
  for(const score of shared.scores??[])score.fallHits=down.scores?.find(s=>s.id===score.id)?.hits??0;
  const usage=series.map(r=>({id:r.id,inputs:r.inputs,primary:r.primary,extended:r.samples.filter(v=>v.asOf>=full[end-720].date).length,total:r.samples.length}));
  return {...shared,comparison,falls:down.n,usage,scores:shared.scores?.sort((a,b)=>a.error-b.error||b.hits-a.hits)};
 });
 report[symbol]=prior||shifted?{periods}:{from:entire.at(blocks?-5761:-2881).date,asOf:entire.at(-1).date,periods};
}
return report;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
const report=factorStudy(await loadArchive(process.argv[2],process.argv[3]),process.argv[3]);
console.log('export const factorArchive='+JSON.stringify(report,null,2)+';');
}

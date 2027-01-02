// Offline only. Keep the observation cutoff fixed and vary the start year.
import {loadArchive} from './phase25-archive.mjs';
import {historicalReaders,replayConsensus} from './phase25-extended-consensus.mjs';
import {forecast} from '../src/analysis/phase25-market-forecast.mjs';
const {histories,items,extended}=await loadArchive(process.argv[2],process.argv[3]);
const readers=historicalReaders(process.argv[3],items,extended);
const summary={};
for(const [symbol,{recent,rows}] of histories){
 const fixed=new Set(forecast(recent,'consensus',items,true,20).coverage.used.map(r=>r.id));
 const restricted=new Map([...readers].filter(([id])=>fixed.has(id)));
 summary[symbol]={asOf:recent.at(-1).date,from:recent[0].date,periods:{}};
 for(const h of [20,60,120,240]){
  const samples=summary[symbol].periods[h]=[];
  for(const year of [null,2021,2020,2019,2018,2017,2016,2015,2014,2013,2012,2011,2010]){
   const history=year?rows.filter(r=>r.date>=year+'-01-01'):recent;
   const base=history.at(-1);
   const original=forecast(history,'consensus',items,true,h);
   const replay=replayConsensus(history,h,readers,true);
   const limited=replayConsensus(history,h,restricted);
   const etf=[...replay.inputs,...replay.held].find(v=>v.id==='btc_etf');
   samples.push({from:history[0].date,cases:replay.cases,etfPairs:etf.comparable,etfUsed:replay.inputs.includes(etf)&&replay.predicted!==null,indexOnly:original.coverage.used.length,
    restricted:limited.predicted==null?null:limited.inputs.length,
    inputs:replay.predicted==null?null:replay.inputs.length});
   if(original.cases.length!==replay.cases)throw Error('비교 구간 확인');
   if(!process.argv.includes("--summary"))console.log(JSON.stringify({symbol,h,from:history[0].date,asOf:base.date,sessions:history.length,
    cases:replay.cases,minimum:replay.minimum,indexOnly:original.coverage.used.map(r=>r.id),
    indexReady:!!original.estimates.length,archiveInputs:replay.inputs.map(r=>r.id),
    archiveGroups:replay.groups,archiveDirection:replay.predicted==null?null:Math.sign(replay.predicted-base.close)}));
  }
 }
}
if(process.argv.includes('--summary'))console.log('export const depthStudy='+JSON.stringify(summary)+';');

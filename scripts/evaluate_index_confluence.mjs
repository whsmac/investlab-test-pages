import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {INDEX_TICKERS,WINDOWS,HORIZONS,THRESHOLDS,METHODS,alignIndexRows,buildIndexFeatures,researchIndexConfluence,evaluateIndexForecast,scoreIndexEvaluations} from '../src/analysis/index-confluence-research.mjs';
const data=validateResearchDataset(JSON.parse(await readFile(process.argv[2],'utf8')));
if(INDEX_TICKERS.some(k=>data.series[k]?.status!=='ok'))throw Error('both indices required');
const a=alignIndexRows(data.series.NDX.rows,data.series.SPX.rows);if(!a.latestAligned)throw Error('latest session mismatch');
const f=buildIndexFeatures(a.rows);
const report={format:'INVESTLAB_INDEX_CONFLUENCE_RESEARCH_V1',asOf:data.asOf,latestSession:f.at(-1).date,alignedSessions:f.length,unmatchedInteriorSessions:a.missed,retrospective:true,notificationsEnabled:false,notes:'2020–2023 and 2024 onward retrospective only, previously inspected market history; fixed models, no tuning on evaluation',series:{}};
for(const w of WINDOWS){
 const points=[];for(let i=0;i+20<f.length;i++){
  if(f[i].date<'2020-01-01')continue;
  const r=researchIndexConfluence(f,{end:i,window:w});points.push({i,date:f[i].date,r});i+=4;
 }
 for(const k of INDEX_TICKERS){
  const rows=report.series[k]??=[];
  for(const h of HORIZONS){
   const groups={development:[],validation:[]},totals={development:0,validation:0};let last=-Infinity;
   for(const p of points){if(p.i<last)continue;const through=f[p.i+h].date;const key=through<'2024-01-01'?'development':p.date>='2024-01-01'?'validation':null;if(!key)continue;last=p.i+h;totals[key]++;
    if(f[p.i].segment!==f[p.i+h].segment||!p.r||!METHODS.every(m=>p.r.series[k].models[m]?.[h]))continue;
    const actual=Array.from({length:h},(_,j)=>100*(f[p.i+j+1][k]/f[p.i][k]-1));
    groups[key].push({state:p.r.state,risk:Object.fromEntries(THRESHOLDS.map(t=>[t,Object.fromEntries(METHODS.map(m=>[m,evaluateIndexForecast(p.r.series[k].models[m][h],actual,t)]))]))});
   }
   for(const t of THRESHOLDS){
    const score=group=>Object.fromEntries(METHODS.map(m=>[m,scoreIndexEvaluations(group.map(p=>p.risk[t][m]))]));
    const development=score(groups.development),validation=score(groups.validation),joint=validation.joint,base=validation.historical,tech=validation.technical,price=validation.price;
    const pathPass=joint.n>=30&&joint.mae<=.98*Math.min(base.mae,price.mae,tech.mae);
    const riskPass=joint.n>=30&&joint.events>=10&&joint.brier<=.95*Math.min(base.brier,price.brier,tech.brier)&&joint.precision>=.5&&joint.recall>=.5&&joint.falsePositiveRate<=.3;
    const states=Object.fromEntries(['BOTH_WEAK','BOTH_FIRM','NDX_ONLY_WEAK','SPX_ONLY_WEAK'].map(s=>{const ps=groups.validation.filter(p=>p.state===s),n=ps.length,events=ps.filter(p=>p.risk[t].joint.event).length;return [s,{n,events,observedFrequency:n?events/n:null}];}));
    const result={ticker:k,window:w,horizon:h,threshold:t,totals,development,validation,states,pathPass,riskPass,notificationsEnabled:false};rows.push(result);console.log(JSON.stringify(result));
   }
  }
 }
}
await writeFile(process.argv[3],JSON.stringify(report)+'\n');

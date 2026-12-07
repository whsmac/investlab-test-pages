import {readFile,writeFile} from 'node:fs/promises';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {validateMacroData} from '../src/analysis/macro-risk-research.mjs';
import {INDEX_TICKERS,WINDOWS,HORIZONS,THRESHOLDS,alignIndexRows,buildIndexFeatures,evaluateIndexForecast,scoreIndexEvaluations} from '../src/analysis/index-confluence-research.mjs';
import {ENV_METHODS,attachMacroEnvironment,researchMarketEnvironment} from '../src/analysis/index-market-environment.mjs';
const read=async p=>JSON.parse(await readFile(p,'utf8')),d=validateResearchDataset(await read(process.argv[2])),raw=await read(process.argv[3]);
const report={format:'INVESTLAB_INDEX_MARKET_ENVIRONMENT_V1',asOf:d.asOf,retrospective:true,notificationsEnabled:false,series:{},sourceCoverage:{}};
if(['VIX','TNX'].some(k=>raw.series?.[k]?.status!=='ok')){report.status='SOURCE_UNAVAILABLE';console.log(JSON.stringify(report));await writeFile(process.argv[4],JSON.stringify(report)+'\n');process.exit(0);}
const m=validateMacroData(raw,d.asOf);
report.sourceCoverage=Object.fromEntries(Object.entries(m.series).map(([k,v])=>[k,{count:v.count,first:v.first,last:v.last,missingEquitySessions:v.missingEquitySessions,unit:v.unit}]));
const a=alignIndexRows(d.series.NDX.rows,d.series.SPX.rows);if(!a.latestAligned)throw Error('latest index mismatch');
const f=attachMacroEnvironment(buildIndexFeatures(a.rows),{VIX:m.series.VIX.rows,TNX:m.series.TNX.rows});report.status='RESEARCH_ONLY';report.alignedSessions=f.length;report.macroEligible=f.filter(x=>x.macro).length;
console.log('MARKET_ENV_COVERAGE '+JSON.stringify({aligned:report.alignedSessions,eligible:report.macroEligible,source:report.sourceCoverage}));
const primary=ENV_METHODS.filter(k=>k!=='regimeBaseline');
for(const w of WINDOWS){
 const points=[];for(let i=0;i+20<f.length;i++){if(f[i].date<'2020-01-01')continue;points.push({i,date:f[i].date,r:researchMarketEnvironment(f,{end:i,window:w})});i+=4;}
 for(const k of INDEX_TICKERS){const rows=report.series[k]??=[];
  for(const h of HORIZONS){
   const groups={development:[],validation:[]},totals={development:0,validation:0};let last=-Infinity;
   for(const p of points){if(p.i<last)continue;const through=f[p.i+h].date,key=through<'2024-01-01'?'development':p.date>='2024-01-01'?'validation':null;if(!key)continue;last=p.i+h;totals[key]++;
    if(f[p.i].segment!==f[p.i+h].segment||!p.r||!primary.every(m=>p.r.series[k].models[m]?.[h]))continue;
    const actual=Array.from({length:h},(_,j)=>100*(f[p.i+j+1][k]/f[p.i][k]-1)),models=p.r.series[k].models;
    groups[key].push({env:p.r.environment,risk:Object.fromEntries(THRESHOLDS.map(t=>[t,Object.fromEntries(ENV_METHODS.filter(m=>models[m]?.[h]).map(m=>[m,evaluateIndexForecast(models[m][h],actual,t)]))]))});
   }
   for(const t of THRESHOLDS){
    const score=ps=>Object.fromEntries(primary.map(m=>[m,scoreIndexEvaluations(ps.map(p=>p.risk[t][m]))]));
    const development=score(groups.development),validation=score(groups.validation),v=validation.jointMacro;
    const reg=groups.validation.filter(p=>p.risk[t].regimeBaseline),regimeComparison=Object.fromEntries(['jointMacro','historical','regimeBaseline'].map(m=>[m,scoreIndexEvaluations(reg.map(p=>p.risk[t][m]))]));
    const environment=Object.fromEntries(['LOW','MID','HIGH'].map(env=>{const ps=groups.validation.filter(p=>p.env===env),n=ps.length,events=ps.filter(p=>p.risk[t].jointMacro.event).length;return [env,{n,events,frequency:n?events/n:null}];}));
    const pathPass=v.n>=30&&v.mae<=.98*Math.min(...primary.filter(m=>m!=='jointMacro').map(m=>validation[m].mae));
    const riskPass=v.n>=30&&v.events>=10&&v.brier<=.95*Math.min(...primary.filter(m=>m!=='jointMacro').map(m=>validation[m].brier))&&v.precision>=.5&&v.recall>=.5&&v.falsePositiveRate<=.3;
    const r={ticker:k,window:w,horizon:h,threshold:t,totals,development,validation,regimeComparison,environment,pathPass,riskPass,notificationsEnabled:false};rows.push(r);console.log(JSON.stringify(r));
   }
  }
 }
}
await writeFile(process.argv[4],JSON.stringify(report)+'\n');

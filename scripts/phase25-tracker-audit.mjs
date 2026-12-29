// Replay already published files through production readers. Do not acquire or write data.
import {inputRoutes} from '../src/phase25/input-routes.mjs';
import {sourceReview} from '../src/phase25/route-checks.mjs';
import dailyReview from '../src/phase25/reviewed-sox-hbm.mjs';
import {dailyRouteCoverageSummary} from '../src/market/phase15-daily-route-coverage.mjs';
import {releaseDelay} from '../src/phase25/release-delay.mjs';
import {readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {forecast,readForecast,models,currentVersions} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {LOCAL_FILE_PLAN} from '../src/market/phase15-local-file-plan.mjs';
import {ALL_PRIVATE_IDS} from '../src/market/phase15-official-gap.mjs';
import {yahooBase} from '../src/market/phase15-yahoo-vix.mjs';

export async function publishedSnapshot(dir,today=new Date()){
 const files=['market-index-benchmarks','market-trends-public-review','portfolio-public-history','recent-usdkrw-history'];
 const reads=new Map();
 const origin='https://whsmac.github.io/investlab-test-pages/';
 const fetcher=async url=>{
  const file=files.find(f=>url===origin+'data/'+f+'.json');
  if(!file||reads.has(file))throw Error('unexpected read');
  reads.set(file,'unavailable');
  const body=await readFile(join(dir,file+'.json'),'utf8');
  const parsed=JSON.parse(body);
  reads.set(file,'read');
  return Response.json(parsed);
 };
 const {indices,items}=await readForecast({origin,fetcher,context:true,clock:()=>today});
 return {indices,items,reads};
}

export async function audit(dir,today=new Date()){
 const {indices,items,reads}=await publishedSnapshot(dir,today);
 // Review metadata is dated separately from the market close. Never feed
 // these later research notes back into the historical forecast.
 const routes=today.getTime()>=Date.parse(dailyReview.completedAt)?sourceReview(null,today.toISOString()).routes:null;
 const results={};
 for(const [symbol,rows] of indices){
  const forecasts=Object.keys(models).map(key=>forecast(rows,key,items));
  const selected=forecasts.filter(f=>currentVersions[f.model]&&f.estimates.length)
   .sort((a,b)=>currentVersions[b.model]-currentVersions[a.model])[0]??forecasts.find(f=>f.model==='consensus');
  const issued=selected.estimates.length>0;
  const {coverage,matches}=selected;
  const roles=new Map(inputRoutes(coverage,issued).map(r=>[r.route.id,r]));
  const definitions=trackerDefinitions.map(({id,label,group})=>{
   const row=issued&&coverage.used.find(u=>u.id===id);
   const reason=!issued?'공통 표본 또는 비교 축 부족':coverage.excluded.find(r=>r.id===id)?.reason;
   const archives=LOCAL_FILE_PLAN.filter(f=>f.ids.includes(id)).map(f=>f.name);
   const stored=ALL_PRIVATE_IDS.includes(id);
   const {role,sessions,window}=roles.get(id);
   const route=routes?.items.find(r=>r.id===id);
   if(routes&&!route)throw Error('입수 경로 누락 '+id);
   return {id,label,group,role,sessions,window,
    intake:route?{checkedOn:routes.checkedOn,mode:route.mode,source:route.source,scope:route.scope,
     cadence:route.cadence,summary:dailyRouteCoverageSummary(routes,id)}:null,
    used:!!row,reason:row?null:issued&&id==='vix'?
    'Yahoo 공개 종가 '+yahooBase.length+'건 · 장기 이력 부족':reason,
    observation:row?{role:row.mix?'HBM 혼합 ASP 가정':row.reportEstimate?'보도일 기준 누적 추정':row.partial?'분기 EPS 부분 활용':row.scenario?'발표일 기준 전망 시나리오':row.currentOnly?'현재 신호':'과거 비교',description:row.description,url:row.url,source:row.source,date:row.date,previousDate:row.previousDate,
     classification:row.estimated?'추정':'보고',fieldLabels:row.fieldLabels,values:row.fields,unit:row.unit,comparable:row.comparable}:null,
    privateReaderRegistered:stored,archiveFiles:archives};
  });
  if(definitions.length!==47||new Set(definitions.map(d=>d.id)).size!==47||
     coverage.used.length+coverage.excluded.length!==47)throw Error('트래커 대장 불일치');
  const original=forecasts.find(f=>f.model==='rollingRelease');
  const timing=original.estimates.length?releaseDelay(rows,items,original.coverage,original.estimates):null;
  results[symbol]={timing,model:models[selected.model],adjustment:coverage.adjustment,sensitivity:coverage.sensitivity,cross:coverage.cross,events:coverage.events,asOf:rows.at(-1).date,observations:rows.length,matches,groups:coverage.groups,
   used:issued?coverage.used.length:0,excluded:issued?coverage.excluded.length:47,definitions,
   models:forecasts.map(f=>({name:models[f.model],estimated:true,hold:f.coverage?.hold,inputs:f.estimates.length?f.coverage?.used.map(r=>r.id):[],
    path:f.estimates.map(p=>+p.close.toFixed(2))}))};
 }
 return {date:today.toISOString().slice(0,10),reads:Object.fromEntries(reads),results};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(!process.argv[2])throw Error('기존 게시 파일 디렉터리 필요');
 console.log(JSON.stringify(await audit(process.argv[2]),null,2));
}

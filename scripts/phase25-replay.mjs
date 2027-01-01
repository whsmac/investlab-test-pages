import {readFile} from 'node:fs/promises';
import {savedTrendGaps} from './phase25-saved-trends.mjs';
import {referencePlot} from '../src/phase25/reference-history.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {quoteBreak} from '../src/phase25/public-breaks.mjs';
import {indexGap} from '../src/phase25/index-sessions.mjs';
import {reportedMarketClose} from '../src/phase25/public-inputs.mjs';
// Offline diagnostic only. A current snapshot cannot establish historical
// publication time, revisions or the accuracy of issued forecasts.
import {publicationDay,closeBoundaryDay} from '../src/phase25/observation-status.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {forecast,models,proposal,focusModel} from '../src/analysis/phase25-market-forecast.mjs';
import {publishedSnapshot,verifyPublishedPair,verifyConsensusWindows,verifyConsensusPath} from './phase25-tracker-audit.mjs';

// Use the same market close boundaries as the tracker. Keep malformed timing
// fields for the model's rejection checks instead of falling back silently.
export function visibleOn(row,asOf){
 if(row.date>asOf||validDay(row.availableOn)&&row.availableOn>asOf)return false;
 const published=publicationDay(row),verified=closeBoundaryDay(row.verifiedAvailableAt);
 return !(published>asOf||verified>asOf||closeBoundaryDay(row.publishedAt)>asOf);
}

// The active candidate must not lose eligible windows to an archived model.
// Verify realized observations separately from the forecast history.
// A shifted or revised close must not enter either score.
export function verifyOutcomes({files,symbol},asOf,outcomes,baseClose){
 const table=files.get('market-index-benchmarks');
 const anchors=table.observations.filter(r=>r.ticker===symbol&&r.date===asOf);
 const [anchor]=anchors;
 if(!validDay(asOf)||!Number.isFinite(baseClose)||outcomes.length!==proposal.horizon||anchors.length!==1||!reportedMarketClose(anchor)||!(Number(anchor.close)>0)||
    Number(anchor.close)!==baseClose)throw Error(symbol+' 사후 평가 기준 종가 불일치 '+asOf);
 const rows=table.observations.filter(r=>r.ticker===symbol&&r.date>asOf&&r.date<=outcomes.at(-1).date)
  .sort((a,b)=>a.date.localeCompare(b.date));
 if(!reportedMarketClose(table)||rows.length!==proposal.horizon||outcomes.length!==rows.length||
   rows.some((r,i)=>!validDay(r.date)||r.date<=(i?rows[i-1].date:asOf)||!reportedMarketClose(r)||quoteBreak(i?rows[i-1]:anchor,r)||r.date!==outcomes[i].date||
    !(outcomes[i].close>0)||Number(r.close)!==outcomes[i].close||
    indexGap(i?rows[i-1].date:asOf,r.date)))throw Error(symbol+' 사후 평가 종가·거래일 불일치 '+asOf);
}

export function replay(rows,items,publication){
 const windows=[],held=[];
 const indicators=new Map(trackerDefinitions.map(({id,label})=>[id,{id,label,used:0,exclusions:{},shortages:[]}]));
 const {horizon}=proposal;
 // Last 25 complete, nonoverlapping 10-session outcomes. Use the same sessions for holding.
 for(let end=rows.length-1-25*horizon;end+horizon<rows.length;end+=horizon){
  if(end<0)continue;
  const history=rows.slice(0,end+1),latest=history.at(-1);
  const asOf=latest.date;
  const visible=new Map([...items].map(([id,item])=>[id,{...item,rows:item.rows.filter(r=>visibleOn(r,asOf))}]));
  const id=focusModel,name=models[id];
  const f=forecast(history,id,visible,!!publication);
  const evidence=f.coverage?.used.map(({id,date,previousDate,source,estimated})=>({id,date,previousDate,source,estimated}))??[];
  const predictions=[{id,name,estimate:f.estimates.at(-1)?.close,inputs:evidence.map(v=>v.id),evidence}];
  if(f.estimates.length!==horizon||!Number.isFinite(predictions[0].estimate)){held.push({asOf,reason:f.coverage?.hold??'전망 표본 부족'});continue;}
  const actual=rows[end+horizon];
  const outcomes=rows.slice(end+1,end+horizon+1);
  if(outcomes.some((r,i)=>r.breakBefore||indexGap(rows[end+i].date,r.date))){
   held.push({asOf,reason:'거래일 공백'});continue;
  }
  const shortfalls=new Map();
  let verifiedPath;
  if(publication){
   verifyOutcomes(publication,asOf,outcomes,latest.close);
   const {symbol,files}=publication;
   for(const input of f.coverage.used)verifyPublishedPair(input,files,asOf);
   verifyConsensusWindows(f,files,undefined,undefined,undefined,shortfalls);
   verifiedPath=verifyConsensusPath(symbol,f,files,asOf);
  }
  // Only count scored windows, using the candidate's actual input decisions.
  const seen=new Set();
  for(const d of [...f.coverage.used,...f.coverage.excluded]){
   const entry=indicators.get(d.id);
   if(!entry||seen.has(d.id))throw Error(asOf+' 지표 중복·미등록 '+d.id);
   seen.add(d.id);
   if(f.coverage.used.includes(d)){entry.used++;continue;}
   if(!d.reason)throw Error(asOf+' '+d.id+' 제외 사유 누락');
   entry.exclusions[d.reason]=(entry.exclusions[d.reason]??0)+1;
   if(d.shortage)entry.shortages.push({asOf,...d.shortage,...shortfalls.get(d.id),kind:'보고'});
  }
  if(seen.size!==indicators.size)throw Error(asOf+' 지표 누락');
  windows.push({asOf,through:actual.date,base:latest.close,reported:actual.close,predictions,verifiedPath});
 }
 const errors=windows.map(w=>Math.abs(100*(w.predictions[0].estimate/w.reported-1)));
 const hits=windows.filter(w=>Math.sign(w.predictions[0].estimate-w.base)===Math.sign(w.reported-w.base)).length;
 const scores=[{id:focusModel,hits,n:windows.length,mapePct:errors.length?errors.reduce((a,b)=>a+b,0)/errors.length:null}];
 const flatMapePct=windows.length?windows.reduce((sum,w)=>sum+Math.abs(100*(w.base/w.reported-1)),0)/windows.length:null;
 return {windows,held,scores,flatMapePct,indicators:[...indicators.values()],excluded:Object.keys(models).filter(id=>id!==focusModel)};
}
// Public citations only. Do not infer a publication day from a quote,
// collection receipt or first release of a subsequently revised series.
export function datedReports(asOf){
 const kinds={
  dow:'보고',nasdaq:'보고',cnn_fear_greed:'보고 · 2차 마감 보도 · 공식 종가 미확인',
  retail_buying:'추정',algo_buying:'추정',institutional_buying:'추정 · ICI 별도 참고',
  sp500_forward_pe:'보고/선행 추정',nasdaq100_forward_pe:'보고/선행 추정',
  sox_forward_pe:'보고/추정',dram_price:'보고',nand_price:'보고',hbm_price:'보고/추정',gpu_price:'호가 추정'
 };
 const reports={};
 for(const [id,kind] of Object.entries(kinds)){
  const samples=referencePlot(id,asOf)?.samples??[];
  for(const {date,published,source,url,publicationKind} of samples){
   if(!validDay(date)||!validDay(published)||date>published||published>asOf||
      !source?.trim()||!url?.startsWith('https://'))continue;
   (reports[id]??=[]).push({date,published,source,url,kind,publicationKind});
  }
 }
 return reports;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(!process.argv[2])throw Error('게시 자료 경로 필요');
 const files=new Map();
 const {indices,items,reads}=await publishedSnapshot(process.argv[2],new Date(),files);
 const args=process.argv.slice(3);
 const period=['--previous','--both'].includes(args[0])?args.shift():'--recent';
 if(args.length&&(args.length!==2||args[0]!=='--saved-trends'))throw Error('[--previous|--both] [--saved-trends 보관본.json]');
 const saved=args.length?JSON.parse(await readFile(args[1],'utf8')):null;
 const run=previous=>Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,replay(previous?rows.slice(0,-25*proposal.horizon):rows,items,{symbol,files})]));
 const periods=period==='--both'?{recent:run(false),prior:run(true)}:null;
 const results=periods?null:run(period==='--previous');
 const output=periods?{periods}:{results};
 if(periods){
  const asOf=[...indices.values()].map(rows=>rows.at(-1).date).sort()[0];
  output.datedReports=datedReports(asOf);
 }
 if(saved)output.savedTrends=savedTrendGaps(periods?Object.values(periods):[results],saved);
 console.log(JSON.stringify({scope:'제안 · 현 게시본 관측일 기준 사후 비교 · 실제 발행 실적 제외',
  source:'Yahoo Finance 보고 · 연준 H.10 DEXKOUS 보고',reads:Object.fromEntries(reads),...output},null,2));
}

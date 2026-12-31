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
export function verifyOutcomes({files,symbol},asOf,outcomes){
 const table=files.get('market-index-benchmarks');
 const anchor=table.observations.find(r=>r.ticker===symbol&&r.date===asOf);
 const rows=table.observations.filter(r=>r.ticker===symbol&&r.date>asOf&&r.date<=outcomes.at(-1).date)
  .sort((a,b)=>a.date.localeCompare(b.date));
 if(!reportedMarketClose(table)||rows.length!==proposal.horizon||outcomes.length!==rows.length||
   rows.some((r,i)=>!reportedMarketClose(r)||quoteBreak(i?rows[i-1]:anchor,r)||r.date!==outcomes[i].date||
    !(outcomes[i].close>0)||Number(r.close)!==outcomes[i].close||
    indexGap(i?rows[i-1].date:asOf,r.date)))throw Error(symbol+' 사후 평가 종가·거래일 불일치 '+asOf);
}

export function replay(rows,items,publication){
 const windows=[],held=[];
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
  let verifiedPath;
  if(publication){
   verifyOutcomes(publication,asOf,outcomes);
   const {symbol,files}=publication;
   for(const input of f.coverage.used)verifyPublishedPair(input,files,asOf);
   verifyConsensusWindows(f,files);
   verifiedPath=verifyConsensusPath(symbol,f,files,asOf);
  }
  windows.push({asOf,through:actual.date,base:latest.close,reported:actual.close,predictions,verifiedPath});
 }
 const errors=windows.map(w=>Math.abs(100*(w.predictions[0].estimate/w.reported-1)));
 const hits=windows.filter(w=>Math.sign(w.predictions[0].estimate-w.base)===Math.sign(w.reported-w.base)).length;
 const scores=[{id:focusModel,hits,n:windows.length,mapePct:errors.length?errors.reduce((a,b)=>a+b,0)/errors.length:null}];
 const flatMapePct=windows.length?windows.reduce((sum,w)=>sum+Math.abs(100*(w.base/w.reported-1)),0)/windows.length:null;
 return {windows,held,scores,flatMapePct,excluded:Object.keys(models).filter(id=>id!==focusModel)};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 if(!process.argv[2])throw Error('게시 자료 경로 필요');
 const files=new Map();
 const {indices,items,reads}=await publishedSnapshot(process.argv[2],new Date(),files);
 const previous=process.argv[3]==='--previous';
 if(process.argv[3]&&!previous)throw Error('지원 옵션은 --previous 입니다.');
 const results=Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,replay(previous?rows.slice(0,-25*proposal.horizon):rows,items,{symbol,files})]));
 console.log(JSON.stringify({scope:'제안 · 현 게시본 관측일 기준 사후 비교 · 실제 발행 실적 제외',
  source:'Yahoo Finance 보고 · 연준 H.10 DEXKOUS 보고',reads:Object.fromEntries(reads),results},null,2));
}

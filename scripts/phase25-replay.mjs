import {readFile} from 'node:fs/promises';
import {savedTrendGaps} from './phase25-saved-trends.mjs';
import {CDX_LCH_REFERENCE,CDX_LCH_HY_FOLLOWUP,CDX_LCH_IG_FOLLOWUP} from '../src/market/phase15-public-gap-followup.mjs';
import {curatedEditions} from '../src/market/phase15-curated-report-policy.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {Z1_MARGIN_SERIES,Z1_MARGIN_SOURCE,quarterOrdinal} from '../src/market/phase15-z1-margin-policy.mjs';
import {nyFedReceipt} from '../src/phase25/scalar-reference.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import {NDX_Q2_EARNINGS_RELEASES,NDX_Q3_OFFICIAL_REPORTS,NDX_NTM_EARNINGS_FORECAST,
 PENSION_MID_REVISION,PENSION_PRIOR_REPORTS,PENSION_NOVEMBER_REPORT} from '../src/market/phase15-use-followup.mjs';
import {referencePlot} from '../src/phase25/reference-history.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {quoteBreak} from '../src/phase25/public-breaks.mjs';
import {indexGap,consecutiveIndexCloses} from '../src/phase25/index-sessions.mjs';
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
 const official={
  sofr:'보고',fed_assets:'보고',fed_treasuries:'보고',bank_reserves:'보고',tga:'보고',
  fed_target_range:'보고',m2:'보고',cpi_headline:'보고',cpi_core:'보고/차트 참고',
  ppi_headline:'보고',ppi_core:'보고',pce_headline:'보고/계산',pce_core:'보고/계산'
 };
 const kinds={...official,
  dow:'보고',nasdaq:'보고',cnn_fear_greed:'보고 · 2차 마감 보도 · 공식 종가 미확인',
  retail_buying:'추정',algo_buying:'추정',institutional_buying:'추정 · ICI 별도 참고',
  sp500_forward_pe:'보고/선행 추정',nasdaq100_forward_pe:'보고/선행 추정',
  sox_forward_pe:'보고/추정',dram_price:'보고',nand_price:'보고',hbm_price:'보고/추정',gpu_price:'호가 추정'
 };
 const reports={};
 for(const [id,kind] of Object.entries(kinds)){
  const samples=referencePlot(id,asOf)?.samples??[];
  for(const point of samples){
   const {date,source,release,editionDate}=point;
   const published=official[id]?release?.day:point.published;
   if(!validDay(published)||published>asOf||!validDay(date)||date>asOf)continue;
   if(editionDate&&editionDate!==published)continue;
   const decision=id==='fed_target_range'&&point.decision?.url;
   const url=official[id]?decision||release.link:point.url;
   if((date>published&&!decision)||!source?.trim()||!url?.startsWith('https://'))continue;
   const publicationKind=official[id]?(decision?'결정일 · 관측일은 효력일':
    release.afterClose?'공식 발표 · 장 마감 후':'공식 발표'):point.publicationKind;
   const observationUrl=official[id]?point.url:undefined;
   (reports[id]??=[]).push({date,published,source,url,kind,publicationKind,observationUrl});
  }
 }
 // These references have citations but no comparable chart series.
 // Keep unknown estimate dates null, even when the article date is known.
 function cite(id,{source,url,kind},date,published,scope){
  if(!validDay(published)||published>asOf||!source?.trim()||!url?.startsWith('https://')||!kind)return;
  if(date!=null&&(!validDay(date)||date>published))return;
  const publicationKind=scope+(date==null?' · 산정일 미확인':'');
  (reports[id]??=[]).push({date:date??null,published,source,url,kind,publicationKind});
 }
 for(const id of ['pension_buying','sp500_growth_margin','nasdaq100_growth_margin']){
  const ref=trackerReference(id,null,null,asOf);
  if(ref)cite(id,ref,validDay(ref.date)?ref.date:null,ref.published,ref.publicationKind+' · 전망');
 }
 for(const r of [...NDX_Q2_EARNINGS_RELEASES,...NDX_Q3_OFFICIAL_REPORTS,NDX_NTM_EARNINGS_FORECAST])
  cite('nasdaq100_growth_margin',r,r.asOf,r.published,r.quarter??'향후 12개월');
 for(const r of [PENSION_PRIOR_REPORTS.month,PENSION_PRIOR_REPORTS.quarter,PENSION_NOVEMBER_REPORT])
  cite('pension_buying',r,r.modelAsOf,r.publishedOn,r.target+'까지 전망');
 const alt=PENSION_MID_REVISION.alternate;
 cite('pension_buying',alt,alt.date,alt.published,alt.target+'까지 별도 기관 전망');
 // Keep citation metadata only. The alternate definitions cannot supply
 // spread changes, monthly margin balances or primary market closes.
 for(const r of curatedEditions('sox'))
  cite('sox',{...r,source:r.provider,kind:'종가 보도 · 보관본 분류 추정'},r.observation,r.published,'종가 보도 · 공식 원표와 별도');
 for(const [id,next] of [['cdx_ig',CDX_LCH_IG_FOLLOWUP],['cdx_hy',CDX_LCH_HY_FOLLOWUP]]){
  for(const r of [CDX_LCH_REFERENCE,next])
   cite(id,r,r.date,r.published,'LCH '+r.tenor+' 정산가격 · 스프레드(bp) 환산 제외');
 }
 for(const r of RECURRING_RECEIPTS){
  if(r.id!=='margin_debt'||r.series!==Z1_MARGIN_SERIES||r.url!==Z1_MARGIN_SOURCE||
     r.variant!=='primary'||r.missing!==0||!validDay(r.last)||!validDay(r.first)||
     r.count<1||quarterOrdinal(r.last)-quarterOrdinal(r.first)+1!==r.count)continue;
  cite(r.id,{source:'Federal Reserve Board Z.1 · '+r.series,url:r.url,kind:'보고 · 공식 추정 통계'},
   r.last,r.publishedOn,'가계·비영리기관 분기말 부채 · FINRA 월말 잔고와 별도');
 }
 return reports;
}
// Collection proves receipt only. Never promote it to a release date.
export function savedRateReceipts(asOf){
 const receipts={};
 for(const {id,last} of RECURRING_RECEIPTS){
  if(!['on_rrp','srf','sofr'].includes(id)||!validDay(last)||last>asOf)continue;
  const r=nyFedReceipt(id,last,asOf);
  if(!r)continue;
  (receipts[id]??=[]).push({date:last,source:'Federal Reserve Bank of New York',
   kind:'보고',url:r.url,collectedAt:r.collectedAt,afterSnapshotClose:r.late});
 }
 return receipts;
}
// The first close strictly after publication is not a scored v3 window.
// Never bridge missing sessions or assume a same-day release preceded close.
export function followUp(rows,published){
 const start=rows.findIndex(r=>r.date>published);
 if(start<0)return {status:'후속 종가 없음'};
 const first=rows[start];
 if(!validDay(published)||!validDay(first.date)||indexGap(published,first.date)||
    !Number.isFinite(first.close)||first.close<=0||first.breakBefore)
  return {status:'첫 후속 종가 확인 보류'};
 let n=0;
 while(n<proposal.horizon&&consecutiveIndexCloses(rows[start+n],rows[start+n+1]))n++;
 const last=rows[start+n];
 return {first:first.date,close:first.close,sessionsAfterFirst:n,through:last.date,
  status:n===proposal.horizon?'10거래일 종가 확보':start+n+1<rows.length?'거래일 공백':'후속 거래일 부족'};
}
// Reconcile --roles with the exact snapshot used for the replay. File
// creation is not evidence that a quote was public before a given close.
export function currentBindings(rows,items,files){
 const asOf=rows.at(-1).date;
 const selected=forecast(rows,focusModel,items,true);
 const inputs={};
 for(const input of selected.coverage.used){
  const {id,date,previousDate,source,unit,fields}=input;
  const {file,ticker,previousValue}=verifyPublishedPair(input,files,asOf);
  const data=files.get(file.slice(0,-5));
  const generatedOn=data.generated_on??null;
  if(Object.hasOwn(inputs,id)||generatedOn!==null&&(!validDay(generatedOn)||generatedOn<date))
   throw Error(id+' 입력 파일 생성일·중복 확인 필요');
  inputs[id]={file,ticker,generatedOn,date,previousDate,source,kind:'보고',
   pair:{previous:previousValue,current:fields[0],unit}};
 }
 return {asOf,model:selected.model,inputs};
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
  output.currentBindings=Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,currentBindings(rows,items,files)]));
  output.datedReports=datedReports(asOf);
  output.rateReceipts={asOf,records:savedRateReceipts(asOf)};
  const dates=new Set(Object.values(output.datedReports).flat().map(r=>r.published));
  output.followUps=Object.fromEntries([...dates].map(day=>[day,
   Object.fromEntries([...indices].map(([symbol,rows])=>[symbol,followUp(rows,day)]))]));
 }
 if(saved)output.savedTrends=savedTrendGaps(periods?Object.values(periods):[results],saved);
 console.log(JSON.stringify({scope:'제안 · 현 게시본 관측일 기준 사후 비교 · 실제 발행 실적 제외',
  source:'Yahoo Finance 보고 · 연준 H.10 DEXKOUS 보고',reads:Object.fromEntries(reads),...output},null,2));
}

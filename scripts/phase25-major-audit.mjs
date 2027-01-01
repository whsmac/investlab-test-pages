import {PUBLIC_FACTS} from '../src/market/phase15-public-evidence.mjs';
import {btcDaily} from '../src/phase25/btc-daily.mjs';
import {curatedEditions} from '../src/market/phase15-curated-report-policy.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
import {earlierGpuOffer} from '../src/phase25/archived-reports.mjs';
import {intakeStatus,receiptStatus} from '../src/phase25/intake-status.mjs';
import {samplePublication} from '../src/phase25/receipt-calendar.mjs';
// node scripts/phase25-tracker-audit.mjs <saved-data-dir> --phase15-csv
// Requires the pinned source commit from feature/phase15-market-trends-20261226.
// Offline comparison only. Use the reviewed 1.5 projection without installing
// its UI, joining branches or mixing newer observations into the forecast.
import assert from 'node:assert/strict';
import {comparisonEvidence} from '../src/phase25/comparison-evidence.mjs';
import {reportFacts} from '../src/phase25/report-samples.mjs';
import {referenceHistory,priceIds,referencePlot,directPlot,hostedPlot,chartTiming} from '../src/phase25/reference-history.mjs';
import {FINRA_REFERENCE} from '../src/market/phase15-finra-reference.mjs';
import {BTC_ETF_HISTORY_RECEIPT,BTC_ETF_HISTORY_DOC} from '../src/market/phase15-btc-etf-local-history.mjs';
import {FARSIDE_B174,FARSIDE_B174_BLANK_DATES,FARSIDE_B186} from '../src/market/phase15-btc-farside-audit.mjs';
import {preview2027 as localPreview} from '../src/market/phase15-annual-preview.mjs';
import {MEMORY_SPOT} from '../src/market/phase15-memory-spot-reference.mjs';
import {PUBLIC_GAP_REFS,ICI_DOMESTIC,GS_FLOW,TF_SERVER_CONTRACT_SECONDARY,CFM_SERVER_CONTRACT_FORECAST} from '../src/market/phase15-public-gap-followup.mjs';
import {DGS2_ROWS,NQ_RTH_REFERENCE,publicIndexReference as savedIndex} from '../src/market/phase15-index-public-history.mjs';
import * as localFollow from '../src/market/phase15-use-followup.mjs';
import {portfolioRowsFor} from '../src/market/load-published-portfolio-history.mjs';
import {operationBasis} from '../src/phase25/rate-editions.mjs';
import {scalarSources,datedSpread,nyFedReceipt} from '../src/phase25/scalar-reference.mjs';
import {historySeries,indexComparison} from '../src/phase25/public-history-reference.mjs';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validDay} from '../src/market/phase15-model.mjs';
import {publicValue,reportedMarketClose} from '../src/phase25/public-inputs.mjs';
import {observationReading,referenceAvailability,referenceUseNote,routeConflict,routeDisplay} from '../src/phase25/input-routes.mjs';
import {flowReview,flowColumns,fundReview,fundColumns} from './phase25-flow-review.mjs';
import {changeReview} from './phase25-change-review.mjs';
import {sourcePairs} from './phase25-conflict-audit.mjs';
import {heldReview} from './phase25-held-review.mjs';
import {compareReference,settlementReview} from './phase25-reference-match.mjs';
import {encodeCsv} from './phase25-reference-coverage.mjs';

const release='6513ea62f85871a74520e85f3ee38b38650e973f';
async function sourceModules(scope='major'){
 const cwd=fileURLToPath(new URL('../',import.meta.url));
 const archive=execFileSync('git',['archive',release,'src/market','src/ui/phase15-tracker-layout.mjs','src/ui/phase15-scalar-chart.mjs'],{cwd,maxBuffer:16*1024*1024});
 const dir=await mkdtemp(join(tmpdir(),'phase25-compare-'));
 try{
  execFileSync('tar',['-xf','-','-C',dir],{input:archive});
  const load=name=>import(pathToFileURL(join(dir,'src/market/phase15-'+name+'.mjs')).href);
  if(scope==='watch')return await load('watchlist-published-yahoo');
  if(scope==='rates')return await Promise.all([load('public-gap-followup'),load('index-public-history'),load('official-gap-keys'),load('recurring-receipts')]);
  // Compare only the saved evidence used by 2.5. No local workbooks
  // or per-day values are required to verify the 1.5 summary edition.
  for(const [name,keys] of [
   ['giw-local-history',['GIW_RECEIPTS','GIW_B195_RECEIPTS','GIW_COMP_TRADER_AUDIT']],
   ['nasdaq-local-history',['NASDAQ_LOCAL_RECEIPTS','NASDAQ_CROSSCHECK']]
  ]){
   const [pinned,local]=await Promise.all([load(name),import('../src/market/phase15-'+name+'.mjs')]);
   for(const key of keys)assert.deepStrictEqual(local[key],pinned[key],key+' 1.5 대조 기록 불일치');
  }
  return await Promise.all([load('tracker-layout'),load('overview-model'),load('registry'),
   load('dashboard-reference'),load('use-followup'),load('public-gap-followup'),load('memory-spot-reference'),
   load('btc-farside-audit'),load('ndx-valuation-report'),load('index-public-history'),load('btc-etf-local-history'),load('annual-preview'),import(pathToFileURL(join(dir,'src/ui/phase15-tracker-layout.mjs')).href),load('public-scalar-history'),load('recurring-receipts'),load('finra-reference'),load('h41-basis-reference'),load('cdx-public-daily'),load('ap-close-local-report'),load('memory-spot-prior-report'),load('yahoo-vix'),load('curated-report-policy'),load('curated-report-receipts'),load('hy-boundary-local-report'),load('public-evidence')]);
 }finally{
  await rm(dir,{recursive:true,force:true});
 }
}

// Verify the saved observations, not just the displayed endpoint. Never fill
// a missing Wednesday with a weekly average or interpolate a missing price.
export function verifyHistory(history){
 // Include single-provider dates, which cannot be checked by a paired join.
 assert.deepStrictEqual(history.NQ_RTH_REFERENCE,NQ_RTH_REFERENCE,'NQ Little Bird 1.5 보관판 불일치');
 assert.deepStrictEqual(history.publicIndexReference('nasdaq100_futures','3y').points,
  savedIndex('nasdaq100_futures','3y').points,'NQ Profitabul 1.5 보관판 불일치');
 for(const [id,rows] of [['btc',history.PUBLIC_BTC_ROWS],['tga',history.PUBLIC_TGA_ROWS],
  ['fed_target_range',history.PUBLIC_RATE_ROWS]]){
  assert.deepStrictEqual(rows,historySeries.get(id),id+' 1.5 이력 판본 불일치');
  const step=id==='tga'?7:1;
  for(const [i,p] of rows.entries()){
   const v=p.value;
   const valid=id==='fed_target_range'?Number.isFinite(v.lower)&&Number.isFinite(v.upper)&&
    v.lower<=v.upper&&p.upperUrl===rows[0].upperUrl&&!!p.upperUrl:Number.isFinite(v)&&v>0;
   if(!valid||!validDay(p.date)||p.estimated!==false||!p.source||p.source!==rows[0].source||
      !p.sourceUrl||p.sourceUrl!==rows[0].sourceUrl||id==='tga'&&new Date(p.date).getUTCDay()!==3||
      i&&Date.parse(p.date)-Date.parse(rows[i-1].date)!==step*86400000)
    throw Error(id+' 1.5 관측 간격·출처·보고값 확인 필요 '+p.date);
  }
 }
}

// Compare each consecutive pair with the pinned 1.5 rows, including the
// observation immediately before a market holiday. Do not fill the gap.
function verifyDailyRows(id,plot,rows,cdx,base){
 const rate=id==='sofr'||id==='us2y';
 const unit=rate||id==='cdx_ig'?'bp':id==='cdx_hy'?'가격 포인트':'USD 백만';
 const offset=rows.findIndex(p=>p.date===plot.samples[0].date);
 assert.ok(offset>=0,id);
 for(const [i,p] of plot.samples.entries()){
  const current=rows[offset+i],previous=rows[offset+i-1];
  assert.equal(p.date,current.date,id);
  assert.equal(p.value,current.value,id);
  if(i){
   const change=rate?Math.round(current.value*100)-Math.round(previous.value*100):
    Number((current.value-previous.value).toFixed(3));
   assert.equal(p.daily.prior,previous.date);
   assert.equal(p.daily.value,previous.value);
   assert.equal(p.daily.delta,change);
   assert.equal(p.daily.unit,unit);
   assert.equal(p.daily.gap,plot.breaks[i]);
  }else assert.ok(!p.daily);
  if(!id.startsWith('cdx_')){
   const matches=base.points.filter(q=>q.date===p.date);
   assert.equal(matches.length,p.crossCheck?1:0);
   if(p.crossCheck){
    assert.equal(p.crossCheck.value,matches[0].value);
    assert.equal(p.crossCheck.url,base.url);
    assert.equal(p.crossCheck.source,base.source);
    if(operationBasis[id]){
     assert.equal(p.crossCheck.difference,undefined);
     assert.ok(p.crossCheck.detail.includes(operationBasis[id]));
    }else{
     assert.equal(p.value,matches[0].value);
     assert.equal(p.crossCheck.difference,0);
    }
   }
   continue;
  }
  const edition=[cdx.CDX_PUBLIC_DAILY,cdx.CDX_LATEST_PUBLIC].find(e=>e.asOf===p.date);
  if(!edition){assert.ok(!p.credit);continue;}
  const row=edition.rows.find(q=>q.id===id);
  assert.equal(row.unit,unit);
  assert.equal(row.value,p.value);
  assert.equal(p.credit.checked,edition.checkedOn);
  assert.equal(p.credit.spread,row.equivalentSpread);
  assert.equal(p.credit.url,edition.url);
 }
}

export function compareCard(d,asOf,card){
 const {id,observation:o,reference:r}=d;
 const fail=()=>{throw Error(id+' 1.5 표시 기준·출처·값 확인 필요')};
 if(!card?.url||!card.source||!Number.isFinite(card.value)||!validDay(card.date)||!validDay(asOf))fail();
 if(o){
  if(card.date>asOf||card.date!==o.date||card.value!==o.values[0]||card.unit!==o.unit||
     card.source!==o.source||card.url!==o.url)fail();
  return '직접 입력 일치';
 }
 if(!r||!validDay(r.date))fail();
 // Historical replays can precede both the headline and its corroborating card.
 // Only allow explicitly excluded references, never an input from a later day.
 if(r.date>asOf){
  if(card.date<=asOf||d.role!=='미사용'||!referenceAvailability(id,r,asOf).later)fail();
  if(id==='nasdaq100_futures'){
   if(!r.conflict||!d.comparison.hold||card.date!==r.date||card.url!==r.url||
      card.source!=='Profitabul · NQ 정규 세션 마감 보도'||
      card.unit!=='pt'||card.kind!==r.kind||r.display!==card.value.toFixed(2)+' pt')fail();
   return '전망 기준일 이후 · 마감 보도 일치 · 정산가 미확인';
  }
 }
 if(id==='btc'&&card.url===historySeries.get(id).at(-1).sourceUrl){
  const p=historySeries.get(id).at(-1);
  if(!d.comparison.hold||card.date!==p.date||card.value!==p.value||card.unit!=='USD/BTC'||
     card.source!==p.source||card.kind!==p.kind||!r.comparisons.some(c=>c.source===p.source&&c.url===p.sourceUrl&&
      c.detail.includes(p.date+' '+p.value.toFixed(2)+' USD/BTC')&&
      c.detail.includes('전망 기준일 이후 관측')===(p.date>asOf)))fail();
  return (p.date>asOf?'전망 기준일 이후 · ':'')+'Coin Metrics UTC 기준가격 일치 · 장중가와 별도';
 }
 if(card.date>asOf){
  const quote=card.value.toFixed(2)+(card.unit==='%'?'':' ')+card.unit;
  if(!r.comparisons.some(p=>p.url===card.url&&p.detail.startsWith(card.date+' ')&&
     p.detail.includes(' '+quote)&&p.detail.includes('전망 기준일 이후')))fail();
  return '전망 기준일 이후 · 참고 전용';
 }
 const [a,b]=d.connection.separateHistory?.sessionRows??[];
 if(!a||!b||card.date!==b.date||card.value!==b.value||card.url!==b.url||card.unit!==b.unit)fail();
 if(id==='btc'){
  if(!d.comparison.hold||!r.note.includes(b.date+' '+b.value.toFixed(2)))fail();
  return '일말 종가 일치 · 장중가와 별도';
 }
 if(id==='nasdaq100_futures'&&!d.comparison.hold)fail();
 if(r.date!==card.date||r.url!==card.url||parseFloat(r.display)!==card.value)fail();
 return id==='nasdaq100_futures'?'마감 보도 일치 · 정산가 미확인':'참고값 일치';
}

export function overlapCount(spec,base){
 const unit=spec.unit==='USD 십억'?'십억 USD':spec.unit;
 if(!base?.points?.length||base.unit!==unit)throw Error('보관 이력 단위·관측 확인 필요');
 const byDate=new Map(spec.rows.map(p=>[p.date,p.value]));
 const seen=new Set();
 for(const p of base.points){
  if(!validDay(p.date)||seen.has(p.date)||!Number.isFinite(p.value)||byDate.get(p.date)!==p.value)
   throw Error(spec.source+' 보관 이력 불일치 '+p.date);
  seen.add(p.date);
 }
 return seen.size;
}

// An undated prior on a hosted chart cannot serve as a second observation.
export function scalarReview(d,asOf,gap,receipts){
 const s=scalarSources.get(d.id);
 if(!s)return Array(7).fill('');
 const rows=s.rows??[s],last=rows.at(-1),a=d.changeAudit;
 const unit=({'포인트':'점','USD 십억':'십억 USD'})[s.unit]??s.unit;
 const pairs=[[a.old,a.before],[a.period,a.after]];
 const matches=pairs.filter(([day,value])=>rows.some(p=>
  (d.id==='m2'?p.date.slice(0,7):p.date)===day&&p.value===value));
 const scope=operationBasis[d.id];
 if(unit!==a.valueUnit||(!scope&&matches.length!==(s.rows?2:pairs.filter(([day])=>day===last.date).length))||
    !d.reference.comparisons.some(c=>c.url===s.url&&c.detail.includes(last.date.slice(0,d.id==='m2'?7:10))))
  throw Error(d.id+' 공개 이력과 동일 기간 관측값 확인 필요');
 let detail=matches.length?matches.length+'개 관측 일치 · ':'동일 관측일 없음 · 직전값 날짜 미표기 · ';
 if(scope){
  const base=gap.PUBLIC_GAP_REFS[d.id];
  const common=base.points.filter(p=>rows.some(q=>q.date===p.date));
  if(!common.length||common.length!==base.points.length||new Set(common.map(p=>p.date)).size!==common.length||
     base.unit!==s.unit||!d.reference.comparisons.some(c=>c.url===s.url&&c.detail.includes(scope)))
   throw Error(d.id+' 담보·거래 범위 확인 필요');
  detail=scope+' · 공통 '+common.length+'일 · 동일 기준 일치 집계 제외 · ';
 }else if(gap&&s.rows&&d.id!=='fear_greed'){
  detail='보관 이력 '+overlapCount(s,gap.PUBLIC_GAP_REFS[d.id])+'건 일치 (기본 대조 포함) · ';
 }
 if(gap&&d.id==='hy_spread'){
  const pair=datedSpread(gap.PUBLIC_GAP_REFS.hy_spread,s);
  const shown=d.reference.comparisons.some(c=>c.url===s.url&&c.detail.includes(pair));
  if(!pair||shown!==(last.date<=asOf))throw Error('HY 날짜별 보고값 대조 필요');
  detail=shown?pair+' · 기존 비교 기간과 별도 · ':last.date+' 관측분과 증감 비교 보류 · ';
 }
 if(scope||d.id==='sofr'){
  const current=rows.findLast(p=>p.date<=asOf);
  const receipt=current&&nyFedReceipt(d.id,current.date,asOf,receipts);
  if(receipt){
   if(!d.reference.comparisons.some(c=>c.url===s.url&&c.detail.includes(receipt.note)))
    throw Error(d.id+' 수집 시각 불일치');
   detail+=receipt.note+' · '+receipt.url+' · ';
  }
 }
 return [s.source,s.url,last.date,last.value,s.unit,last.kind,detail+
  (last.date>asOf?'최신값은 기준일 이후 · ':'')+'모델 제외'];
}

// Check period exceptions against the pinned 1.5 source, independently
// of the displayed status. Never flag a date mismatch as a price conflict.
export function periodReview(d,history,periods){
 const ref=d.reference;
 const notes=ref?.comparisons?.filter(c=>c.comparisonPeriod)??[];
 const conflicts=routeConflict(ref).summary;
 const holds=[];
 if(['dow','nasdaq','sox'].includes(d.id)){
  for(const {id,label} of periods){
   const a=history.hostedIndexReference(d.id,id).points[0];
   const b=history.publicIndexReference(d.id,id).points[0];
   const dateMismatch=a.date!==b.date;
   const match=notes.filter(n=>n.comparisonPeriod===id);
   if(!dateMismatch&&a.value===b.value){
    if(match.length)throw Error(d.id+' 불필요한 기간 보류 '+id);
    continue;
   }
   const [note]=match;
   if(match.length!==1||note.conflictPeriod!==(dateMismatch?undefined:label)||
      note.url!==b.sourceUrl||![a,b].every(p=>note.detail.includes(p.date+' '+p.value.toFixed(2)+' pt')))
    throw Error(d.id+' 기간별 출처 대조 오류 '+id);
   holds.push(label+' · '+note.detail+' · '+note.url);
  }
 }
 if(holds.length!==notes.length)throw Error(d.id+' 중복 기간 또는 알 수 없는 기간');
 return [conflicts,holds.join(' / ')];
}

// Reconcile the non-series cards with the archived 1.5 modules. A FRED
// chart URL verifies parameters only, never the remote image contents.
function verifyCardEvidence(id,asOf,hosted,facts,{gap,yahooVix,hyArchive,scalars,follow,preview2027:annual,etf,coin}){
 const verifySpread=(label,a,b)=>{
  const delta=Number((b-a).toFixed(2));
  const note=facts?.comparisonNote??'';
  const section=note.split(' · ').find(part=>part.includes(label));
  assert.ok(section?.includes((delta>0?'+':'')+delta+'%p'),id+' '+label+' 계산 근거 불일치');
 };
 const risk=scalars.PUBLIC_HOSTED_RISK[id];
 if(risk&&risk.date<=asOf){
  const chart=scalars.hostedRiskChart(risk);
  assert.equal(hosted?.image,chart.image,id+' 외부 그래프 기간·종목 불일치');
  assert.equal(hosted.url,chart.url);
  assert.equal(hosted.date,risk.date);
  assert.equal(hosted.kind,risk.kind);
  assert.ok(hosted.detail.includes(risk.value+' '+risk.unit));
  return;
 }
 const verify=(urls,values)=>{
  assert.ok(facts?.kind&&facts.timing&&facts.basis,id+' 요약 근거 누락');
  assert.deepEqual(facts.citations.map(c=>c.url),urls,id+' 요약 출처 불일치');
  assert.deepEqual(facts.facts.map(([,v])=>v),values,id+' 요약 수치 불일치');
 };
 if(id==='vix'&&asOf===yahooVix.yahooBase.at(-1)[0]){
  const pair=yahooVix.yahooBase.slice(-2);
  verify([yahooVix.yahooHistory],pair.map(([,v])=>v.toFixed(2)+'점'));
  assert.deepEqual(facts.facts.map(([date])=>date),pair.map(([date])=>date));
 }
 if(id==='hy_spread'&&asOf===gap.PUBLIC_GAP_REFS.hy_spread.asOf){
  const latest=gap.PUBLIC_GAP_REFS.hy_spread;
  const prior=hyArchive.HY_BOUNDARY_SOURCES.find(p=>p.proof==='public-release-observation');
  assert.ok(prior.publicationDate<=asOf&&facts?.timing.includes(prior.publicationDate));
  // B168 stores the citation only. Check the previous quote against the
  // reviewed comparison, without treating it as an archived raw series.
  verify([prior.url,latest.url],['3.53 %',latest.value+' '+latest.unit]);
  assert.deepEqual(facts.facts.map(([date])=>date),[prior.asOf,latest.asOf]);
 }
 const sample=coin.BTC_ETF_HISTORY_SAMPLE;
 if(id==='btc_etf'&&asOf===sample.checkedOn&&asOf<etf.checkedOn){
  assert.ok(sample.aggregateMismatch&&!sample.fullSeriesEqual&&sample.different===0);
  verify([etf.sourceUrl,coin.BTC_ETF_HISTORY_DOC],[sample.matched+'건','불일치','미확정']);
  assert.ok(facts.basis.includes(sample.first+'~'+sample.last)&&facts.timing.includes(asOf));
 }
 if(id==='btc_etf'&&etf.checkedOn<=asOf){
  verify([etf.sourceUrl,coin.BTC_ETF_HISTORY_DOC],
   [etf.matchedNonblank,etf.differentDisplayedTotals,etf.allBlankCommonRows].map(v=>v+'일'));
  assert.ok(facts.basis.includes(etf.checkedOn));
 }
 if(id==='sp500_growth_margin'&&annual.published<=asOf){
  verify([annual.url],[annual.earningsGrowth,annual.revenueGrowth,annual.netMargin].map(v=>v+'%'));
  assert.ok(facts.basis.includes(annual.published));
  verifySpread('이익 성장률 − 매출 성장률',annual.revenueGrowth,annual.earningsGrowth);
 }
 if(id==='gpu_price'&&facts){
  const trade=follow.GPU_EXECUTED_ROLLING;
  const pair=trade.points.filter(p=>p.published&&p.published<asOf).slice(-2);
  verify(pair.map(p=>p.url),pair.map(p=>p.value.toLocaleString('en-US')+' '+trade.unit));
  for(const [i,p] of pair.entries()){
   assert.equal(facts.facts[i][0],p.date+' 기준 · '+p.sample+'건');
   assert.ok(facts.citations[i].label.includes(p.published+' 보도'));
  }
 }
 const retail=follow.BOFA_CLIENT_FLOW.ytd;
 if(id==='retail_buying'&&retail.published<asOf&&asOf<follow.RETAIL_REPORT.published){
  const {stock,etf}=retail.breakdown.retail;
  verify([retail.url],[retail.retail,stock,etf].map(v=>v+' 십억 USD'));
  const gap=Number((stock+etf-retail.retail).toFixed(2));
  assert.ok(facts.timing.includes(retail.reportDate)&&facts.timing.includes(retail.published));
  if(gap)assert.ok(facts.timing.includes('합계−보고액 '+(gap>0?'+':'')+gap+' 십억 USD'));
 }
 const ndx=follow.NDX_CY_ESTIMATE;
 const sterling=follow.NDX_STERLING_EPS;
 if(id==='nasdaq100_growth_margin'&&sterling.published<asOf&&asOf<ndx.asOf){
  verify([sterling.url],sterling.points.map(p=>p.value+'%'));
  assert.deepEqual(facts.facts.map(([name])=>name),sterling.points.map(p=>p.year+'년 '+(p.estimate?'추정':'보고')));
  verifySpread('EPS 성장률',...[2026,2027].map(year=>sterling.points.find(p=>p.year===year&&p.estimate).value));
  assert.ok(facts.timing.includes(sterling.asOf)&&facts.timing.includes(sterling.published));
 }
 if(id==='nasdaq100_growth_margin'&&ndx.asOf<=asOf){
  const estimate=rows=>rows.find(([year])=>year===2027)[1]+'%';
  verify([ndx.url],[estimate(ndx.earnings),estimate(ndx.revenue),'미확보']);
  assert.ok(facts.basis.includes(ndx.asOf));
  for(const [label,rows] of [['EPS 성장률',ndx.earnings],['매출 성장률',ndx.revenue]])
   verifySpread(label,...[2026,2027].map(year=>rows.find(r=>r[0]===year)[1]));
 }
 if(id==='pension_buying'){
  const mid=follow.PENSION_MID_REVISION,b=mid.alternate,revision=follow.PENSION_REVISION_REFERENCE;
  const a=revision.published<=asOf?revision:mid;
  if(a.published>asOf||b.published>asOf||a===mid&&mid.modelDateSource.published>asOf)return;
  const urls=[a.url,b.url];
  if(a===mid)urls.push(mid.modelDateSource.url);
  verify(urls,[a,b].map(q=>q.value+' 십억 USD'));
  for(const [i,q] of [a,b].entries())assert.ok(facts.facts[i][0].includes(q.date));
 }
}

export async function majorCsv(items,results,report='major',checkChart,fx){
 const funds=[['1.5 대조 커밋','지수','전망 기준일',...fundColumns]];
 const review=[['1.5 대조 커밋','지수','전망 기준일',...flowColumns]];
 const [{TRACKER_LAYOUT,BUYING_SUPPLEMENT_IDS},{majorIndexModel,MAJOR_INDEX_IDS},{PERIODS},
  dashboard,follow,gap,{MEMORY_SPOT:spot},flows,{NDX_XTB_REPORT:xtb},history,coin,{preview2027},{cnnTrackerView,chipPriceViews,DRAM_LATEST_PUBLIC,DRAM_PREVIOUS_PUBLIC},scalars,receipts,finra,h41,cdx,ap,priorSpot,yahooVix,policy,curated,hyArchive,evidence]=await sourceModules();
 const flowFacts=rows=>rows.filter(r=>['pension_buying','institutional_buying','retail_buying'].includes(r.id));
 assert.deepStrictEqual(flowFacts(PUBLIC_FACTS),flowFacts(evidence.PUBLIC_FACTS),'1.5 수급 보도 근거 불일치');
 for(const id of ['gpu_price','btc_etf']){
  const belongs=r=>r.id===id;
  assert.deepStrictEqual(curatedEditions(id),policy.curatedEditions(id),id+' 1.5 보도판 불일치');
  assert.deepStrictEqual(CURATED_REPORT_RECEIPTS.filter(belongs),curated.CURATED_REPORT_RECEIPTS.filter(belongs),
   id+' 1.5 수집 기록 불일치');
 }
 assert.deepStrictEqual(TF_SERVER_CONTRACT_SECONDARY,gap.TF_SERVER_CONTRACT_SECONDARY,'1.5 서버 DRAM 전망판 불일치');
 assert.deepStrictEqual(CFM_SERVER_CONTRACT_FORECAST,gap.CFM_SERVER_CONTRACT_FORECAST,'1.5 CFM 별도 전망 불일치');
 for(const key of ['HBM4_CUSTOMER_PRICE_REFERENCE','HBM_TF_ROADSHOW_REFERENCE','HBM4_ANNUAL_PRICE_REFERENCE',
  'GPU_PUBLIC_MONTHS','GPU_PUBLIC_MTD','GPU_SOLD_SAMPLE_MONTHS','BOFA_CLIENT_FLOW','SENTIMENT_PUBLIC','CNN_BENZINGA_HISTORY','CNN_CLOSE_REFERENCE','PENSION_MID_REVISION','PENSION_REVISION_REFERENCE',
  'NDX_CY_ESTIMATE','NDX_KRUNGSRI_EPS','NDX_STERLING_EPS','NDX_Q3_OFFICIAL_REPORTS','RETAIL_REPORT','NASDAQ_NTM','SOX_NTM'])
  assert.deepStrictEqual(localFollow[key],follow[key],key+' 1.5 판본 불일치');
 assert.deepStrictEqual(GS_FLOW,gap.GS_FLOW,'1.5 Goldman 수급 전망 불일치');
 assert.deepStrictEqual(localFollow.CTA_PUBLIC_REFERENCE,follow.CTA_PUBLIC_REFERENCE,'1.5 CTA 보도판 불일치');
 assert.deepStrictEqual(localFollow.ctaComparablePoints(),follow.ctaComparablePoints());
 assert.deepStrictEqual(FINRA_REFERENCE,finra.FINRA_REFERENCE);
 assert.deepStrictEqual(FARSIDE_B174,flows.FARSIDE_B174);
 assert.deepStrictEqual(FARSIDE_B174_BLANK_DATES,flows.FARSIDE_B174_BLANK_DATES);
 assert.deepStrictEqual(FARSIDE_B186,flows.FARSIDE_B186);
 assert.deepStrictEqual(BTC_ETF_HISTORY_RECEIPT,coin.BTC_ETF_HISTORY_RECEIPT);
 assert.equal(BTC_ETF_HISTORY_DOC,coin.BTC_ETF_HISTORY_DOC);
 assert.deepStrictEqual(ICI_DOMESTIC,gap.ICI_DOMESTIC);
 assert.deepStrictEqual(localPreview,preview2027);
 assert.deepStrictEqual(MEMORY_SPOT,spot);
 verifyHistory(history);
 assert.deepStrictEqual(DGS2_ROWS,history.DGS2_ROWS);
 for(const id of priceIds)assert.deepStrictEqual(PUBLIC_GAP_REFS[id],gap.PUBLIC_GAP_REFS[id],id);
 for(const [id,s] of scalarSources){
  const risk=scalars.PUBLIC_HOSTED_RISK[id];
  const original=risk?{...risk,url:scalars.hostedRiskChart(risk).url}:scalars.PUBLIC_SCALAR_HISTORY[id];
  assert.deepStrictEqual(s,original,id+' 공개 시계열 판본 불일치');
  for(const [i,p] of (s.rows??[s]).entries()){
   if(!validDay(p.date)||!Number.isFinite(p.value)||!p.kind.startsWith('보고')||
      s.rows&&(p.estimated!==false||p.sourceUrl!==s.url||p.source!==s.source||i&&s.rows[i-1].date>=p.date))
    throw Error(id+' 보고값 시계열 순서·출처 확인 필요');
  }
 }
 const cnn=cnnTrackerView();
 const etf=flows.FARSIDE_B174;
 const sessions=[DRAM_LATEST_PUBLIC,DRAM_PREVIOUS_PUBLIC];
 const chips=new Map(chipPriceViews('3y').map(c=>[c.id,c]));
 const groups=TRACKER_LAYOUT.flatMap(g=>g.ids.map(id=>[id,g.title]));
 const buying=TRACKER_LAYOUT.find(g=>g.key==='buying');
 groups.push(...BUYING_SUPPLEMENT_IDS.map(id=>[id,buying.title]));
 // Phase 1.5 now displays its auxiliary gold futures card among major
 // indices. Keep validating the full layout before projecting the 47 IDs.
 const majorIds=MAJOR_INDEX_IDS.filter(id=>id!=='gold');
 if(groups.length!==48||new Set(groups.map(([id])=>id)).size!==48||
    !MAJOR_INDEX_IDS.includes('gold')||MAJOR_INDEX_IDS.length!==12)throw Error('1.5 금 선물 배치 확인 필요');
 const layout=new Map(groups.filter(([id])=>id!=='gold'));
 if(layout.size!==47||new Set(majorIds).size!==11||PERIODS.length!==6)throw Error('1.5 지표 구성 확인 필요');
 const periods=[['1.5 대조 커밋','지표','기간','시작일','시작 종가(pt)','종료일','종료 종가(pt)','구분','FRED 출처','기존 시작일','기존 시작 종가(pt)','기존 자료','대조','일치 시 등락률(%)','활용','FRED 단독 등락률(보고 종가 계산, %)','기존 종료일','기존 종료 종가(pt)','기존 종료 출처']];
 const cards=new Map(majorIds.map(id=>{
  const item=items.get(id);
  const views=PERIODS.map(period=>majorIndexModel(item,period.id));
  const daily=views[0],p=daily.view.latest;
  for(const m of views){
   const q=m.view.latest,last=m.points.at(-1);
   if(!p||!q||!last||p.date!==q.date||p.value!==q.value||last.date!==q.date||last.value!==q.value||
      daily.unit!==m.unit||daily.source!==m.source||p.sourceUrl!==q.sourceUrl)
    throw Error(id+' 1.5 기간별 최신 관측·그래프 끝점 불일치');
  }
  // The hosted graph includes boundary facts only. Check both dates,
  // and keep the saved daily observations for the forecast's own pair.
  if(['dow','nasdaq','sox'].includes(id)){
   for(const [i,m] of views.entries()){
    const period=PERIODS[i].id;
    const {hosted,first,last,prior,end,status,change:delta}=indexComparison(id,period);
    assert.deepStrictEqual(m.points,hosted.points,id+' '+period+' 종가 판본 불일치');
    if(m.view.baseline!==first.date||m.view.change.value!==delta||m.view.change.unit!=='%'||
       m.source!==hosted.source||m.unit!=='pt'||m.hostedChart.url!==hosted.url||
       m.hostedChart.start!==first.date||m.hostedChart.end!==last.date||status==='종료 종가 불일치')
     throw Error(id+' '+period+' 1.5 종가와 표시 기간 확인 필요');
    periods.push([release,id,period,first.date,first.value,last.date,last.value,last.kind,hosted.url,
     prior.date,prior.value,prior.sourceUrl,status,status==='일치'?Number(delta.toFixed(2)):'','모델 제외',Number(delta.toFixed(2)),end.date,end.value,end.sourceUrl]);
   }
   const points=history.publicIndexReference(id,'3y').points;
   return [id,{points,date:p.date,value:p.value,unit:daily.unit,source:daily.source,
    url:p.sourceUrl,kind:p.kind,hosted:true}];
  }
  const points=views.reduce((a,m)=>m.points.length>a.length?m.points:a,[]);
  return [id,{points,date:p.date,value:p.value,unit:daily.unit,source:daily.source,
   url:p.sourceUrl??item.binding?.sourceUrl,kind:p.kind??'보고'}];
 }));
 const samples=[['1.5 대조 커밋','전망 기준일','지표 ID','지표','비교 기준','관측 기준','시각','표시값','단위','보고·추정','발표·보도일','출처','원문','모델 활용','출처 고지','해당 기간 발표일(최초 발표값 여부 미확인)','발표 기관','발표 원문','발표 시점','같은 날 대조 출처','별도 보고값','출처 간 절대 차이','대조일','대조 원문','대조 제약(계산 제외)','뉴욕연준 별도 수집 시각(UTC)','수집 시점(발표 시각과 별도)','별도 수집 출처','발표·보도 시점 주의','화면 표시 물가상승률(%)','동일 발표판 평균(배)','평균 대비 괴리율(%)','선행 P/E 추정 기준','전월 비교(표시값 기준)','전월 원문','잔액 비교 기준일','잔액 증감(계산·원단위)','주간 평균(보고·USD 백만)','주간 평균 증감(보고·USD 백만)','잔액 비교 근거','직전 관측일','직전 관측값(보고·추정 구분 참조)','직전 관측 대비 증감(계산)','증감 단위','관측 간격 주의','CDX 확인일','CDX HY 등가 스프레드(bp·추정)','CDX 집계 기준','직전 관측 비교 근거','직전 관측 원문','적용 결정·효력일','결정 원문','그래프 선택 지점 증감·주의','동일 출처 별도 기준일','동일 출처 이전 값','별도 증감(계산)','별도 비교 근거','별도 비교 원문','1.5 입력 게시 파일','입력 종목 코드','게시 파일 링크','현재 방향 산출 구분']];
 const seen=new Map();
 const held=[['1.5 판본','지수','전망 기준일','지표 ID','지표','기본 비교 보류 사유','대조 유형','별도 기준','단위',
  'A 항목','A 관측 기준','A 값','A 발표·보도','A 원문','B 항목','B 관측 기준','B 값','B 발표·보도','B 원문','별도 변화량(계산)','활용 제한','기본 참고값 시점 주의']];
 const rows=[['1.5 대조 커밋','1.5 분류','지수','전망 기준일','지표 ID','지표','2.5 모델 활용','2.5 표시값','표시 기준','구분','출처','링크',
  '1.5 대조 결과(주요 지수는 6개 기간)','자료 기준','1.5 값','단위','관측 구분','관측 출처','관측 링크','2.5 발표·보도일','발표 기준','모델 입력 원값','비교 보류 근거(모델 제외)','추가 출처','별도 관측 A','원문 A','별도 관측 B','원문 B','시점 구분',
  '변화 근거 대조','이전 기준','이전 값','이후 기준','이후 값','관측 단위','변화량','변화 단위','이전 근거','변화 시점',
  'CDX 청산계약','이전 평가·공개일','이전 청산가격','후속 평가·공개일','후속 청산가격','청산가격 차이(표시값 기준)','이전 청산 출처','후속 청산 출처','청산가격 비교 제한','공개 이력 출처','공개 이력 링크','최근 관측일','최근값','공개 단위','보고 구분','동일 관측일 대조','출처 충돌 범위','기간별 비교 보류 근거(모델 제외)',
  '참고 이력(모델 제외)','첫 관측','기준일까지 마지막 관측','관측 수','기준일 이후 제외 수','기준일 후 보도 수(CNN)','이력 출처','이력 대표 링크','이력 구분','기준일 당일 보도 수(CNN)','기준일 전 최종 보도일(CNN)','해당 마감일(CNN)','마감 점수(2차 보고)',
  '그래프 구분','표시 기준 또는 보류 사유','그래프 첫 관측','그래프 마지막 관측','표시 표본 수','그래프 보고·추정','그래프·요약 출처 링크','별도 핵심 수치(모델 제외)','기본 참고값 시점 주의','참고 그래프 발표·보도일 구분']];
 const comparisonDates={
  btc:history.publicIndexReference('btc','1d').asOf,
  nasdaq100_futures:history.publicIndexReference('nasdaq100_futures','3y').asOf,
  cnn_fear_greed:follow.CNN_CLOSE_CORROBORATION.asOf,
  btc_etf:flows.FARSIDE_B174.checkedOn,
  retail_buying:follow.RETAIL_REPORT.published,
  nasdaq100_growth_margin:follow.NDX_CY_ESTIMATE.asOf,
 };
 for(const [symbol,{asOf,definitions}] of Object.entries(results)){
  if(definitions.length!==47||new Set(definitions.map(d=>d.id)).size!==47)throw Error('2.5 지표 구성 확인 필요');
  for(const d of definitions){
   const {id,observation:o,reference:r}=d;
   for(const row of fundReview(d,asOf,follow.LIPPER_US_EQUITY))funds.push([release,symbol,asOf,...row]);
   for(const row of flowReview(d,asOf,follow,gap))review.push([release,symbol,asOf,...row]);
   const card=cards.get(id)??compareReference(d,asOf,{dashboard,follow,gap,spot,etf,xtb,sessions,cnn,chip:chips.get(id)});
   if(!layout.has(id))throw Error(id+' 1.5 지표 누락');
   if(id==='gpu_price'&&r?.published>asOf){
    const offer=earlierGpuOffer(asOf);
    if(offer){
     const [original]=policy.curatedEditions(id);
     assert.equal(offer.date,card.date);
     assert.equal(offer.value,r.display);
     assert.equal(offer.url,original.url);
     assert.equal(offer.event.published,original.published);
     assert.equal(offer.source,card.source);
     assert.ok(!o&&d.comparison.hold&&!d.changeAudit.supplement);
     card.status='보관 호가 일치 · '+original.published+' 보도 · 후속 비교 보도 제외';
    }
   }
   const basis=id==='srf'?'RPONTSYD 국채 담보만 · ':id==='on_rrp'?'RRPONTSYD 국채 역레포만 · ':'';
   const change=changeReview(d,card,{dashboard,follow,gap,spot,sessions,history,chip:chips.get(id)},asOf);
   if(basis&&change[0])change[0]=basis+change[0];
   const h=o?null:referenceHistory(id,asOf);
   const plot=o?directPlot({id,fields:o.values,unit:o.unit,date:o.date,source:o.source,estimated:o.classification!=='보고',
    previousDate:o.previousDate,previousValue:o.publishedPair?.previousValue,signs:[o.publishedPair?.direction],publicSourceUrl:o.url},items.get(id),asOf,fx):referencePlot(id,asOf);
   if(!o&&['vix','cnn_fear_greed','fear_greed'].includes(id)){
    const mood=follow.SENTIMENT_PUBLIC[id];
    const archivedVix=yahooVix.yahooBase.map(([date,value])=>({date,value,url:yahooVix.yahooHistory}));
    const expected=r.date<=asOf?null:id==='vix'?
     (mood.priorDate<=asOf?{date:mood.priorDate,value:mood.prior,url:mood.url}:archivedVix.find(p=>p.date===asOf)):
     id==='cnn_fear_greed'?follow.CNN_BENZINGA_HISTORY.points.filter(p=>p.date<=asOf&&p.published<asOf).at(-1):
     mood.points.filter(p=>p.date<=asOf).at(-1);
    assert.equal(!!r.cutoff,!!expected,id+' 기준일 대조 누락');
    if(expected){
     assert.equal(r.cutoff.date,expected.date);
     assert.equal(r.cutoff.value,expected.value);
     assert.equal(r.cutoff.url,expected.url??expected.sourceUrl);
     const {prior,delta,hold}=r.cutoff;
     if(id==='cnn_fear_greed'){
      const other=follow.CNN_CLOSE_REFERENCE.points.find(p=>p.date===expected.date);
      if(other&&other.value!==expected.value){
       assert.ok(hold?.includes(other.value+'점과 불일치'));
       assert.equal(r.cutoff.alternate.url,follow.CNN_CLOSE_REFERENCE.url);
       assert.equal(r.cutoff.alternate.value,other.value);
      }
      assert.equal(delta,undefined);
     }else{
      const base=id==='vix'?archivedVix:
       mood.points.filter(p=>p.sourceUrl===expected.sourceUrl);
      const before=id==='vix'?base.find(p=>p.date===items.get('sp500').rows.findLast(row=>row.date<expected.date)?.date):
       base.find(p=>Date.parse(expected.date)-Date.parse(p.date)===86400000);
      assert.equal(!!prior,!!before,id+' 직전 보고값 연결 확인');
      if(before){
       assert.deepStrictEqual(prior,{date:before.date,value:before.value,url:before.url??before.sourceUrl});
       assert.equal(delta,(Math.round(expected.value*100)-Math.round(before.value*100))/100);
      }
     }
     if(plot?.samples){
      assert.equal(plot.samples.at(-1).date,expected.date);
      assert.equal(plot.samples.at(-1).value,expected.value);
     }
    }
   }
   if(o)assert.ok(plot?.samples,id+' 직접 입력 그래프 누락');
   // A prior snapshot must not borrow a later pair just to complete the audit.
   // StatMuse has dated daily pairs in the saved history, even before
   // the latest one-day card. Require the exact pair at this cutoff.
   const boundary=id==='gpu_price'?r?.published:id==='btc'?
    btcDaily(asOf,history.publicIndexReference(id,'3y'))?.asOf??comparisonDates.btc:comparisonDates[id];
   const deferred=d.comparison.hold&&validDay(boundary)&&boundary>asOf;
   const reason=deferred?'별도 대조 기준 '+boundary+' · 전망 기준일 이후 · 수치 제외':'';
   if(deferred){
    assert.ok(!o&&!d.used&&d.role==='미사용'&&!d.changeAudit.context&&!d.changeAudit.supplement&&
     !comparisonEvidence(id,r,asOf,plot),id+' 기준일 이후 별도 비교 혼입');
    held.push([release,symbol,asOf,id,d.label,d.comparison.hold,'시점 보류',reason,
     ...Array(12).fill(''),reason,referenceAvailability(id,r,asOf).label]);
   }else if(d.comparison.hold){
    const evidence=comparisonEvidence(id,r,asOf,plot);
    const pair=d.changeAudit.context??d.changeAudit.supplement;
    assert.ok(evidence&&pair,id+' 보류 비교 근거 누락');
    for(const [i,original] of [pair.a,pair.b].entries()){
     const p=evidence.points[i];
     assert.equal(p.value,original.value,id);
     assert.equal(p.date,original.date,id);
     assert.equal(p.url,original.url,id);
     assert.equal(p.published,original.published,id);
    }
    held.push([release,symbol,asOf,id,d.label,d.comparison.hold,evidence.type,evidence.basis,evidence.unit,
     ...evidence.points.flatMap(p=>[p.text,p.date,p.value,p.published??'미확인',p.url]),evidence.change,evidence.timing,referenceAvailability(id,r,asOf).label]);
    if(d.changeAudit.context)assert.equal(evidence.change,undefined);
    else{
     assert.equal(parseFloat(evidence.change.replace('약 ','')),pair.amount,id);
     assert.ok(evidence.change.endsWith(pair.unit),id);
    }
   }
   const hosted=!o&&hostedPlot(id,asOf);
   const facts=!o&&!plot&&!hosted?reportFacts(id,asOf):null;
   if(!o)verifyCardEvidence(id,asOf,hosted,facts,{gap,yahooVix,hyArchive,scalars,follow,preview2027,etf,coin});
   // Share observations only after confirming identical dates, values and sources.
   if(plot?.samples&&seen.has(asOf+id)){
    assert.deepStrictEqual(plot,seen.get(asOf+id),id+' 동일 기준일 지수 간 그래프 불일치');
   }else if(plot?.samples){
    if(o){
     checkChart(id,plot,o.date);
     assert.equal(plot.pair.file,o.publishedPair.file);
     assert.equal(plot.pair.ticker,o.publishedPair.ticker);
     assert.deepEqual(plot.samples.filter(p=>p.endpoint).map(p=>p.date),[o.previousDate,o.date]);
    }
    seen.set(asOf+id,plot);
    const lines=Object.entries(plot.lines);
    const values=lines[0][1];
    assert.equal(plot.samples.length,values.length);
    if(id==='hbm_price'){
     const expected=chips.get(id).points.filter(p=>p.date<=asOf);
     assert.deepEqual(plot.samples.map(p=>[p.date,p.value,p.url,p.published]),
      expected.map(p=>[p.date,p.value,p.url,p.date]),'1.5 HBM3E 장기 계약가 보도 추정');
    }
    if(id==='dram_price'){
     const expected=chips.get(id).points.filter(p=>p.date<=asOf);
     const report=priorSpot.DRAM_SPOT_PRIOR_REPORT;
     for(const row of report.rows){
      if(row.sku!=='DDR5 16Gb (2Gx8) 4800/5600'||row.reportDate>asOf||!row.session)continue;
      expected.push({date:row.asOf,value:row.value,url:report.url});
      const sample=plot.samples.find(p=>p.date===row.asOf);
      assert.equal(sample?.published,row.reportDate);
      assert.equal(sample?.session,row.session);
     }
     assert.deepEqual(plot.samples.map(({date,value,url})=>({date,value,url})),
      expected.sort((a,b)=>a.date.localeCompare(b.date)),'1.5 DDR5 호가 표본 대조');
    }
    if(['dow','nasdaq','sox','nasdaq100_futures'].includes(id)){
     const rows=history.publicIndexReference(id,'3y').points.filter(p=>p.date<=asOf&&
      Date.parse(asOf)-Date.parse(p.date)<=(id==='nasdaq100_futures'?90:30)*86400000);
     assert.deepEqual(plot.samples.map(p=>[p.date,p.value,p.url]),rows.map(p=>[p.date,p.value,p.sourceUrl]),id);
     for(const [i,p] of plot.samples.entries()){
      if(!p.daily)continue;
      assert.ok(i>0&&id!=='nasdaq100_futures');
      const prev=rows[i-1];
      assert.equal(p.daily.prior,prev.date);
      assert.equal(p.daily.value,prev.value);
      assert.equal(p.daily.delta,(Math.round(rows[i].value*100)-Math.round(prev.value*100))/100);
     }
    }
    if(['dow','nasdaq'].includes(id)){
     const report=ap.AP_CLOSE_BASIS;
     const point=plot.samples.find(p=>p.date===report.observedOn);
     if(point){
      assert.equal(point.url,report.sourceUrl);
      assert.equal(point.published,report.reportedAt.slice(0,10));
      assert.ok(point.afterClose&&point.session.includes(report.reportedAt));
     }
    }
    const dailyRows=id==='us2y'?history.DGS2_ROWS:
     ['sofr','on_rrp','srf'].includes(id)?scalars.PUBLIC_SCALAR_HISTORY[id].rows:
     ['cdx_ig','cdx_hy'].includes(id)?dashboard.dashboardReference({id},'1Y').points:null;
    if(dailyRows)verifyDailyRows(id,plot,dailyRows,cdx,gap.PUBLIC_GAP_REFS[id]);
    const balances=id==='tga'?history.PUBLIC_TGA_ROWS:
     id==='margin_debt'?finra.FINRA_REFERENCE.rows.map(([date,value])=>({date,value})):
     ['fed_assets','fed_treasuries','bank_reserves','m2'].includes(id)?scalars.PUBLIC_SCALAR_HISTORY[id].rows:null;
    for(const [i,p] of plot.samples.entries()){
     if(balances){
      const original=balances.filter(row=>row.date===plot.labels[i]||row.date===p.date);
      assert.equal(original.length,1,id+' 잔액 기준일');
      assert.equal(p.value,original[0].value);
      if(i&&!plot.breaks[i]){
       assert.equal(p.balance.prior,plot.labels[i-1]);
       assert.equal(p.balance.unit,lines[0][0]);
       assert.equal(p.balance.delta,Number((p.value-values[i-1]).toFixed(1)));
      }else assert.ok(!p.balance);
      const ref=h41.h41BasisReference(id,p.date);
      if(ref&&ref.checkedOn<=asOf&&ref.publication<asOf&&p.balance){
       assert.equal(p.value,ref.wednesday);
       assert.equal(p.release.day,ref.publication);
       assert.equal(p.balance.week.url,ref.sourceUrl);
       assert.equal(p.balance.week.average,ref.average);
       assert.equal(p.balance.week.change,ref.averageWeeklyChange);
      }else assert.ok(!p.balance?.week);
     }
     if(p.sameSource){
      const pair=p.sameSource;
      const prior=plot.samples.slice(0,i-1).findLast(q=>q.source===p.source&&q.url===p.url&&q.session===p.session);
      assert.ok(prior&&p.comparisonHold&&!p.daily&&prior.date<plot.samples[i-1].date);
      assert.deepEqual([pair.prior,pair.value,pair.url,pair.unit],[prior.date,prior.value,prior.url,lines[0][0]]);
      assert.equal(pair.delta,(Math.round(p.value*1000)-Math.round(prior.value*1000))/1000);
     }
     if(i&&p.comparisonHold)assert.ok(plot.breaks[i],id+' 비교 보류 구간 연결선 확인 필요');
     assert.equal(lines.length,p.upperUrl?2:1);
     assert.ok(validDay(p.date)&&p.date<=asOf&&plot.labels[i]===p.date.slice(0,plot.labels[i].length));
     assert.ok(!p.published||validDay(p.published)&&p.published>=p.date&&p.published<=asOf);
     assert.ok(p.source&&p.url.startsWith('https://')&&plot.kind);
     if(p.firstRelease)assert.ok(validDay(p.firstRelease)&&p.firstRelease>=p.date&&p.firstRelease<=asOf,id+' 최초 발표일 범위');
     if(p.release)assert.ok(p.release.day<asOf||p.release.day===asOf&&!p.release.afterClose);
     assert.deepStrictEqual(p.receipt,nyFedReceipt(id,p.date,asOf,receipts.RECURRING_RECEIPTS));
     if(priceIds.includes(id)){
      const original=gap.PUBLIC_GAP_REFS[id].points.filter(q=>q.date===p.date);
      assert.equal(original.length,1);
      assert.equal(original[0].value,p.value);
      assert.equal(p.url,original[0].sourceUrl??gap.PUBLIC_GAP_REFS[id].url);
      assert.ok(p.edition&&p.edition!=='공개 비교 자료',id+' 인용판 누락');
      assert.equal(p.date.slice(0,7),plot.labels[i]);
      if(i){
       const month=new Date(p.date);
       month.setUTCMonth(month.getUTCMonth()-1,1);
       const previous=gap.PUBLIC_GAP_REFS[id].points.find(q=>q.date.startsWith(month.toISOString().slice(0,7)));
       assert.equal(!!p.monthly.gap,!previous);
       if(previous){
        assert.equal(previous.date,plot.samples[i-1].date);
        assert.equal(p.monthly.url,plot.samples[i-1].url);
        assert.equal(p.monthly.previousEdition,p.url!==plot.samples[i-1].url?plot.samples[i-1].edition:undefined);
       }else assert.ok(plot.breaks[i]&&!p.monthly.url);
      }
      if(i===plot.samples.length-1&&r?.date===plot.labels[i]){
       assert.equal(r.display,p.value.toFixed(1)+' %');
       assert.equal(r.changeLabel,p.monthly.label);
      }
     }
     if(id==='sox_forward_pe'||id==='nasdaq100_forward_pe'){
      const source=id==='sox_forward_pe'?follow.SOX_NTM:follow.NASDAQ_NTM;
      const edition=source.filter(q=>q.date===p.date&&q.url===p.url&&q.published===p.published);
      assert.equal(edition.length,1);
      const [{value,average}]=edition;
      assert.ok(p.published<asOf);
      assert.equal(p.value,value);
      assert.equal(p.benchmark.average,average);
      assert.equal(p.benchmark.gap,Number(((value/average-1)*100).toFixed(2)));
     }
     const check=p.crossCheck;
     if(['cnn_fear_greed','nasdaq100_futures','btc'].includes(id)){
      const other=id==='btc'?history.publicIndexReference(id,'3y'):
       id==='cnn_fear_greed'?follow.CNN_CLOSE_REFERENCE:history.NQ_RTH_REFERENCE;
      if(id==='btc')assert.equal(plot.notice,history.PUBLIC_BTC_NOTICE);
      const matches=other.points.filter(point=>point.date===p.date);
      assert.ok(matches.length<=1);
      assert.equal(!!check,matches.length===1);
      if(check){
       assert.equal(check.url,matches[0].sourceUrl??other.url);
       assert.equal(check.value,matches[0].value);
       assert.equal(check.difference,Math.abs(p.value-check.value));
       assert.equal(check.checked,other.checked);
      }
     }
     if(p.estimateChange){
      const change=p.estimateChange;
      const prior=plot.samples[i-1];
      assert.ok(prior&&prior.published<=p.published&&p.published<=asOf&&!p.benchmark?.repeated);
      assert.equal(change.url,prior.url);
      assert.equal(change.prior,prior.date);
      assert.equal(change.delta,(Math.round(p.value*100)-Math.round(prior.value*100))/100);
     }
     for(const [j,[unit,line]] of lines.entries()){
      const change=p.estimateChange??p.daily??p.bounds?.[j];
      const url=j?p.upperUrl:p.url;
      if(p.bounds){
       assert.equal(change.url,url);
       assert.equal(change.value,line[i-1]);
       assert.equal(change.delta,Math.round((line[i]-line[i-1])*100));
       assert.equal(p.decision.url,gap.PUBLIC_GAP_REFS[id].url);
      }
      assert.ok(url.startsWith('https://')&&Number.isFinite(line[i]));
      assert.equal(line[i],p.upperUrl?(j?p.value.upper:p.value.lower):p.value);
      samples.push([release,asOf,id,d.label,plot.basis,plot.labels[i],p.session,line[i],unit,
       p.excludeChange?plot.kind+' · '+p.excludeChange:plot.kind,p.published??p.firstRelease??'미확인',p.source,url,p.role??'참고 · 계산 제외',p.edition??plot.notice??scalarSources.get(id)?.notice,
       p.release?.day,p.release?.agency,p.release?.link,p.release?.afterClose?'장 마감 후':'',
       check?.source,check?.value,check?.difference,check&&(check.checked??'미확인'),check?.url,check?.detail,
       p.receipt?.collectedAt,p.receipt&&(p.receipt.late?'기준 종가 이후':'기준 종가 이내'),p.receipt?.url,[p.publicationKind,samplePublication(p,asOf).boundary].filter(Boolean).join(' · '),
       priceIds.includes(id)?p.value.toFixed(1):'',p.benchmark?.average,p.benchmark?.gap,p.benchmark?.detail,p.monthly?.note,p.monthly?.url,
       p.balance?.prior,p.balance?.delta,p.balance?.week?.average,p.balance?.week?.change,
       p.balance?.week?.detail??p.balance?.detail,
       change?.prior,change?.value,change?.delta,change?.unit,p.daily?.gap?p.daily.gapNote||'전일 대비 아님':'',
       p.credit?.checked,p.credit?.spread,p.credit?.detail,change?.detail??p.comparisonHold,change?.url,p.decision?.detail,p.decision?.url,observationReading(p,asOf),
       p.sameSource?.prior,p.sameSource?.value,p.sameSource?.delta,p.sameSource?.detail,p.sameSource?.url,
       plot.pair?.file,plot.pair?.ticker,plot.pair?.url,plot.pair&&(p.endpoint??'과거 이력 · 현재 방향 산출 제외')]);
     }
    }
   }
   const links=plot?.samples?[...new Set(plot.samples.flatMap(p=>p.upperUrl?[p.url,p.upperUrl]:[p.url]))].join(' '):facts?.citations.map(c=>c.url).join(' ')??hosted?.image??o?.url??h?.url??r?.url;
   rows.push([release,layout.get(id),symbol,asOf,id,d.label,d.role,
    routeDisplay(o&&{id,fields:o.values,unit:o.unit},r),o?.date??r?.date,o?.classification??r?.kind,o?.source??r?.source,o?.url??r?.url,
    basis+(card.status??compareCard(d,asOf,card)),card.date,
    o?publicValue({id,fields:o.values,unit:''}).trim():card.value,card.unit,card.kind,card.source,card.url,
    d.connection.release?.published,d.connection.release?.timing,o?.values[0],
    ...(deferred?[reason,...Array(6).fill('')]:heldReview(d,asOf,{flows,history,coin,follow,dashboard,preview2027,chip:chips.get(id)})),
    ...change,
    ...settlementReview(d,asOf,gap),...scalarReview(d,asOf,gap,receipts.RECURRING_RECEIPTS),...periodReview(d,history,PERIODS),
    h?.label,h?.first,h?.last,h?.count,h?.late,h?.after,h?.source,h?.url,h?.kind,h?.sameDay,h?.prior?.published,h?.prior?.date,h?.prior?.value,
    plot?(o?'직접 입력 이력':'참고 이력'):hosted?'출처 그래프 링크':facts?'핵심 수치 · 시계열 보류':'그래프 보류',
    [plot?.basis??hosted?.source??facts?.basis??(plot?d.label:d.comparison.hold??'같은 기준의 관측값 부족'),
     !o&&chartTiming(id,r,asOf,plot,hosted)].filter(Boolean).join(' · '),
    plot?.labels[0],plot?.labels.at(-1)??hosted?.date,plot?.labels.length,plot?.kind??hosted?.kind??facts?.kind,links,
    facts&&[facts.basis,...facts.facts.map(pair=>pair.join(' '))].join(' · '),o?'':referenceAvailability(id,r,asOf).label,
    o?'':referenceUseNote(plot,hosted,facts,asOf)]);
  }
 }
 if(report==='held')return encodeCsv(held);
 if(report==='pairs'){
  const days=new Set(Object.values(results).map(r=>r.asOf));
  if(days.size!==1)throw Error('공통 전망 기준일 확인 필요');
  const [day]=days;
  const ledger=sourcePairs(release,day,history,follow);
  // Only the H.10 series participates in v3. The Yahoo side was checked
  // against the separate saved file in verifyChartRows.
  for(const p of seen.get(day+'usdkrw')?.samples??[]){
   const q=p.crossCheck;
   if(q)ledger.push([release,day,'usdkrw',p.date,p.source,p.value,'미확인',p.url,
    q.source,q.value,'미확인',q.url,'KRW/USD',q.difference,'관측 시각·기준 별도 · 등락률 아님',
    'H.10 '+p.role+' · Yahoo 보조값 모델 제외','선택한 관측값 출처에 표시']);
  }
  return encodeCsv(ledger);
 }
 return encodeCsv(report==='samples'?samples:report==='periods'?periods:report==='funds'?funds:report==='flows'||report===true?review:rows);
}

export async function rateReceiptCsv(asOf){
 const {rateRows,nyFedRows}=await import('./phase25-rate-receipts.mjs');
 const [{PUBLIC_GAP_REFS},{US2Y_PUBLIC_ROWS},{OFFICIAL_GAP_KEYS},{RECURRING_RECEIPTS}]=await sourceModules('rates');
 const rows=rateRows(asOf,PUBLIC_GAP_REFS,US2Y_PUBLIC_ROWS,[...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS],release);
 return encodeCsv([...rows,...nyFedRows(asOf,RECURRING_RECEIPTS,release)]);
}

// Reuse the pinned 1.5 pure projector, never its network loader. Compare
// split-adjusted quotes only. No company prices enter the 47 indicator set.
export async function watchCsv(report,portfolio,results,today){
 const {projectPublishedWatchYahoo,publishedWatchHistory}=await sourceModules('watch');
 const snapshot=projectPublishedWatchYahoo(report,{today});
 if(report.observations.some(r=>!reportedMarketClose(r)))
  throw Error('관심종목 미확정 종가 포함');
 const rows=[['1.5 대조 커밋','지수','전망 기준일','종목','출처','게시 파일','게시 시각','첫 관측일','마지막 관측일','보고 종가(USD)','기준일까지 관측 수','이후 제외 수','과거 사례 수','종료일과 직전 거래일 모두 관측','포트폴리오 공통일','분할조정 종가 일치','대조 파일','참고 구분']];
 for(const ticker of snapshot.series.keys()){
  const h=publishedWatchHistory(snapshot,ticker,null,{today});
  if(!h)throw Error(ticker+' 게시 이력 부족');
  const other=portfolioRowsFor(portfolio,ticker);
  for(const [symbol,{sessionMap,asOf,verifiedWindows}] of Object.entries(results)){
   if(!validDay(asOf)||!sessionMap?.length||sessionMap.length!==verifiedWindows)throw Error(symbol+' 사례 기준 확인 필요');
   const quotes=new Map(h.rows.filter(p=>p.date<=asOf).map(p=>[p.date,p.close]));
   const dates=[...quotes.keys()];
   const common=other?.filter(p=>quotes.has(p.date))??[];
   const matched=common.filter(p=>Math.abs(p.adjustedClose-quotes.get(p.date))<=1e-8).length;
   if(matched!==common.length)throw Error(ticker+' 분할조정 종가 불일치');
   const pairs=sessionMap.filter(({start,prior,end})=>start<=prior&&prior<end&&quotes.has(prior)&&quotes.has(end));
   rows.push([release,symbol,asOf,ticker,h.label,h.url,h.publishedAt,dates[0],dates.at(-1),quotes.get(dates.at(-1)),
    dates.length,h.rows.length-dates.length,sessionMap.length,pairs.length,other?common.length:null,
    other?matched:null,other?'portfolio-public-history.json':'','사후 날짜 대조 · 당시 공개 시각 미확인 · 모델 제외']);
  }
 }
 return encodeCsv(rows);
}

// Public source metadata only. A single reviewed indicator may have a second
// receipt with a different cutoff. Never export a private row or receipt key.
export function intakeCsv(results,now){
 const rows=[['1.5 원본 커밋','점검일(KST)','지수','전망 기준일','지표 ID','지표','v3 활용','점검 결과',
  '관측일','자료 구분','원문','보관·발표 시점','기준일 대조','추가 대조(별도 집계 제외)',
  '대표 수집 기록 수(중복 제거)','최근 관측일','최근 자료 구분','최근 원문','최근 수집·발표','최근 관측 시점 구분',
  '기준 종가까지 수집된 최근 관측일','마감 내 자료 구분','마감 내 원문','마감 내 수집·발표',
  '대조 대상','대조 기준일','보고·추정','대조 출처','대조 원문','게시 파일','종목 코드','대조 자료 시점','이전 점검 추가 대조(수치 입력 제외)','동일 관측일 대표 출처(종가 일치 미검증)']];
 for(const [symbol,{asOf,definitions}] of Object.entries(results)){
  const audit=intakeStatus(asOf,now);
  const defs=new Map(definitions.map(d=>[d.id,d]));
  if(!audit||defs.size!==47||definitions.length!==47)throw Error(symbol+' 47개 점검 기록 필요');
  for(const r of audit.rows){
   const d=defs.get(r.id);
   if(!d||r.outcome==='new-observation'&&(!r.timing||!r.date||!r.url))
    throw Error(symbol+' '+r.id+' 최신 점검 근거 불일치');
   const extra=r.extra.map(e=>[e.date,e.kind,e.url,e.timing,receiptStatus(e)].filter(Boolean).join(' · '));
   const {editions,latest,byClose}=r.trail;
   // The model can use an older observation from another provider (e.g.
   // H.10 vs Yahoo FX). Do not derive a numerical match from a date alone.
   const o=d.used?d.observation:d.reference;
   const kind=d.used?o?.classification:o?.kind;
   if(!o?.date||!kind||!o.source||!o.url?.startsWith('https://'))
    throw Error(symbol+' '+r.id+' 입력 또는 참고 출처 확인 필요');
   const period=o.date.slice(0,10);
   const monthly=/^\d{4}-\d{2}$/.test(period);
   const late=period>(monthly?asOf.slice(0,7):asOf);
   if(d.used&&late)throw Error(symbol+' '+r.id+' 기준일 이후 입력');
   const scope=late?'기준일 이후 · 사후 참고':monthly?'월 단위 · 발표일 별도':'기준일 이내 · 공개 시점 별도';
   rows.push([release,audit.checkedOn,symbol,asOf,r.id,r.label,d.role,r.status,r.date,r.kind,r.url,r.timing,
    receiptStatus(r)||'점검 기록 · 입력 적격성 별도',extra.join(' | '),
    editions,latest?.date,latest?.kind,latest?.url,latest?.timing,latest&&receiptStatus(latest),
    byClose?.date,byClose?.kind,byClose?.url,byClose?.timing,
    d.used?'v3 직접 입력':'별도 참고 · 수치 입력 제외',o.date,kind,o.source,o.url,
    o.publishedPair?.file,o.publishedPair?.ticker,scope,
    r.trail.archived.map(e=>[e.checkedOn+' KST 점검',e.date,e.kind,e.url,e.timing,receiptStatus(e)].filter(Boolean).join(' · ')).join(' | '),
    r.trail.sameDay.map(e=>[e.date,e.kind,e.url,e.timing,receiptStatus(e)].filter(Boolean).join(' · ')).join(' | ')]);
  }
 }
 return encodeCsv(rows);
}

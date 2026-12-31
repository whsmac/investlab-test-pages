import {ndxValuationReport} from '../market/phase15-ndx-valuation-report.mjs';
import {trackerSourceGapLabel} from '../market/phase15-tracker-source-gap-register.mjs';
import {createIntakeAuditPreview,intakeAuditSummary,dailyDraftSummary,dailyRouteSummary} from '../market/phase15-intake-audit-preview.mjs';
import {intakeRouteLabel} from '../market/phase15-intake-route-plan.mjs';
import {publicReviewSummary} from '../market/phase15-public-review-summary.mjs';
import {renderTrackerSourceRoute} from './phase15-tracker-source-route-ui.mjs';
import {createReviewPreview} from '../market/phase15-review-preview.mjs';
import {renderPrimaryPublicReference} from './phase15-primary-public-reference.mjs';
import {createFngPublicReader} from '../market/phase15-fng-public-reader.mjs';
import {renderPublicEvidence} from './phase15-public-evidence-ui.mjs';
import {renderNdxPublicEvidence,renderCdxSettlementReference} from './phase15-muse-b224-evidence-ui.mjs';
import {localReportPoints} from '../market/phase15-report-points.mjs';
import {localMemberPacket} from '../market/phase15-pair-view.mjs';
import {yahooDisplay,isYahooDisplay} from '../market/phase15-yahoo-vix.mjs';
import {mountOverview} from './phase15-overview.mjs';
import {h41BasisReference} from '../market/phase15-h41-basis-reference.mjs';
import {renderApCloseReport} from './phase15-ap-close-local-report-ui.mjs';
import {renderMemoryPrior} from './phase15-memory-prior-ui.mjs';
import {renderCtaAdditional} from './phase15-cta-additional-local-report-ui.mjs';
import {renderCitiMemory} from './phase15-citi-memory-local-report-ui.mjs';
import {renderGpuPoetMonthly} from './phase15-gpu-poet-monthly-local-report-ui.mjs';
import {renderFactSetGrowthPriorReport} from './phase15-factset-growth-prior-local-report-ui.mjs';
import {renderFactSetQuarterlyLocalReport} from './phase15-factset-quarterly-local-report-ui.mjs';
import {renderGpuPublicReports} from './phase15-gpu-public-reports-ui.mjs';
import {renderHyBoundaryReport} from './phase15-hy-boundary-local-report-ui.mjs';
import {createPhase15LocalReaders} from '../market/phase15-local-readers.mjs';
import {createLocalFileBatch} from '../market/phase15-local-file-batch.mjs';
import {drawLocalFileBatch} from './phase15-local-file-batch-ui.mjs';
import {renderNqYahooHistory} from './phase15-nq-yahoo-local-history-ui.mjs';
import {renderSoxPublicPeReference} from './phase15-sox-public-pe-reference-ui.mjs';
import {renderNqAnnualHistory} from './phase15-nq-annual-local-history-ui.mjs';
import {renderMusePublicReference} from './phase15-muse-public-reference-ui.mjs';
import {renderCtaPriorReport} from './phase15-cta-prior-editions-local-report-ui.mjs';
import {renderMemorySameProduct} from './phase15-memory-same-product-ui.mjs';
import {renderServerDdr5Report} from './phase15-server-ddr5-contract-local-report-ui.mjs';
import {renderSsdPostquarterReport} from './phase15-ssd-postquarter-local-report-ui.mjs';
import {renderHbmVendorReport} from './phase15-hbm-vendor-per-gb-local-report-ui.mjs';
import {renderHbmSkuAudit} from './phase15-hbm-sku-local-report-ui.mjs';
import {renderHbmRangeReport} from './phase15-hbm-range-local-report-ui.mjs';
import {renderNdxMemberLocalHistory} from './phase15-ndx-member-local-history-ui.mjs';
import {renderNqSentimentHistory} from './phase15-nq-sentiment-local-history-ui.mjs';
import {renderGpuOfferLocalHistory} from './phase15-gpu-offer-local-history-ui.mjs';
import {renderFactSetAnnualLocalReport} from './phase15-factset-annual-local-report-ui.mjs';
import {renderFedPeLocalHistory} from './phase15-fed-pe-local-history-ui.mjs';
import {renderBtcEtfHistory} from './phase15-btc-etf-local-history-ui.mjs';
import {createLocalCumulativeCompare} from '../market/phase15-local-cumulative-compare.mjs';
import {renderLocalCumulativeCompare} from './phase15-local-cumulative-compare-ui.mjs';
import {renderDjiaLocalHistory} from './phase15-djia-local-history-ui.mjs';
import {renderGiwLocalHistory} from './phase15-giw-local-history-ui.mjs';
import {renderFredLocalHistory} from './phase15-fred-local-history-ui.mjs';
import {renderNasdaqLocalHistory} from './phase15-nasdaq-local-history-ui.mjs';
import {renderVixLocalFiles} from './phase15-vix-local-files-ui.mjs';
import {referenceCoverage,referenceCoverageSummary,referenceIndicatorSummary} from '../market/phase15-reference-coverage.mjs';
import {dailyReportSupplementSummary} from '../market/phase15-daily-report-facts.mjs';
import {renderDailyReportFacts,renderContractReportSupplement} from './phase15-daily-report-facts-ui.mjs';
import {limitedSourceLabel} from '../market/phase15-limited-source.mjs';
import {isVerifiedTrackerFact} from '../market/phase15-tracker-facts.mjs';
import {dailyReviewHistory,dailyReviewMissingLabel} from '../market/phase15-daily-review.mjs';
import {collectionPlan} from '../market/phase15-recurring-policy.mjs';
import {holdSourceReview} from '../market/phase15-hold-source-review.mjs';
import {GROUPS, PERIODS, SECTIONS} from '../market/phase15-registry.mjs';
import {adaptPhase1,loadPhase15,periodView,supportsPeriod,phase15PublishedReadOrigin} from '../market/phase15-model.mjs';
import {MARKET_SECTORS,heatColor} from '../market/market-trends-model.mjs';
import {balanceWindows,monthlyBalanceWindows} from '../market/phase15-analytics.mjs';
import {renderCloseBriefing,renderGroupChanges,renderEtfSections,renderSectorComparison} from './phase15-overview-ui.mjs';
import {createBoardBriefReader} from '../market/phase15-fed-briefing.mjs';
import {renderBoardBriefing} from './phase15-fed-briefing-ui.mjs';
import {renderTextSections} from './phase15-editions-ui.mjs';
import {readMissingWatchQuoteResult,watchQuoteView} from '../market/phase15-watchlist-quotes.mjs';
import {createWatchlistRead} from '../market/phase15-watchlist-read.mjs';
import {publicWatchHistory} from '../market/phase15-watchlist-close-history.mjs';
import {loadPublishedWatchYahoo,publishedWatchHistory,retainLatestWatchYahoo} from '../market/phase15-watchlist-published-yahoo.mjs';
import {renderM2History} from './phase15-m2-history-ui.mjs';
import {renderWatchlistRead} from './phase15-watchlist-read-ui.mjs';
import {existingM2Client,AUTH_STORAGE,CONFIG_STORAGE} from '../market/phase15-private-m2.mjs';
import {DocumentIdentityError} from '../market/phase15-account-read.mjs';
import {readPrivateArchive,ALL_PRIVATE_IDS} from '../market/phase15-private-archive.mjs';
import {projectUpdateLedger,filterUpdateLedger,UPDATE_FILTERS,itemUpdateSummary,collectionSummary} from '../market/phase15-update-ledger.mjs';
import {prepareIndicatorDisplay} from '../market/phase15-presentation.mjs';
import {indicatorInterpretation,SECTION_GUIDANCE} from '../market/phase15-interpretation.mjs';
import {renderScalarRevisions} from './phase15-scalar-revision-ui.mjs';
import {renderScalarChart,scalarNumber} from './phase15-scalar-chart.mjs';
import {renderNativeHistoryLinks} from './phase15-native-history-ui.mjs';
import {structuredChart,structuredValue,structuredChange} from './phase15-structured-ui.mjs';
import {renderContractArchive} from './phase15-contracts-ui.mjs';
import {createTickerChartButton} from './pilot-tradingview-chart.mjs';
const $=id=>document.getElementById(id);
const num=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:d}):'—';
const isStructured=item=>['range','multi'].includes(item.kind);
const fmtChange=(c,item)=>c?(c.value>0?'+':'')+num(c.value)+' '+(c.unit==='금액'&&item?item.unit:c.unit):'—';
const displayDate=(item,d)=>item.datePrecision==='month'?d.slice(0,7):d;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
function source(item,latest){
 const b=item.binding;
 if(!b.sourceUrl||!item.rows.length&&!isVerifiedTrackerFact(item))return el('span','muted',b.source?b.source+' (연결/관측 대기)':(b.candidate||'원천 미확인')+' (후보)');
 const a=el('a','muted',latest?.source||item.rows.at(-1)?.source||b.source);a.href=item.binding.route==='portfolio-fx'?(item.rows.at(-1)?.source==='Yahoo Finance KRW=X'?'https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json':'https://whsmac.github.io/investlab-test-pages/data/portfolio-public-history.json'):(latest?.sourceUrl||b.sourceUrl);a.target='_blank';a.rel='noopener noreferrer';return a;
}
function holdSourceDetails(item,expanded){
 if(!item.collectionHold&&!isYahooDisplay(item))return null;
 const review=holdSourceReview(item.id);if(!review)return null;
 const details=el('details','phase15-detail');details.dataset.detailKey='hold-source';details.open=expanded.has('hold-source');
 if(isYahooDisplay(item))details.append(el('summary','','Yahoo 종가 및 비교 출처'),el('p','muted','Hansuk 12/28 개인 연구 온라인 이용 승인 · Yahoo Finance ^VIX 일별 보고 · Cboe와 FRED 공통 이력 별도'));
 else details.append(el('summary','','출처와 이전 검토 기록'),el('p','muted','과거 공식 원천 검토 · '+item.collectionHold.since+' 당시 '+item.collectionHold.state+' · '+item.collectionHold.reason),
  el('p','muted','이전 검토일 '+review.checkedOn+((isVerifiedTrackerFact(item)||item.private&&item.rows?.length)?' · 개별 전달/보도값 보관 · 정기 원천 별도':' · 당시 InvestLab 미수집 · 트래커 값/기준일 미대조')),el('p','muted','원천 후보: '+review.candidate),el('p','muted','정의: '+review.definition),el('p','muted','이용조건·범위: '+review.rights));
 // Human navigation only; never initiate a request or use a candidate as a data feed.
 const links=review.links;
 for(const url of links){const parsed=new URL(url);if(parsed.protocol!=='https:')continue;const a=el('a','muted','원천·검토 근거'+' ('+parsed.hostname+')');a.href=url;a.target='_blank';a.rel='noopener noreferrer';const p=el('p');p.append(a);details.append(p);}
 return details;
}
function chart(item,view,{interactive=true}={}){
 if(isVerifiedTrackerFact(item)&&!item.rows.length)return el('p','muted','개별 전망/전달값은 위에 표시했습니다. 실적 또는 비교 가능한 시계열 자료가 부족하여 기간 변화 그래프는 표시하지 않습니다.');
 return isStructured(item)?structuredChart(item,view):renderScalarChart(item,view,{interactive});
}
let localHistoryEpoch=0,privateArchiveLoading=false;
let period='1m',state={items:adaptPhase1(),trends:null},request=0,privateRequest=0,privateItems=new Map(),privateReportFacts=[],privateReferenceCoverage=null,m2Selection={},publicPolicyItem=null;
const compareEvidence=()=>({ready:!privateArchiveLoading&&(privateItems.size>0||privateReportFacts.length>0)&&localBatch.view().status!=='loading',epoch:privateRequest+':'+localHistoryEpoch,items:privateItems,supplemental:privateReportFacts,phaseOne:state,releases,localHistory:collectLocalHistory,localReports:collectLocalReports});
const cumulativeReader=createLocalCumulativeCompare({getExisting:compareEvidence,onChange:()=>drawCumulativeCompare()});
function drawCumulativeCompare(){const root=$('phase15CumulativeCompare');if(root)renderLocalCumulativeCompare(root,cumulativeReader,{ready:compareEvidence().ready});}
const onLocalFileChange=()=>{localHistoryEpoch++;cumulativeReader.clear({notify:false});if(localBatch.view().status!=='loading')render();};
const {readers,localApCloseReader,localCtaAdditionalReader,localCitiMemoryReader,localGpuPoetMonthlyReader,localMemoryPriorReader,localMemorySameProductReader,localDjiaReader,localGiwReaders,localServerDdr5Reader,localGpuPublicReader,localHyBoundaryReader,localFredReaders,localNqSentimentReaders,localGpuOfferReader,localSoxPublicPeReader,localNqYahooReader,localNqAnnualReader,localMusePublicReader,localCtaPriorReader,localCtaMonthlyPriorReader,localSsdPostquarterReader,localHbmVendorReader,localHbmSkuReader,localHbmRangeReader,localNdxMemberReader,localFactSetAnnualReader,localFactSetQuarterlyReader,localFactSetGrowthPriorReader,localFedPeReader,localBtcEtfReader,localNasdaqReader,localVixReader}=createPhase15LocalReaders({onChange:onLocalFileChange});
function collectLocalReports(){return {apClose:localApCloseReader.view(),ctaAdditional:localCtaAdditionalReader.view(),ctaPrior:localCtaPriorReader.view(),ctaMonthlyPrior:localCtaMonthlyPriorReader.view(),ctaMonthly:localMusePublicReader.view('algo_buying'),ssdPostquarter:localSsdPostquarterReader.view(),ddr5Public:localServerDdr5Reader.view(),memoryPrior:localMemoryPriorReader.view(),memorySameProduct:localMemorySameProductReader.view(),factsetQuarterly:localFactSetQuarterlyReader.view(),factsetGrowthPrior:localFactSetGrowthPriorReader.view(),hbmVendor:localHbmVendorReader.view(),factsetAnnual:localFactSetAnnualReader.view(),hbmRange:localHbmRangeReader.view(),soxPe:localSoxPublicPeReader.view(),hyBoundary:localHyBoundaryReader.view()};}
import {createPinnedNqDisplayRead} from '../market/phase15-nq-yahoo-local-history.mjs';
const publicNqDisplay=createPinnedNqDisplayRead({onChange:()=>{if(!document.hidden)render();}});
function collectLocalHistory(){return [localDjiaReader,...localGiwReaders.values(),...localFredReaders.values(),...localNqSentimentReaders.values(),localNqYahooReader,localBtcEtfReader,localNasdaqReader,localVixReader].flatMap(r=>r.nativeHistory());}

const localBatch=createLocalFileBatch({readers,onChange:()=>{drawBatch();if(localBatch.view().status==='loading'){cumulativeReader.clear({notify:false});drawCumulativeCompare();}else render();}});
const reusePublicNq=()=>{if(!document.hidden&&(state.items.get('nasdaq100_futures')?.rows?.length||0)<60)void publicNqDisplay.read(collectLocalHistory());};
function drawBatch(){
 const busy=localBatch.view().status==='loading';
 $('phase15LocalBatchOpen').disabled=busy;$('phase15LocalBatchFiles').disabled=busy;$('phase15LocalBatchNewEditions').disabled=busy;
 $('indicatorGrid').inert=busy;const dashboard=$('tracker-dashboard');if(dashboard)dashboard.inert=busy;drawLocalFileBatch($('phase15LocalBatchStatus'),localBatch.view());
}
let releases=[];
import {createPrivateRestoreMode,createPublicPolicyRead,createRestoreTask,readAccountBundle,restoreCompletion} from '../market/phase15-account-restore.mjs';
import {preview2027,previewText} from '../market/phase15-annual-preview.mjs';
import {liquidityBrief,hyAnnex,hySettlement,hyOriginal,hyRedUrl} from '../market/phase15-source-brief.mjs';
import {hasAccountSession,observationGroups} from '../market/phase15-account-history.mjs';
const policyRead=createPublicPolicyRead();
const privateRestoreMode=createPrivateRestoreMode();
const restore=createRestoreTask(restoreHistoryNow);
const restoreHistory=()=>{
 if(!document.hidden&&hasAccountSession(window,AUTH_STORAGE)&&watchReader.view(watchPriceOptions()).status==='inactive')void watchReader.open({consent:true});
 if(!document.hidden&&$('accountHistoryStatus')&&hasAccountSession(window,AUTH_STORAGE))return restore.run();
 if(!document.hidden)reusePublicNq();
};
function historyStatus(msg){const node=$('accountHistoryStatus');if(node)node.textContent=msg;}
async function restoreHistoryNow(current,resume,defer){
 if(document.hidden||!$('accountHistoryStatus'))return;

 try{
  if(!hasAccountSession(window,AUTH_STORAGE))return;
  $('accountHistoryRetry').disabled=true;
  historyStatus('계정 장기 이력 자동 복원 중…');
  if(privateRestoreMode.allowed()&&!privateItems.size&&!$('m2PrivateRead').disabled)void openPrivateArchive();
  const client=await existingM2Client();
  if(!current())return;
  const bundle=await readAccountBundle(client,current,{resume});
  const {files,rows,ok,rejected,unavailable=[],manualUnavailable=[],historyIssue,pageFormatUnavailable=[]}=bundle;
  if(!current())return;
  localHistoryEpoch++;cumulativeReader.clear({notify:false});releases=rows;
  if(unavailable.includes('history'))localBatch.clear();
  else if(files)await localBatch.open(files);
  else render();
  if(!current())return;
  const retry=unavailable.length&&defer(bundle);
  const v=localBatch.view();
  const laneLabel=k=>({history:'기준 파일',p15obs:'일별',p15week:'주간',p15inventory:'재고',p15release:'발표',p15gpu:'GPU',p15fsr:'연준 보고서',p15pair:'분기·비교'})[k]??k;
  historyStatus('계정 장기 이력 '+restoreCompletion(v,bundle)+' · '+(v.openedGroups||0)+'/37 경로 · 기준 자료 41개 중 이전 판본 2개 제외 · 최신 발표일은 지표별 확인 · '+(ok?'추가 기록 '+releases.length+'건'+(rejected?' · 형식 보류 '+rejected+'건':''):'추가 기록 조회 실패 · 기존 검증 기록 '+releases.length+'건')+(unavailable.length?' · 일부 미복원 '+unavailable.map(laneLabel).join(', ')+(retry?' · 일시 오류 경로 자동 재시도 예정':' · 다시 복원 버튼으로 미복원 경로 재시도') + (manualUnavailable.length?' · 수동 확인 '+manualUnavailable.map(laneLabel).join(', '):'') + (historyIssue==='archive-format'?' · 기준 파일 형식/누락 확인 필요':'')+(pageFormatUnavailable.length?' · 추가 기록 페이지 형식/누락 확인 '+pageFormatUnavailable.map(laneLabel).join(', '):''):''));
 }catch(error){
  if(!current())return;
  clearLocalFiles();
  historyStatus(defer(error)?'계정 확인 일시 지연 · 자동 재시도 예정':'계정 장기 이력 복원 실패 · 로그인 상태 확인 후 다시 열어 주세요.');
 }finally{if(current()){$('accountHistoryRetry').disabled=false;reusePublicNq();}}
}
function clearLocalFiles(){if($('accountHistoryRetry'))$('accountHistoryRetry').disabled=false;localHistoryEpoch++;cumulativeReader.clear({notify:false});releases=[];historyStatus('계정 장기 이력 해제');localBatch.clear();$('phase15LocalBatchFiles').value='';$('phase15LocalBatchNewEditions').checked=false;}
const boardBriefReader=createBoardBriefReader({getClient:()=>existingM2Client(),onChange:()=>render()});
let watchPhaseOneReady=false;
const watchReader=createWatchlistRead({getClient:()=>existingM2Client(),getMissingQuotes:readMissingWatchQuoteResult,quoteView:watchQuoteView,onChange:()=>{drawWatchReader();refreshWatchStatus();}});
function watchPriceOptions(){
 return {prices:state.trends?.series||new Map(),stale:state.trends?.stale||new Set(),priceSource:{label:'1단계 시장동향 Yahoo 종가 (분할 반영·배당 제외)',url:'https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json'},portfolioPrices:state.portfolioPrices,watchHistory:ticker=>publishedWatchHistory(state.watchYahooPrices,ticker,publicWatchHistory(ticker)),period};
}
function drawWatchReader(){
 const root=$('watchlist');if(!root)return;
 const options=watchPriceOptions();
 if(watchPhaseOneReady)void watchReader.resolveMissingPrices(options);
 renderWatchlistRead(root,watchReader,{...options,onRefresh:()=>void refreshWatchReader()});
}
// Explicit watchlist refresh reuses the latest existing public artifact only;
// period changes and detail toggles never re-request it.
async function refreshWatchReader(){
 const current=state,token=request;
 const [snapshot]=await Promise.all([loadPublishedWatchYahoo({origin:phase15PublishedReadOrigin(location.href)}).catch(()=>null),watchReader.open({consent:true})]);
 if(current!==state||token!==request||document.hidden)return;
 state.watchYahooPrices=retainLatestWatchYahoo(state.watchYahooPrices,snapshot);
 drawWatchReader();refreshWatchStatus();
}
function statusLabel(item){
 const parts=[item.status,item.lastAsOf?'기준일 '+item.lastAsOf:'기준일 미확인',item.cadence+' · 공표 주기'+((item.binding.route?.startsWith('market-')||item.binding.route==='portfolio-fx')?' (기존 일별 종가)':item.private?' (기존 본인 보관본)':item.binding.route==='existing-fomc-samples'?' (선별 발표 표본)':' 후보')];
 return parts.join(' · ');
}
const scalarRevisionSelection=new Map();
// Personal reference status is computed from the live readers, not the last
// batch receipt; it disappears on clear and never changes the main series.
function localHistoryCardSummary(id){
 const candidates=[localGiwReaders.get(id),id==='dow'?localDjiaReader:null,localFredReaders.get(id),id==='vix'?localVixReader:null,id==='sp500_forward_pe'?localFedPeReader:null,id==='nasdaq100_futures'?localNqYahooReader:null,id==='nasdaq'?localNasdaqReader:null,localNqSentimentReaders.get(id),id==='btc_etf'?localBtcEtfReader:null];
 return candidates.map(r=>r?.summary?.()).find(Boolean)||null;
}
const fngPublicReader=createFngPublicReader();
const stagedReviewReader=createReviewPreview({onChange:()=>render()});
const intakeAuditReader=createIntakeAuditPreview({onChange:()=>drawUpdateList()});
function refreshFngPublic(accountDay){const work=fngPublicReader.refresh(accountDay);render();work.then(()=>render());}
function indicatorCard(item,expanded=new Set()){
 const view=periodView(item,item.rows,period),card=el('article','indicator-card');
 if(expanded.has('source-panel'))card.dataset.sourceOpen='true';
 card.dataset.indicatorId=item.id;card.id='indicator-'+item.id;
 const fact=isVerifiedTrackerFact(item),limited=limitedSourceLabel(item);
 const header=el('header'),name=el('strong','',item.label),value=el('div','latest',fact?item.reportedFields.map(f=>f.label+' '+(f.value===null?'미확인':num(f.value)+' '+f.unit)).join(' · '):isStructured(item)?structuredValue(item,view.latest):view.latest?scalarNumber(item,view.latest.value)+' '+item.unit:'—');
 if(fact&&item.reportedFields.length>1){value.textContent='';for(const f of item.reportedFields)value.append(el('div','',f.label+' '+(f.value===null?'미확인':num(f.value)+' '+f.unit)));}
 header.append(name,value);card.append(header);
 card.append(el('p','muted',statusLabel(item)));
 const primaryReference=renderPrimaryPublicReference(item,period,{fngReader:fngPublicReader,onRefresh:refreshFngPublic,reviewReader:stagedReviewReader,expanded});if(primaryReference)card.append(primaryReference);
 const localHistorySummary=localHistoryCardSummary(item.id);
 if(localHistorySummary)card.append(el('p','muted','별도 개인 참고이력 · '+localHistorySummary+' · 본 그래프/현재값과 구분'));
 const basis=h41BasisReference(item.id,item.lastAsOf);
 if(basis){
  const line=el('p','muted','동일 공식 H.4.1 원표 · 주간 일평균 '+num(basis.average)+' USD 백만 · 전주 '+(basis.averageWeeklyChange>0?'+':'')+num(basis.averageWeeklyChange)+' USD 백만 · 수요일 시점 '+num(basis.wednesday)+' USD 백만 · 관측 '+basis.observation+' · 발표 '+basis.publication+' · 별도 참고, 정기 이력과 혼합하지 않음');
  const a=el('a','','공식 원표 (Table 1)');a.href=basis.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';line.append(el('span','',' · '),a);card.append(line);
 }
 const update=el('p','muted');update.id='phase15-update-'+item.id;card.append(update);
 if(limited)card.append(el('p','warning',limited+(item.reportTarget?' · 대상 '+item.reportTarget:'')+' · 기준일 '+(item.lastAsOf||'미확인')+' · 원천 발표일 '+(item.sourcePublishedOn||'미확인')+' · 공식 원표/정기 시계열 별도'));
 if(item.alternativeDefinition)card.append(el('p','warning',(item.curatedReport?'보도·추정 대안 지표 · ':'공식 대안 지표 · ')+item.alternativeDefinition+' · 원본 패리티 미판정'));
 if(isYahooDisplay(item))card.append(el('p','muted',item.detail));
 else {const route=intakeRouteLabel(item.id);if(route)card.append(el('p','muted',route));
  else {const plan=collectionPlan(item.id);card.append(el('p','muted',plan.state==='recurring'?'정기 수집 대상 · '+plan.cadence:'기존 수집 경로 재사용'));}}
 const isFlow=item.kind==='flow',flow=view.flow,partialArchive=item.archiveCoverage?.complete===false;
 const c=el('p','phase15-change',(partialArchive?'복원 관측 기준 · ':'')+PERIODS.find(p=>p.id===period).label+(isFlow?' 순수급 누적 ':' 변화 ')+(isFlow?(flow?num(flow.total)+' '+flow.unit:'—'):isStructured(item)?structuredChange(item,view):fmtChange(view.change,item)));
 if(view.change)c.classList.add(view.change.value>0?'positive':view.change.value<0?'negative':'neutral');
 card.append(c,el('p','muted',view.status+(flow?' · 대상 '+flow.start+' → '+flow.end+(flow.estimated?' · 추정 포함':''):view.baseline?' · 비교 기준 '+displayDate(item,view.baseline):'')));
 if(item.cadence!=='일간'){const available=PERIODS.filter(p=>supportsPeriod(item,p.id));card.append(el('p','muted',available.length?'주기상 지원: '+available.map(p=>p.label).join(' · '):'공표 주기 확인 후 기간 선택 가능'));}
 card.append(source(item,view.latest));
 const sourceDetails=holdSourceDetails(item,expanded);if(sourceDetails)card.append(sourceDetails);
 const trackerRouteDetails=renderTrackerSourceRoute(item.id,expanded.has('tracker-source-route'));if(trackerRouteDetails)card.append(trackerRouteDetails);
 if(view.change?.percent!==undefined&&view.change.percent!==null)card.append(el('p','muted','기간 변화율 '+num(view.change.percent)+'%'));
 if(item.estimated===true&&!limited)card.append(el('p','warning','추정치 포함'));
 if(item.status!=='정상'||item.private)card.append(el('p','warning',item.detail));
 if(partialArchive&&item.archiveCoverage.missing?.length)card.append(el('p','muted','미복원 보관 범위: '+item.archiveCoverage.missing.map(r=>r.releaseDate?'발표 '+r.releaseDate:r.start+' ~ '+r.end).join(' / ')));
 if(item.sourceNotice){card.append(el('p','muted',item.sourceNotice+' (원천 조회 '+(item.sourceRetrievedOn||'미확인')+')'));if(item.sourceNoticeLink){const rights=el('a','muted','원천/이용조건 확인 근거');rights.href=item.sourceNoticeLink;rights.target='_blank';rights.rel='noopener noreferrer';card.append(rights);}}
 if(item.references.length)card.append(el('p','muted',item.references.map(r=>Number.isFinite(r.value)?r.label+' '+num(r.value)+(r.asOf?' (기준 '+r.asOf+')':''):r.label+' (기준값 확인 대기)').join(' · ')));
 if(item.referencePending)card.append(el('p','muted','트래커 상세 참조선·구간 확인 대기'));
 const details=el('details','phase15-detail');details.dataset.detailKey='main';details.open=expanded.has('main');details.append(el('summary','','상세 그래프·자료 정보'),chart(item,view));
 const nativeHistory=renderNativeHistoryLinks(item.id,view);if(nativeHistory)details.append(nativeHistory);
 const interpretation=indicatorInterpretation(item,view,period);
 details.append(el('h4','','지표 해석·브리핑'),el('p','muted',interpretation.explanation),el('p','muted',interpretation.observation));
 if(item.interpretation&&item.interpretation!=='원천 관측값·기준일 및 실제 변화만 표시')details.append(el('p','muted',item.interpretation));
 if(item.id==='m2'&&item.private&&item.editionHistory){
  const history=el('details','phase15-m2-history');history.dataset.detailKey='m2-editions';history.open=expanded.has('m2-editions');
  history.append(el('summary','','보관 발표일·관측월 수정 이력'));
  const body=el('div'),draw=()=>renderM2History(body,item.editionHistory,m2Selection,next=>{m2Selection=next;draw();});
  draw();history.append(body);details.append(history);
 }

 if(item.revisions?.length){
  const history=el('details','phase15-reference-history');history.dataset.detailKey='scalar-revisions';history.open=expanded.has('scalar-revisions');
  history.append(el('summary','','원천 보존 관측값·판본'));const body=el('div');renderScalarRevisions(body,item,scalarRevisionSelection.get(item.id),d=>scalarRevisionSelection.set(item.id,d));history.append(body);details.append(history);
 }
 if(item.referenceHistory?.length){
  const history=el('details','phase15-reference-history');history.dataset.detailKey='references';history.open=expanded.has('references');history.append(el('summary','','참조선 설정·변경 이력'));
  for(const edition of item.referenceHistory.slice().reverse()){
   history.append(el('p','muted',edition.recordedOn+' · '+edition.version+' · '+(edition.scope==='offline-reference-only'?'당시 오프라인 연구 기준':'확정 설계 참고선')+' · '+edition.lines.map(r=>Number.isFinite(r.value)?r.label+' '+num(r.value)+' '+r.unit:r.label+' (동적 산출 방법)').join(' / ')));
   const link=el('a','muted','설정 근거');link.href=edition.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';history.append(link);
  }
  details.append(history);
 }
 for(const note of item.analysisNotes||[])details.append(el('p','muted',note));
 for(const w of balanceWindows(item,item.rows))details.append(el('p','muted',w.weeks+'주: '+(w.amount===null?'기준 관측 부족':num(w.amount)+' '+item.unit+' · '+num(w.percent)+'% · '+w.baseline+' → '+w.asOf)));
 if(item.kind==='balance'&&item.cadence==='월간'){
  details.append(el('p','muted','월간 공표 자료 · 4·13·52주 변화 산출 불가 (주간 수치 추정 금지). 월 단위 보조 비교:'));
  for(const w of monthlyBalanceWindows(item,item.rows))details.append(el('p','muted',w.months+'개월: '+(w.amount===null?'연속 기준 관측 부족':num(w.amount)+' '+item.unit+' · '+(w.percent===null?'변화율 미확인':num(w.percent)+'%')+' · '+w.baseline+' → '+w.asOf)));
 }
 details.append(el('p','muted',(limited?'선택판 보관시각 '+(item.collectedAt||'미확인')+' · 마지막 사실/보도 보관 '+(item.lastPreservationAt||'미확인')+' · 정기 수집 성공 미확인':'수집시각 '+(item.collectedAt||'미확인')+' · 마지막 성공시각 '+(item.lastSuccessAt||'미확인'))+' · 판본 '+(item.version||'미확인')));
 if(item.sourceReportGeneratedOn)details.append(el('p','muted','기존 파일 생성 기준일 '+item.sourceReportGeneratedOn+' · 실제 수집/게시시각 미확인'));
 if(item.sourcePublishedOn)details.append(el('p','muted',(item.private?'마지막 보관 발표일 ':item.binding.route==='existing-fomc-samples'?'마지막 선별 발표일 ':'원천 발표일 ')+item.sourcePublishedOn));
 card.append(details);
 const reference=referenceIndicatorSummary(privateReferenceCoverage?.priority.get(item.id));
 if(reference)card.append(el('p','muted',reference));
 renderDailyReportFacts(card,privateReportFacts.filter(f=>f.id===item.id),{expanded});
 const publicEvidencePanel=renderPublicEvidence(item.id,expanded.has('b229-b230-public'));if(publicEvidencePanel)card.append(publicEvidencePanel);
 if(item.id==='cdx_hy')card.append(renderCdxSettlementReference(expanded.has('cdx-settlement-reference')));
 if(item.id==='hy_spread')card.append(renderHyBoundaryReport(localHyBoundaryReader,expanded.has('hy-boundary-local')));
 if(item.id==='dow')card.append(renderDjiaLocalHistory(localDjiaReader,period));
 if(['dow','nasdaq'].includes(item.id))card.append(renderApCloseReport(item.id,localApCloseReader,expanded.has('ap-close-local')));
 if(localGiwReaders.has(item.id))card.append(renderGiwLocalHistory(item.id,localGiwReaders.get(item.id),period));
 if(localFredReaders.has(item.id))card.append(renderFredLocalHistory(item.id,localFredReaders.get(item.id),period,expanded.has('fred-local')));
 if(item.id==='sox_forward_pe')card.append(renderSoxPublicPeReference(localSoxPublicPeReader,expanded.has('sox-public-pe-reference')));
 if(item.id==='nasdaq100_futures')card.append(renderNqYahooHistory(localNqYahooReader,period,expanded.has('nq-yahoo-local')));
 if(item.id==='nasdaq100_futures')card.append(renderNqAnnualHistory(localNqAnnualReader,expanded.has('nq-annual-local')));
 if(localNqSentimentReaders.has(item.id))card.append(renderNqSentimentHistory(item.id,localNqSentimentReaders.get(item.id),period,expanded.has('nq-sentiment-local')));
 if(item.id==='gpu_price')card.append(renderGpuPoetMonthly(localGpuPoetMonthlyReader,period,expanded.has('gpu-poet-monthly')));
 if(item.id==='gpu_price')card.append(renderGpuPublicReports(localGpuPublicReader,period,expanded.has('gpu-public-local')));
 if(item.id==='gpu_price')card.append(renderGpuOfferLocalHistory(localGpuOfferReader,period,expanded.has('gpu-offer-local')));
 if(['algo_buying','hbm_price'].includes(item.id))card.append(renderMusePublicReference(item.id,localMusePublicReader,expanded.has('muse-reference-'+item.id)));
 if(item.id==='algo_buying')card.append(renderCtaPriorReport(localCtaPriorReader,expanded.has('cta-prior-local')),renderCtaPriorReport(localCtaMonthlyPriorReader,expanded.has('cta-monthly-prior-local'),'1m'),renderCtaAdditional(localCtaAdditionalReader,expanded.has('cta-additional-local')));
 if(item.id==='hbm_price')card.append(renderHbmRangeReport(localHbmRangeReader,expanded.has('hbm-range-local')),renderHbmSkuAudit(localHbmSkuReader,expanded.has('hbm-sku-local')),renderHbmVendorReport(localHbmVendorReader,expanded.has('hbm-vendor-local')));
 if(item.id==='nasdaq100_forward_pe'){
  const r=ndxValuationReport();
  if(r){
   const panel=el('details','phase15-reference-history');panel.dataset.detailKey='ndx-xtb-valuation';panel.open=expanded.has('ndx-xtb-valuation');
   panel.append(el('summary','','별도 공개 NTM P/E 보도 · '+r.publishedOn));
   panel.append(el('p','muted',r.publisher+' · '+r.definition+' · '+r.kind+' · 발표 '+r.publishedOn+' '+r.publishedTime));
   for(const p of r.points)panel.append(el('p','muted',(p.asOf??'정확한 기준일 미확인')+' · '+num(p.value)+' '+r.unit+' · '+p.basis));
   panel.append(el('p','muted',r.limitation));
   const a=el('a','muted','공개 보도 출처');a.href=r.source;a.target='_blank';a.rel='noopener noreferrer';panel.append(a);card.append(panel);
  }
 }
 if(item.id==='nasdaq100_growth_margin')card.append(renderNdxMemberLocalHistory(localNdxMemberReader,period,expanded.has('ndx-member-local')),renderNdxPublicEvidence(expanded.has('ndx-public-evidence')));
 if(item.id==='sp500_growth_margin')card.append(renderFactSetAnnualLocalReport(localFactSetAnnualReader,expanded.has('factset-annual-local')),renderFactSetQuarterlyLocalReport(localFactSetQuarterlyReader,localFactSetAnnualReader,period,expanded.has('factset-quarterly-local')),renderFactSetGrowthPriorReport(localFactSetGrowthPriorReader,localFactSetQuarterlyReader,localFactSetAnnualReader,expanded.has('factset-growth-prior-local')));
 if(item.id==='sp500_forward_pe')card.append(renderFedPeLocalHistory(localFedPeReader,period,expanded.has('fed-pe-local')));
 if(item.id==='btc_etf')card.append(renderBtcEtfHistory(localBtcEtfReader,period,expanded.has('btc-etf-local')));
 if(item.id==='nasdaq')card.append(renderNasdaqLocalHistory(localNasdaqReader,period,expanded.has('nasdaq-local')));
 if(item.id==='vix')card.append(renderVixLocalFiles(localVixReader,period,expanded.has('vix-local')));
 // Keyboard/touch accessible quick view; visible sparkline for connected data only.
 if(view.points.length>=2&&!isStructured(item)){
  const spark=chart(item,view,{interactive:false});spark.className='phase15-chart phase15-spark';card.insertBefore(spark,details);
 }
 if(item.pendingSession)details.append(el('p','muted',item.pendingSession.date+' '+num(item.pendingSession.value)+' '+item.unit+' · 파일 생성일과 같거나 이후인 선물 관측 · 마감 미확인, 종가 비교 제외'));
 if(item.id==='sp500_growth_margin'){
  const forecasts=[preview2027,...releases.filter(r=>r.format==='P15_ANNUAL_PREVIEW_1')].sort((a,b)=>b.published.localeCompare(a.published));
  const panel=el('details','phase15-detail');
  panel.append(el('summary','','FactSet 연간 전망 · '+forecasts[0].published));
  for(const r of forecasts){
   const a=el('a','',r.published+' 발표 원문');a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
   const line=el('p','muted',previewText(r)+' · ');line.append(a);panel.append(line);
  }
  panel.append(el('p','muted','같은 발표판의 세 지표입니다. 세부 컨센서스 산정 시각은 미확인입니다.'));
  card.append(panel);
 }
 if(item.id==='nasdaq100_futures'){
  const a=el('a','muted','12/24 NQ=F · Yahoo 후속 종가는 CME 3월물 정산가와 일치. 거래량은 CME 추정치와 다르며 원판은 최종 체결가와 일치합니다. 롤 기준은 미확인입니다.');
  a.href='https://finance.yahoo.com/quote/NQ%3DF/history/';a.target='_blank';a.rel='noopener noreferrer';details.append(a);
 }
 if(item.id==='cnn_fear_greed'){
  const a=el('a','muted','2026-12-28 장 마감 · 차트로그 52.3 보도와 FearGreedFlow 후속 기록 52.2 차이 · CNN 최종판 확인 전');
  a.href='https://chartlog.net/stats/market-index/fear-greed-index/';a.target='_blank';a.rel='noopener noreferrer';details.append(a);
 }
 if(item.id==='cdx_hy'){
  const note=el('p','muted','2026-12-23 기준 '+hyAnnex.name+' · RED '+hyAnnex.red+' · 거래 집계에는 판본과 종가 시각이 없어 동일 종가 미확인 · ');
  const a=el('a','','S&P 판본 공지');a.href=hyAnnex.url;a.target='_blank';a.rel='noopener noreferrer';note.append(a);details.append(note);
  const red=el('a','muted','S&P RED 코드표 · 47 V1 '+hyOriginal.red+' (잔존 비율 100%) → 47 V2 '+hyAnnex.red+' (99%) · 지수 가격 조정에 사용하지 않음');
  red.href=hyRedUrl;red.target='_blank';red.rel='noopener noreferrer';
  const redLine=el('p');redLine.append(red);details.append(redLine);
  const snap=el('a','muted','S&P 수익지수의 기준 가격 · 뉴욕 17시와 런던 17시 구분 · 트래커 기준 시각 미확인');
  snap.href='https://www.spglobal.com/spdji/en/documents/methodologies/methodology-itraxx-cdx-tr-er-return-indices.pdf';snap.target='_blank';snap.rel='noopener noreferrer';
  const ref=el('p');ref.append(snap);details.append(ref);
  const clock=el('a','muted','S&P Credit VIX 부록 A · CDX HY 지수 17시, 옵션 17시 30분(뉴욕). 12월 표준시 기준 뉴욕 17시는 다음 날 한국 07시, 런던 17시는 02시. 해당일 실제 종가 시각은 별도 확인');
  clock.href='https://www.spglobal.com/spdji/en/documents/methodologies/methodology-credit-vix-indices.pdf';clock.target='_blank';clock.rel='noopener noreferrer';
  const timeNote=el('p');timeNote.append(clock);details.append(timeNote);
  const lch=el('a','muted',hySettlement.valuation+' · '+hySettlement.instrument+' · '+hySettlement.kind+' '+hySettlement.rawPrice+' (LCH 원표 단위) · 지수 종가 별도');
  lch.href=hySettlement.url;lch.target='_blank';lch.rel='noopener noreferrer';details.append(lch);
 }
 const additions=releases.filter(r=>r.id===item.id&&r.format!=='P15_ANNUAL_PREVIEW_1');
 if(additions.length){
  const extra=el('details','');extra.append(el('summary','','계정 추가 발표 이력 '+additions.length+'건 · 발표일 또는 관측일순'));
  for(const group of observationGroups(additions)){
   const first=group[0],def={label:first.series,references:[],kind:'level',unit:first.unit,cadence:item.cadence};
   const points=group.map(r=>({date:r.asOf,value:r.value,source:r.series,sourceUrl:r.url}));
   const span=periodView(def,points,period);
   if(span.points.length>1)extra.append(el('p','muted',first.series+' · 후속 관측분'),renderScalarChart(def,span,{interactive:true}));
  }
  for(const r of additions){
   const line=el('p','muted',r.series+' · '+r.value+' '+r.unit+' · '+r.kind+' · 기준 '+r.asOf+' · 발표 '+(r.published||'미확인')+(r.retrievedAt?' · 입수 '+r.retrievedAt:'')+(r.state==='revision'?' · 기존 판본 차이, 정정 확인 전':r.state==='single'?' · Cboe 단독, FRED 대조 전':r.state==='matched'?' · FRED 일치':'')+' ');
   const link=el('a','','출처');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';line.append(link);extra.append(line);
  }
  card.append(extra);
 }
 return card;
}
const CORE=['sp500','nasdaq100','us10y','vix','hy_spread','m2'];
function renderCore(items){
 const root=$('phase15Core');root.replaceChildren();
 for(const id of CORE){const item=items.get(id),view=periodView(item,item.rows,period),limited=limitedSourceLabel(item);
  const a=el('a','phase15-core-card');a.href='#indicator-'+item.id;
  a.append(el('strong','',item.label),el('span','latest',view.latest?scalarNumber(item,view.latest.value)+' '+item.unit:'—'),el('span','muted',(item.archiveCoverage?.complete===false?'복원 기준 · ':'')+fmtChange(view.change,item)+' · '+item.status+(item.private?' · 본인 자료':'')+(limited?' · '+limited+' · 기준일 '+(item.lastAsOf||'미확인'):'')));root.append(a);}
}
function renderIndicators(items){
 const root=$('indicatorGrid');
 const open=new Map([...( $('tracker-dashboard')||root ).querySelectorAll('[data-indicator-id]')].map(card=>[card.dataset.indicatorId,new Set([...card.querySelectorAll('details[open][data-detail-key]')].map(d=>d.dataset.detailKey))]));
 root.replaceChildren();
 for(const [group,label] of GROUPS){
  const section=el('section','phase15-group');section.id='group-'+group;
  section.append(el('h3','',label));
  const grid=el('div','indicator-grid');
  for(const item of items.values())if(item.group===group)grid.append(indicatorCard(item,open.get(item.id)));
  section.append(grid);root.append(section);
 }
 const history=collectLocalHistory(),edition=localFedPeReader.reference();
 if(!history.some(h=>h.key==='nq-b160'))history.push(...publicNqDisplay.nativeHistory());
 if(edition)history.push({key:'fsr-pe',proof:'exact-receipt',edition});
 const gpu=localGpuPoetMonthlyReader.view();
 if(gpu.status==='ready')history.push({key:'gpu-month',proof:'exact-receipt',months:gpu.rows});
 const members=localMemberPacket(localNdxMemberReader);
 if(members)history.push(members);
 history.push(localReportPoints({localCtaPriorReader,localCtaAdditionalReader,localSoxPublicPeReader}));
 mountOverview(root,items,period,history,releases,{phaseOne:state,ddr:localServerDdr5Reader.view(),ssd:localSsdPostquarterReader.view(),facts:privateReportFacts});
}
function sectorTile(ticker,name,rows,weight){
 const def={kind:'price',cadence:'일간'},view=periodView(def,rows.map(r=>({date:r.date,value:r.close})),period);
 const change=view.change?.value??null;
 const div=el('div','tile');div.style.background=heatColor(change);div.style.flexGrow=String(weight);
 const title=el('strong');title.append(createTickerChartButton(ticker));
 div.append(title,el('small','',name),el('span','change',fmtChange(view.change)),el('small','',view.latest?.date||'자료 없음'));return div;
}
function renderSectors(items){
 renderSectorComparison($('sectorComparison'),items,state.trends,period);
 const root=$('sectorGrid');root.replaceChildren();
 for(const sector of MARKET_SECTORS){
  const box=el('section','sector');box.append(el('h3','',sector.name+' · '+sector.ticker));
  const region=el('div','tile-area');
  for(const [ticker,name,weight] of [[sector.ticker,sector.name+' ETF',5],...sector.stocks]){
   const data=state.trends?.stale.has(ticker)?[]:state.trends?.series.get(ticker)||[];
   region.append(sectorTile(ticker,name,data,weight));
  }
  box.append(region);root.append(box);
 }
}
let updateRows=[],dailyHistory=[],selectedDailyRun='',dailyHistoryInvalid=false,lastStatusContext=null;
function refreshWatchStatus(){
 if(!lastStatusContext)return;
 const {items,briefing,sectionViews}=lastStatusContext;
 sectionViews.set('watchlist',watchReader.view(watchPriceOptions()));renderStatus(items,briefing,sectionViews);
}
const selectedDailyView=()=>selectedDailyRun?dailyHistory.find(r=>r.completedAt===selectedDailyRun)||null:dailyHistory[0]||null;
function dailyRunLabel(r){
 const kst=new Date(Date.parse(r.completedAt)+9*3600000).toISOString().slice(0,16).replace('T',' ');
 return kst+' KST · 점검 '+r.checked+'/'+r.total;
}
function renderDailyRunOptions(){
 const select=$('phase15DailyRun');select.replaceChildren();
 const latest=el('option','','최신 일일 점검');latest.value='';select.append(latest);
 for(const r of dailyHistory){const option=el('option','',dailyRunLabel(r));option.value=r.completedAt;select.append(option);}
 if(selectedDailyRun&&!dailyHistory.some(r=>r.completedAt===selectedDailyRun))selectedDailyRun='';
 select.value=selectedDailyRun;
}
function showDailyStatus(d){
 const status=$('phase15DailyStatus');
 if(!d){status.textContent=(dailyHistoryInvalid?'일일 점검 판본 검증 실패 · 점검 이력 표시 보류':'일일 점검 실행 근거 미확인')+' · 아래 읽기 상태는 현재 기준';return;}
 status.textContent=(d.stale?'이전 날짜 · ':selectedDailyRun?'선택 보존판 · ':'최신 점검 · ')+dailyRunLabel(d)+' · 저장 확인 '+d.counts['new-observation']+' · 실패 '+d.counts.failed+' · 권리/정의 보류 '+(d.counts['rights-hold']+d.counts['definition-hold'])+' · 적합 보도 없음 '+d.counts['no-report']+' · 미점검 '+d.counts['not-checked']+' · 온라인 제외 '+d.offline+dailyReviewMissingLabel(d)+' · 읽기/관측값은 현재 기준';
}
const dailyModeLabels={reuse:'기존 경로',recurring:'정기 경로','web-review':'웹 보도 확인',offline:'온라인 제외'};
function drawUpdateList(){
 const list=$('phase15Updates');list.replaceChildren();
 const daily=selectedDailyView();showDailyStatus(daily);
 const diag=intakeAuditReader.view(),draft=diag.data?.reviewDraft,filterControl=$('phase15UpdateFilter');
 $('phase15IntakeAuditStatus').textContent=diag.status==='ready'?(draft?'미기록 점검 초안 '+draft.checkedOn+' · 입력 의견 '+draft.suppliedDecisions+'/47 · 후속 검토 '+draft.pendingReview.size+'개'+(diag.data.sourceQueue?' · 출처 작업 '+diag.data.sourceQueue.uniqueSourceTasks+'개':''):diag.data.precheck?(diag.data.precheck.cumulative?'누적 기록 연계 일일 사전 준비표 ':'일일 사전 준비표 ')+diag.data.precheck.checkedOn+' · '+(diag.data.precheck.actualRunToday?'기존 당일 기록 있음':'준비 시점 당일 실행 기록 없음'):diag.data.researchHistory?'누적 공개자료 '+diag.data.researchHistory.days.length+'일 · '+diag.data.researchHistory.uniqueReferences+'개 근거':diag.data.researchOnly?'별도 공개자료 점검 기록 '+diag.data.completedAt:'미대조 진단 '+diag.data.completedAt)+' · 계정 저장/실제 정기수집 성공과 별도':diag.status==='loading'?'진단 읽는 중':diag.status==='error'?'진단 파일 오류 · 이전 내용 해제':'진단 파일 미선택 · 실제 수집 확인과 별도';
 if(diag.status==='ready'&&diag.data.intakeRunComparison){
  const c=diag.data.intakeRunComparison;
  $('phase15IntakeAuditStatus').textContent='누적 수집 진단 '+diag.data.intakeRunHistory.runs.length+'회 · 최근 '+c.checkedOn+' · 당일 '+c.sameDayRunCount+'회'+(c.previousCheckedOn?' · 직전 날짜 '+c.previousCheckedOn:' · 직전 날짜 진단 없음')+' · 실제 저장/정식 판정과 별도';
 }
 if(diag.status==='ready'&&!draft&&diag.data.sourceQueue)$('phase15IntakeAuditStatus').textContent+=' · 출처 작업 '+diag.data.sourceQueue.uniqueSourceTasks+'개';
 const compare=diag.data?.dayComparison;
 if(diag.status==='ready'&&compare)$('phase15IntakeAuditStatus').textContent+=' · '+compare.day+' 기록 대조: '+(compare.recorded?'기존 기록 '+compare.totals.archiveToday+'건 / 공개 원문 점검 '+compare.totals.publicToday+'건':'해당일 참고 기록 없음')+(compare.priorDay?' · 직전 기록 '+compare.priorDay+' 대비 동일 근거 '+compare.totals.repeatedFromPrevious+'건':' · 직전 기록 없음')+' · 수치 비교 아님';
 $('phase15IntakeAuditExport').disabled=!intakeAuditReader.exportHistory();
 const draftOption=$('phase15DraftFollowupOption');if(draftOption)draftOption.disabled=!draft;
 if(!draft&&filterControl.value==='draft-followups')filterControl.value='all';
 let selectedRows=updateRows.map(r=>r.category==='indicator'&&r.id!=='gold'?{...r,dailyReview:daily?.items.get(r.id)||null}:r);
 let filter=filterControl.value||'all';
 if(filter==='draft-followups'){selectedRows=selectedRows.filter(r=>draft?.pendingReview.has(r.id));filter='all';}
 const {total,matched}=filterUpdateLedger(selectedRows,{filter,query:$('phase15UpdateSearch').value||''});
 $('phase15UpdateCount').textContent='표시 '+matched.length+' / 전체 '+total+'개';
 if(!matched.length){list.append(el('li','muted','조건에 맞는 항목이 없습니다.'));return;}
 for(const row of matched){
  const li=el('li','');li.dataset.itemId=row.id;li.dataset.category=row.category;
  const title=el(row.id==='update_status'?'strong':'a','',row.label);
  if(row.id!=='update_status')title.href='#'+(row.category==='indicator'?'indicator-':'')+row.id;
  li.append(title,el('div','',row.readStatus+' · '+(row.asOf?'기준일 '+row.asOf:'기준일 미확인')+' · '+row.detail),
   el('div','muted',collectionSummary(row,{list:true})+' · 판본 '+(row.version||'미확인')));
  if(row.category==='indicator'&&row.id!=='gold'){
   const d=row.dailyReview;
   const meta=el('div','muted',d?'일일 점검 '+d.checkedOn+' · '+dailyModeLabels[d.mode]+' · '+d.label+(d.observedOn?' · 관측 '+d.observedOn:''):dailyHistoryInvalid?'일일 점검 판본 검증 실패':'일일 점검 실행 근거 미확인');
   if(d?.sourceUrl){const link=el('a','','점검 출처');link.href=d.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';meta.append(el('span','',' · '),link);}
   li.append(meta);
  }
  const route=intakeRouteLabel(row.id);if(route)li.append(el('div','muted',route));
  const gap=trackerSourceGapLabel(row.id);if(gap)li.append(el('div','muted',gap));
  const diagSummary=intakeAuditSummary(intakeAuditReader,row.id);if(diagSummary)li.append(el('div','muted',diagSummary));
  const draftSummary=dailyDraftSummary(intakeAuditReader,row.id);if(draftSummary)li.append(el('div','muted',draftSummary));
  const routeSummary=dailyRouteSummary(intakeAuditReader,row.id);if(routeSummary)li.append(el('div','muted',routeSummary));
  li.append(el('div','muted','원천 발표 기준일 '+(row.sourcePublishedOn||'미확인')));
  if(row.savedAt)li.append(el('div','muted','본인 원장 저장시각 '+row.savedAt+' · 가격 수집시각 아님'));
  if(row.category==='section')li.append(el('div','muted',row.collectionCheckedOn?'원천 점검 '+row.collectionCheckedOn:'별도 일일 점검 근거 미확인'));
  if(row.sourceReportGeneratedOn)li.append(el('div','muted','기존 파일 생성 기준일 '+row.sourceReportGeneratedOn+' · 실제 수집/게시시각 미확인'));
  if(row.lastEventAt)li.append(el('div','muted','마지막 이벤트 '+row.lastEventAt+(row.reasonCode?' · '+row.reasonCode:'')));
  const supplement=dailyReportSupplementSummary(row.id,privateReportFacts);if(supplement)li.append(el('div','muted',supplement));
  const publicSummary=publicReviewSummary(row.id,{reviewReader:stagedReviewReader,fngReader:fngPublicReader});if(publicSummary)li.append(el('div','muted',publicSummary));
  if(row.id==='hy_spread'&&localHyBoundaryReader.summary())li.append(el('div','muted',localHyBoundaryReader.summary()));
  const djiaSummary=row.id==='dow'&&localDjiaReader.summary();if(djiaSummary)li.append(el('div','muted',djiaSummary));
  if(['dow','nasdaq'].includes(row.id)&&localApCloseReader.summary())li.append(el('div','muted',localApCloseReader.summary()));
  const giwSummary=localGiwReaders.get(row.id)?.summary();if(giwSummary)li.append(el('div','muted',giwSummary));
  const fredSummary=localFredReaders.get(row.id)?.summary();if(fredSummary)li.append(el('div','muted',fredSummary));
  const nqSentimentSummary=localNqSentimentReaders.get(row.id)?.summary();if(nqSentimentSummary)li.append(el('div','muted',nqSentimentSummary));
  if(row.id==='gpu_price'&&localGpuPoetMonthlyReader.summary())li.append(el('div','muted',localGpuPoetMonthlyReader.summary()));
  if(row.id==='gpu_price'&&localGpuPublicReader.summary())li.append(el('div','muted',localGpuPublicReader.summary()));
  if(row.id==='gpu_price'&&localGpuOfferReader.summary())li.append(el('div','muted',localGpuOfferReader.summary()));
  if(row.id==='sox_forward_pe'&&localSoxPublicPeReader.summary())li.append(el('div','muted',localSoxPublicPeReader.summary()));
  if(row.id==='nasdaq100_futures'&&localNqYahooReader.summary())li.append(el('div','muted',localNqYahooReader.summary()));
  if(row.id==='nasdaq100_futures'&&localNqAnnualReader.summary())li.append(el('div','muted',localNqAnnualReader.summary()));
  if(localMusePublicReader.summary(row.id))li.append(el('div','muted',localMusePublicReader.summary(row.id)));
  if(row.id==='algo_buying'&&localCtaAdditionalReader.summary())li.append(el('div','muted',localCtaAdditionalReader.summary()));
  if(row.id==='algo_buying'&&localCtaPriorReader.summary())li.append(el('div','muted',localCtaPriorReader.summary()));
  if(row.id==='algo_buying'&&localCtaMonthlyPriorReader.summary())li.append(el('div','muted',localCtaMonthlyPriorReader.summary()));
  if(row.id==='hbm_price'&&localHbmRangeReader.summary())li.append(el('div','muted',localHbmRangeReader.summary()));
  if(row.id==='hbm_price'&&localHbmSkuReader.summary())li.append(el('div','muted',localHbmSkuReader.summary()));
  if(row.id==='hbm_price'&&localHbmVendorReader.summary())li.append(el('div','muted',localHbmVendorReader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localCitiMemoryReader.summary())li.append(el('div','muted',localCitiMemoryReader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localMemoryPriorReader.summary())li.append(el('div','muted',localMemoryPriorReader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localMemorySameProductReader.summary())li.append(el('div','muted',localMemorySameProductReader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localServerDdr5Reader.summary())li.append(el('div','muted',localServerDdr5Reader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localSsdPostquarterReader.summary())li.append(el('div','muted',localSsdPostquarterReader.summary()));
  if(row.id==='nasdaq100_growth_margin'&&localNdxMemberReader.summary())li.append(el('div','muted',localNdxMemberReader.summary()));
  if(row.id==='sp500_growth_margin'&&localFactSetAnnualReader.summary())li.append(el('div','muted',localFactSetAnnualReader.summary()));
  if(row.id==='sp500_growth_margin'&&localFactSetQuarterlyReader.summary())li.append(el('div','muted',localFactSetQuarterlyReader.summary()));
  if(row.id==='sp500_growth_margin'&&localFactSetGrowthPriorReader.summary())li.append(el('div','muted',localFactSetGrowthPriorReader.summary()));
  if(row.id==='sp500_forward_pe'&&localFedPeReader.summary())li.append(el('div','muted',localFedPeReader.summary()));
  if(row.id==='btc_etf'&&localBtcEtfReader.summary())li.append(el('div','muted',localBtcEtfReader.summary()));
  if(row.id==='nasdaq'&&localNasdaqReader.summary())li.append(el('div','muted',localNasdaqReader.summary()));
  if(row.id==='vix'&&localVixReader.summary())li.append(el('div','muted',localVixReader.summary()));
  if(row.hold)li.append(el('div','warning',row.hold.state+' · '+row.hold.reason));
  list.append(li);
 }
}
function renderStatus(items,briefing,sectionViews){
 lastStatusContext={items,briefing,sectionViews};
 updateRows=projectUpdateLedger(items,{briefing,sectionViews});const counts={};
 for(const row of updateRows)counts[row.readStatus]=(counts[row.readStatus]||0)+1;
 try{dailyHistory=dailyReviewHistory();dailyHistoryInvalid=false;}catch{dailyHistory=[];dailyHistoryInvalid=true;}renderDailyRunOptions();const daily=dailyHistory[0];
 $('marketStatus').textContent='지표 47개 + 보조 금 1개 + 화면 항목 12개 · '+Object.entries(counts).map(([k,v])=>k+' '+v+'개').join(' · ')+' · 읽기 상태와 수집 기록 별도 · '+(daily?.checkedOn?'일일 점검 '+daily.checkedOn+' '+daily.checked+'/'+daily.total+'개 (온라인 제외 '+daily.offline+'개'+(daily.stale?' · 이전 일자':'')+')':dailyHistoryInvalid?'일일 점검 판본 검증 실패':'일일 점검 실행 근거 미확인');
 for(const row of updateRows){
  const p=$('phase15-update-'+row.id);
  if(!p)continue;
  const summary=itemUpdateSummary(row,{dailyStale:daily?.stale===true,dailyInvalid:dailyHistoryInvalid});
  p.replaceChildren(el('strong','','갱신 확인'),el('span','', ' · '+summary.check),el('span','', ' · '+summary.read),el('span','', ' · '+summary.collection));
  const supplement=dailyReportSupplementSummary(row.id,privateReportFacts);if(supplement)p.append(el('span','',' · '+supplement));
  const publicSummary=publicReviewSummary(row.id,{reviewReader:stagedReviewReader,fngReader:fngPublicReader});if(publicSummary)p.append(el('span','',' · '+publicSummary));
  if(row.id==='hy_spread'&&localHyBoundaryReader.summary())p.append(el('span','',' · '+localHyBoundaryReader.summary()));
  const djiaSummary=row.id==='dow'&&localDjiaReader.summary();if(djiaSummary)p.append(el('span','',' · '+djiaSummary));
  if(['dow','nasdaq'].includes(row.id)&&localApCloseReader.summary())p.append(el('span','',' · '+localApCloseReader.summary()));
  const giwSummary=localGiwReaders.get(row.id)?.summary();if(giwSummary)p.append(el('span','',' · '+giwSummary));
  const fredSummary=localFredReaders.get(row.id)?.summary();if(fredSummary)p.append(el('span','',' · '+fredSummary));
  const nqSentimentSummary=localNqSentimentReaders.get(row.id)?.summary();if(nqSentimentSummary)p.append(el('span','',' · '+nqSentimentSummary));
  if(row.id==='gpu_price'&&localGpuPoetMonthlyReader.summary())p.append(el('span','',' · '+localGpuPoetMonthlyReader.summary()));
  if(row.id==='gpu_price'&&localGpuPublicReader.summary())p.append(el('span','',' · '+localGpuPublicReader.summary()));
  if(row.id==='gpu_price'&&localGpuOfferReader.summary())p.append(el('span','',' · '+localGpuOfferReader.summary()));
  if(row.id==='sox_forward_pe'&&localSoxPublicPeReader.summary())p.append(el('span','',' · '+localSoxPublicPeReader.summary()));
  if(row.id==='nasdaq100_futures'&&localNqYahooReader.summary())p.append(el('span','',' · '+localNqYahooReader.summary()));
  if(row.id==='nasdaq100_futures'&&localNqAnnualReader.summary())p.append(el('span','',' · '+localNqAnnualReader.summary()));
  if(localMusePublicReader.summary(row.id))p.append(el('span','',' · '+localMusePublicReader.summary(row.id)));
  if(row.id==='algo_buying'&&localCtaAdditionalReader.summary())p.append(el('span','',' · '+localCtaAdditionalReader.summary()));
  if(row.id==='algo_buying'&&localCtaPriorReader.summary())p.append(el('span','',' · '+localCtaPriorReader.summary()));
  if(row.id==='algo_buying'&&localCtaMonthlyPriorReader.summary())p.append(el('span','',' · '+localCtaMonthlyPriorReader.summary()));
  if(row.id==='hbm_price'&&localHbmRangeReader.summary())p.append(el('span','',' · '+localHbmRangeReader.summary()));
  if(row.id==='hbm_price'&&localHbmSkuReader.summary())p.append(el('span','',' · '+localHbmSkuReader.summary()));
  if(row.id==='hbm_price'&&localHbmVendorReader.summary())p.append(el('span','',' · '+localHbmVendorReader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localCitiMemoryReader.summary())p.append(el('span','',' · '+localCitiMemoryReader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localMemoryPriorReader.summary())p.append(el('span','',' · '+localMemoryPriorReader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localMemorySameProductReader.summary())p.append(el('span','',' · '+localMemorySameProductReader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localServerDdr5Reader.summary())p.append(el('span','',' · '+localServerDdr5Reader.summary()));
  if(['contracts_table','contracts_band'].includes(row.id)&&localSsdPostquarterReader.summary())p.append(el('span','',' · '+localSsdPostquarterReader.summary()));
  if(row.id==='nasdaq100_growth_margin'&&localNdxMemberReader.summary())p.append(el('span','',' · '+localNdxMemberReader.summary()));
  if(row.id==='sp500_growth_margin'&&localFactSetAnnualReader.summary())p.append(el('span','',' · '+localFactSetAnnualReader.summary()));
  if(row.id==='sp500_growth_margin'&&localFactSetQuarterlyReader.summary())p.append(el('span','',' · '+localFactSetQuarterlyReader.summary()));
  if(row.id==='sp500_growth_margin'&&localFactSetGrowthPriorReader.summary())p.append(el('span','',' · '+localFactSetGrowthPriorReader.summary()));
  if(row.id==='sp500_forward_pe'&&localFedPeReader.summary())p.append(el('span','',' · '+localFedPeReader.summary()));
  if(row.id==='btc_etf'&&localBtcEtfReader.summary())p.append(el('span','',' · '+localBtcEtfReader.summary()));
  if(row.id==='nasdaq'&&localNasdaqReader.summary())p.append(el('span','',' · '+localNasdaqReader.summary()));
  if(row.id==='vix'&&localVixReader.summary())p.append(el('span','',' · '+localVixReader.summary()));
 }
 drawUpdateList();
}
function initializeUpdateFilters(){
 const select=$('phase15UpdateFilter');
 for(const f of UPDATE_FILTERS){const option=el('option','',f.label);option.value=f.id;select.append(option);}
 const draftOption=el('option','','초안 후속 검토 대상');draftOption.id='phase15DraftFollowupOption';draftOption.value='draft-followups';draftOption.disabled=true;select.append(draftOption);
 $('phase15IntakeAuditExport').onclick=()=>{
  const result=intakeAuditReader.exportHistory();if(!result)return;
  const url=URL.createObjectURL(new Blob([result.text],{type:'application/json'}));
  try{const a=el('a');a.href=url;a.download=result.filename;document.body.append(a);a.click();a.remove();}
  finally{setTimeout(()=>URL.revokeObjectURL(url),1000);}
 };
 $('phase15IntakeAuditFile').onchange=()=>{const files=Array.from($('phase15IntakeAuditFile').files??[]);if(files.length)return intakeAuditReader.openMany(files);};$('phase15IntakeAuditClear').onclick=()=>{$('phase15IntakeAuditFile').value='';intakeAuditReader.clear();};
 select.value='all';select.onchange=drawUpdateList;$('phase15DailyRun').onchange=()=>{selectedDailyRun=$('phase15DailyRun').value;drawUpdateList();};$('phase15UpdateSearch').oninput=drawUpdateList;
}
function renderPeriods(){
 const root=$('indicatorPeriod');root.replaceChildren();
 for(const p of PERIODS){
  const b=el('button','',p.label);b.type='button';b.setAttribute('aria-pressed',String(p.id===period));
  b.onclick=()=>{
   const panels=window.scrollY>0?[...($('tracker-dashboard')||$('indicatorGrid')).querySelectorAll('.il-panel[id]')]:[];
   const top=root.parentElement?.getBoundingClientRect?.().bottom||0;
   const anchor=panels.find(n=>n.getBoundingClientRect().bottom>top);
   const offset=anchor?.getBoundingClientRect().top;
   period=p.id;render();
   root.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
   if(anchor&&$(anchor.id))window.scrollBy(0,$(anchor.id).getBoundingClientRect().top-offset);
  };
  root.append(b);
 }
}
const editionSelections=new Map();
function selectEdition(id,key){editionSelections.set(id,key);render();$(id==='contracts_table'?'phase15-contract-edition':'phase15-edition-'+id)?.focus();}
function render(){
 const items=new Map([...state.items].map(([id,item])=>[id,prepareIndicatorDisplay(item,period)]));
 items.set('vix',yahooDisplay(items.get('vix'),releases,Date.now(),state));
 $('phase15ReferenceCoverage').textContent=referenceCoverageSummary(privateReferenceCoverage);
 renderPeriods();renderCore(items);renderIndicators(items);renderSectors(items);
 const summary=$('market_summary'),close=el('div'),original=el('div');
 summary.replaceChildren(close,original);
 const briefing=renderCloseBriefing(close,items);
 const sectionViews=renderTextSections({market_summary:original,...Object.fromEntries(['fed_briefing','inventory','glossary'].map(id=>[id,$(id)]))},state.sectionArchive,{selections:editionSelections,onSelect:selectEdition});
 const inventoryRoute=renderTrackerSourceRoute('inventory');if(inventoryRoute)$('inventory').append(inventoryRoute);
 const policyWindow=periodView(items.get('nasdaq100'),items.get('nasdaq100').rows,period);
 renderBoardBriefing($('fed_briefing'),boardBriefReader,privateItems.get('fed_target_range')||publicPolicyItem,{periodStart:policyWindow.baseline,periodEnd:policyWindow.latest?.date});
 const funding=liquidityBrief(privateItems,releases);
 if(funding.length){
  const panel=el('details','');
  panel.append(el('summary','','레포·유동성 · 보관 관측 기준'),el('p','muted','뉴욕연준 낙찰액은 시험 거래를 포함한 대체 지표입니다. 잔액이나 정규 SRF 사용액과 다릅니다. 주간 일평균과 일별 관측은 합산하지 않습니다.'));
  for(const row of funding){
   const line=el('p','',row.date+' · '+row.title+' '+row.text+' · ');
   const a=el('a','',row.source);a.href=row.url;a.target='_blank';a.rel='noopener noreferrer';line.append(a);panel.append(line);
  }
  $('fed_briefing').append(panel);
 }
 const boardView=boardBriefReader.view();if(['ready','partial'].includes(boardView.status))sectionViews.set('fed_briefing',boardView);
 const contracts=renderContractArchive($('contracts_table'),$('contracts_band'),state.contractArchive,{selection:editionSelections.get('contracts_table'),onSelect:key=>selectEdition('contracts_table',key)});
 renderContractReportSupplement($('contracts_table'),$('contracts_band'),privateReportFacts);
 $('contracts_table').append(renderPublicEvidence('contracts_table'));
 $('contracts_table').append(renderSsdPostquarterReport(localSsdPostquarterReader),renderServerDdr5Report(localServerDdr5Reader),renderMemorySameProduct(localMemorySameProductReader,privateReportFacts),renderMemoryPrior(localMemoryPriorReader,localMemorySameProductReader),renderCitiMemory(localCitiMemoryReader));
 $('contracts_band').append(renderServerDdr5Report(localServerDdr5Reader,{band:true}),renderMemorySameProduct(localMemorySameProductReader,privateReportFacts,{band:true}),renderCitiMemory(localCitiMemoryReader,{band:true}));
 sectionViews.set('contracts_table',contracts);sectionViews.set('contracts_band',contracts);
 drawWatchReader();
 sectionViews.set('watchlist',watchReader.view(watchPriceOptions()));
 for(const [id,view] of renderEtfSections(Object.fromEntries(['SPY','QQQ','DIA','SOXX'].map(id=>[id,$('heatmap_'+id.toLowerCase())])),state,period))sectionViews.set(id,view);
 renderStatus(items,briefing,sectionViews);drawCumulativeCompare();renderGroupChanges($('phase15GroupChanges'),items,period);
}
function renderReservedSections(){
 // The update status is a static HTML panel, not one of the eleven generated cards.
 $('phase15UpdateGuidance').textContent=SECTION_GUIDANCE.update_status;
 const slots={
  market_summary:'phase15Briefings',fed_briefing:'phase15Briefings',
  heatmap_spy:'phase15Heatmaps',heatmap_qqq:'phase15Heatmaps',heatmap_dia:'phase15Heatmaps',heatmap_soxx:'phase15Heatmaps',
  contracts_table:'phase15Chips',contracts_band:'phase15Chips',inventory:'phase15Chips',glossary:'phase15Chips',
  watchlist:'phase15Watch'
 };
 for(const section of SECTIONS){const slot=slots[section.id];if(!slot)continue;
  const card=el('article','indicator-card');card.dataset.sectionId=section.id;
  card.append(el('h3','',section.label));
  if(['contracts_table','contracts_band'].includes(section.id)){card.classList.add('phase15-contract-card');const body=el('div');body.id=section.id;card.append(body,el('p','muted','공개 보도 범위와 실제 원표를 구분하여 표시합니다.'));}
  else if(['market_summary','fed_briefing','inventory','glossary','watchlist'].includes(section.id)||section.id.startsWith('heatmap_')){const body=el('div');body.id=section.id;card.append(body);}
  else card.append(el('p','muted',section.id==='watchlist'?'사용자별 저장 경로 확인 대기 · 공용 자료에 포함하지 않음':'자료 및 이용조건·원천 범위 확인 대기 · 미구현'));
  const statusDetail=el('details','tracker-details');statusDetail.append(el('summary','','표시 기준 및 갱신 상태'),el('p','muted',SECTION_GUIDANCE[section.id]));
  const update=el('p','muted');update.id='phase15-update-'+section.id;statusDetail.append(update);card.append(statusDetail);
  $(slot).append(card);
 }
}
async function refresh(){
 const id=++request;watchPhaseOneReady=false;$('marketStatus').textContent='기존 게시 자료 읽는 중…';
 const [loaded,yahoo]=await Promise.all([loadPhase15({origin:location.href}),loadPublishedWatchYahoo({origin:phase15PublishedReadOrigin(location.href)}).catch(()=>null)]);
 loaded.watchYahooPrices=retainLatestWatchYahoo(state.watchYahooPrices,yahoo);
 if(id!==request)return;localHistoryEpoch++;cumulativeReader.clear({notify:false});state=loaded;watchPhaseOneReady=true;publicPolicyItem=policyRead.replace(loaded.items.get('fed_target_range'));for(const [id,item] of privateItems)state.items.set(id,item);render();
}
$('m2PrivateHeading').textContent='본인 연구 보관본 ('+ALL_PRIVATE_IDS.length+'개 항목)';
$('m2PrivateRead').textContent='본인 저장 지표 '+ALL_PRIVATE_IDS.length+'개 열기';
renderReservedSections();initializeUpdateFilters();drawBatch();render();
$('phase15LocalBatchOpen').onclick=()=>{if(!$('phase15LocalBatchFiles').files?.length)return;restore.manual();historyStatus('수동 복구 모드');return localBatch.open($('phase15LocalBatchFiles').files,{allowNewEditions:$('phase15LocalBatchNewEditions').checked===true});};
$('phase15LocalBatchClear').onclick=()=>{restore.clear();stagedReviewReader.clearAll({notify:false});intakeAuditReader.clear({notify:false});$('phase15IntakeAuditFile').value='';$('phase15IntakeAuditExport').disabled=true;$('phase15IntakeAuditStatus').textContent='진단 파일 미선택 · 실제 수집 확인과 별도';clearLocalFiles();};
$('accountHistoryRetry').onclick=()=>{if(document.hidden)return;if(!hasAccountSession(window,AUTH_STORAGE)){historyStatus('로그인 후 계정 자료를 다시 복원할 수 있습니다.');return;}if($('accountHistoryRetry').disabled)return;return restore.retryNow();};
window.addEventListener('online',()=>{if(!document.hidden&&hasAccountSession(window,AUTH_STORAGE))void restore.online();});
window.addEventListener('pageshow',()=>{void policyRead.track(refresh());void restoreHistory();});

let privateArchiveRetry=null,privateArchiveRetryPolicy=null;
function clearPrivateM2(message='본인 보관본 미연결'){
 privateArchiveRetry=null;privateArchiveRetryPolicy=null;privateArchiveLoading=false;$('m2PrivateRead').textContent='본인 저장 지표 '+ALL_PRIVATE_IDS.length+'개 열기';
 ++privateRequest;cumulativeReader.clear({notify:false});privateItems=new Map();privateReportFacts=[];privateReferenceCoverage=null;m2Selection={};const empty=adaptPhase1();for(const id of ALL_PRIVATE_IDS)state.items.set(id,id==='fed_target_range'&&publicPolicyItem?publicPolicyItem:empty.get(id));
 $('m2PrivateStatus').textContent=message;$('m2PrivateRead').disabled=false;render();
}
async function openPrivateArchive(){
 let id=++privateRequest;privateArchiveLoading=true;$('m2PrivateRead').disabled=true;drawCumulativeCompare();
 try{
  const policy=await policyRead.ready(()=>id===privateRequest);
  if(id!==privateRequest||document.hidden)return;
  const resume=privateArchiveRetry&&privateArchiveRetryPolicy===policy?privateArchiveRetry:null;
  if(!resume){clearPrivateM2('본인 보관본 읽는 중…');id=privateRequest;privateArchiveLoading=true;$('m2PrivateRead').disabled=true;drawCumulativeCompare();}
  else {cumulativeReader.clear({notify:false});$('m2PrivateStatus').textContent='미복원 본인 보관 지표 재확인 중…';}
  const client=await existingM2Client();
  if(id!==privateRequest)return;
  const result=await readPrivateArchive(client,{consent:true,includeM2:true,includeOfficial:true,publicPolicy:policy,isCurrent:()=>id===privateRequest,resume});
  if(id!==privateRequest)return;
  privateArchiveRetry=result.failed.length||result.partial.length||result.supplemental.failed?result:null;privateArchiveRetryPolicy=policy;
  $('m2PrivateRead').textContent=privateArchiveRetry?'미복원 본인 지표 다시 열기':'본인 저장 지표 '+ALL_PRIVATE_IDS.length+'개 열기';
  // A failed retry must not leave stale rows displayed for that ID.
  const empty=adaptPhase1();for(const key of ALL_PRIVATE_IDS)if(!result.items.has(key))state.items.set(key,key==='fed_target_range'&&publicPolicyItem?publicPolicyItem:empty.get(key));
  localHistoryEpoch++;cumulativeReader.clear({notify:false});privateItems=result.items;privateReportFacts=result.supplemental.facts;privateReferenceCoverage=referenceCoverage(result.supplemental);for(const [key,item] of privateItems)state.items.set(key,item);$('m2PrivateStatus').textContent='본인 보관 지표 '+privateItems.size+'/'+ALL_PRIVATE_IDS.length+' 연결'+(result.partial.length?' · 일부 복원 '+result.partial.map(k=>state.items.get(k).label).join(', '):'')+(result.failed.length?' · 미연결 '+result.failed.map(k=>state.items.get(k).label).join(', '):'')+' · 개별 보도 '+privateReportFacts.length+'건'+(result.supplemental.failed?' · 추가 보관판 '+result.supplemental.failed+'건 미복원':'')+' · 현재 탭에만 표시';render();
 }catch(error){if(id===privateRequest){if(error instanceof DocumentIdentityError)privateRestoreMode.clear();clearPrivateM2('본인 인증 또는 보관본 확인 실패 · 기존 설정 변경 없음');}}
 finally{if(id===privateRequest){privateArchiveLoading=false;$('m2PrivateRead').disabled=false;drawCumulativeCompare();}}
}
$('m2PrivateRead').onclick=()=>{privateRestoreMode.open();return openPrivateArchive();};
$('m2PrivateClear').onclick=()=>{privateRestoreMode.clear();clearPrivateM2();};
window.addEventListener('storage',event=>{if(event.key===null||[AUTH_STORAGE,CONFIG_STORAGE].includes(event.key)){restore.reset();privateRestoreMode.reset();stagedReviewReader.clearAll({notify:false});intakeAuditReader.clear({notify:false});$('phase15IntakeAuditFile').value='';$('phase15IntakeAuditExport').disabled=true;$('phase15IntakeAuditStatus').textContent='진단 파일 미선택 · 실제 수집 확인과 별도';clearLocalFiles();watchReader.clear('연결 상태 변경 · 본인 관심종목 해제');boardBriefReader.clear('연결 상태 변경 · 본인 브리핑 해제');clearPrivateM2('연결 상태 변경 · 본인 자료 해제');void restoreHistory();}});
window.addEventListener('pagehide',()=>{restore.hide();stagedReviewReader.clearAll({notify:false});intakeAuditReader.clear({notify:false});$('phase15IntakeAuditFile').value='';$('phase15IntakeAuditExport').disabled=true;$('phase15IntakeAuditStatus').textContent='진단 파일 미선택 · 실제 수집 확인과 별도';clearLocalFiles();watchReader.clear();boardBriefReader.clear();clearPrivateM2();});
// Personal data is current-tab only. Backgrounding cancels even a pending explicit read.
document.addEventListener?.('visibilitychange',()=>{
 if(!document.hidden){void restoreHistory();return;}
 if(document.hidden){
  restore.hide();stagedReviewReader.clearAll({notify:false});intakeAuditReader.clear({notify:false});$('phase15IntakeAuditFile').value='';$('phase15IntakeAuditExport').disabled=true;$('phase15IntakeAuditStatus').textContent='진단 파일 미선택 · 실제 수집 확인과 별도';cumulativeReader.clear({notify:false});
  clearLocalFiles();watchReader.clear('탭 이탈 · 본인 관심종목 해제');boardBriefReader.clear('탭 이탈 · 본인 브리핑 해제');
  if(privateItems.size||privateReferenceCoverage||$('m2PrivateRead').disabled)clearPrivateM2('탭 이탈 · 본인 보관 자료 해제');else drawCumulativeCompare();
 }
});


import {withStrategyRisk,withStrategyCosts,strategyExecutionRows,strategyFollowupRows,executionBases,comparisonSymbolRows,comparisonChartRows,originalPricePoint} from '../strategy/strategy-tracker-comparison-view.mjs?v=20261222-cost';
import {partialConversion,reviseStockGoal} from '../strategy/strategy-tracker-partial-conversion.mjs';
import {actualDecision,assertActualStrategyQuoteDates,actualComparisonQuotes} from '../strategy/strategy-tracker-actual-start.mjs?v=20261221-review';
import {allocationLimit,needsFundingFx,validateDocument} from '../strategy/strategy-tracker-document.mjs?v=20261211-daynet1';
import {strategyHistory,strategyHistoryReview} from '../strategy/strategy-tracker-history.mjs?v=20261222-sample';
import {closeStrategy,plannedTargetQuantity} from '../strategy/strategy-tracker-closure.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs?v=20261206-ui2';
import {loadPortfolioHistoryMarket} from './pilot-portfolio-history-ui.mjs?v=20261222-shared';
import {priorObservation} from '../ledger/pilot-portfolio-history.mjs';
import {estimateOverseasStockTax} from '../simulator/overseas-stock-tax.mjs';
import {fetchSharedPersonalQuotes,sharedQuoteUniverse,quoteStatusText} from '../market/pilot-shared-personal-quotes.mjs';
import {effectivePortfolioPrices,QUOTE_REFRESH_MS,compactQuoteLabel,appendCompactQuote} from '../market/pilot-personal-current-quotes.mjs';
import {eligibleTrades,withTradeAllocation,withNewTradeBatch,replayDocument} from '../strategy/strategy-tracker-document.mjs?v=20261211-daynet1';
import {loadTrackerDocument,saveTrackerDocument} from '../strategy/strategy-tracker-storage.mjs';
import {tradeSettlement} from '../ledger/pilot-brokerage-settlement.mjs';
import {evaluateStrategy,validateAllocation} from '../strategy/investment-strategy-tracker.mjs';
import {projectLedger} from '../ledger/pilot-portfolio-projection.mjs';
import {validateLedger} from '../ledger/pilot-ledger-validation.mjs';
import {ledgerManagedSymbols} from '../ledger/pilot-managed-symbols.mjs';
import {loadPublishedYahooReview} from '../market/load-published-yahoo-review.mjs';
import {buildYahooLatestPrices} from '../market/yahoo-latest-prices.mjs';
import {loadPublishedEtfCloses} from '../market/load-published-etf-closes.mjs';
import {fetchUsdKrwRate} from './pilot-portfolio-dashboard.mjs';
const $=id=>document.getElementById(id), TEST_URL='https://gopofxyezhwpfxbecrxd.supabase.co', AUTH='investlab_shared_data_auth_v1',CONFIG='investlab_shared_data_connection_v1';
let ledger=null,accounts=new Map(),quotes=new Map(),fx=null,owner=null,client=null,seq=0,stored=null,ledgerStamp=null,activeId='',busy=false,pending=new Map(),publicCloses=new Map(),personal=new Map(),sharedQuoteStatus='',quoteController=null,lastPublic=0,refreshing=false,historyMarket=null,calculationSeq=0;
const fmt=(n,d=0)=>Number(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const qty=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:8});
function option(value,label){const e=document.createElement('option');e.value=value;e.textContent=label;return e}
function resetTax(){$('taxEnabled').checked=false;$('taxPrior').value='0';$('taxGain').value='';$('taxDeduction').value='2500000';$('taxRate').value='22';$('taxStatus').textContent=''}
function clear(){$('etfSampleNote').textContent='';resetComparison();resetPartial();$('cashCompare').hidden=true;$('cashHistoryPanel').hidden=true;++calculationSeq;historyMarket=null;quoteController?.abort();quoteController=null;sharedQuoteStatus='';personal.clear();publicCloses.clear();lastPublic=0;refreshing=false;pending.clear();stored=null;ledgerStamp=null;activeId='';busy=false;ledger=null;owner=null;client=null;accounts=new Map();quotes=new Map();fx=null;resetTax();for(const id of ['decisionMetrics','cashComparisonMetrics','cashChart','chartComparisonDetail','returnChart','closedMetrics','closedAssets','savedStrategy','trade','rows','metrics','planPreview'])$(id).replaceChildren();for(const id of ['closeStatus','closedStatus','historyStatus','backupStatus','saveStatus','tradeSummary','error','globalError','strategySummary','assetTotal','quoteStatus','fx'])$(id).textContent='';$('restoreTrackerFile').value='';$('fundingFx').value='';$('cost').value='0';$('private').hidden=true;$('activeDashboard').hidden=true;$('results').hidden=true;$('advancedPanel').hidden=true;$('savedStrategy').disabled=false;}
function quoteLabel(q){return compactQuoteLabel(q)}
function renderAssets(s){showSymbolComparison(s);$('rows').replaceChildren();$('assetTotal').textContent='';let total=0,complete=true;for(const a of s.assets){const q=a.kind==='stock'?quotes.get(a.symbol):null;const preStart=!!(s.actualOrigin&&a.kind==='stock'&&(!q?.date||q.date<s.actualOrigin.date));const price=a.kind==='stock'?(preStart?null:q?.price):a.symbol==='USD'?1:fx>0?1/fx:null;const value=Number.isFinite(price)?a.quantity*price:null;if(value===null)complete=false;else total+=value;const tr=document.createElement('tr');for(const v of [a.symbol+(a.kind==='cash'?' 현금':''),qty(a.quantity),q?fmt(q.price,1):'—',value===null?'—':fmt(value),a.kind==='stock'?(preStart?'전략 시작 전 시세 · 평가 제외':quoteLabel(q)):'현금']){const td=document.createElement('td');td.textContent=v;tr.append(td)}$('rows').append(tr)}$('assetTotal').textContent=complete?'운용자산 합계 USD '+fmt(total):'일부 시세 미확인 · 전체 평가액 계산 불가'}
async function load(){const previous=activeId||new URLSearchParams(location.hash.slice(1)).get('strategy'),n=++seq;clear();$('status').textContent='서버 원장 확인 중…';$('reload').disabled=true;try{let cfg;try{cfg=JSON.parse(localStorage.getItem(CONFIG)||'{}')}catch{throw Error('홈에서 다시 로그인하세요.')}if(cfg.url!==TEST_URL||typeof cfg.key!=='string'||!cfg.key.startsWith('sb_publishable_'))throw Error('홈에서 TEST 공개용 키로 로그인하세요.');const c=window.supabase.createClient(TEST_URL,cfg.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:AUTH}});const {data:auth,error:ae}=await c.auth.getUser();if(ae||!auth?.user?.id)throw Error('홈에서 로그인하세요.');const id=auth.user.id;const {data:remote,error}=await c.from('investlab_pilot_ledger_documents').select('payload,updated_at').eq('user_id',id).maybeSingle();if(error||!remote?.payload)throw Error('서버 거래 기록을 읽을 수 없습니다.');validateLedger(remote.payload);const tracker=await loadTrackerDocument(c,id);const [market,etf,rate,history]=await Promise.allSettled([loadPublishedYahooReview({origin:location.href}),loadPublishedEtfCloses({origin:location.href}),fetchUsdKrwRate(),loadPortfolioHistoryMarket(c,id)]);const verify=await c.auth.getUser();if(n!==seq)return;if(verify.error||verify.data?.user?.id!==id)throw Error('로그인 계정이 변경되었습니다.');client=c;owner=id;ledger=remote.payload;stored=tracker;ledgerStamp=remote.updated_at;accounts=new Map(ledger.accounts.map(a=>[a.id,projectLedger(ledger,a.id)]));setPublic(market,etf,rate,history);activeId=stored.payload.strategies.some(x=>x.id===previous)?previous:(stored.payload.strategies.find(x=>x.status==='active')||stored.payload.strategies[0])?.id||'';renderStrategyList();$('private').hidden=false;selectStrategy(activeId);$('status').textContent='서버 거래 기록 확인 완료 · 공통 시세 자동 갱신';void refreshPrices();}catch(e){if(n===seq){clear();$('status').textContent='조회 중단: '+e.message}}finally{if(n===seq)$('reload').disabled=false}}
$('reload').onclick=()=>{if(pending.size&&!confirm('미저장 거래 배정이 사라집니다. 다시 조회할까요?'))return;void load()};
function working(){return {version:1,strategies:stored.payload.strategies.map(s=>pending.get(s.id)||s)}}
function active(){return stored?working().strategies.find(s=>s.id===activeId):null}
function projected(payload=working()){return replayDocument(payload,ledger,tradeSettlement,validateAllocation,accounts)}
function renderStrategyList(){const sel=$('savedStrategy');sel.replaceChildren();if(!stored.payload.strategies.length)sel.append(option('','등록된 전략 없음'));for(const s of stored.payload.strategies)sel.append(option(s.id,(s.status==='closed'?'[종료] ':'[운용 중] ')+s.name));sel.value=activeId}
function setStatus(message){$('saveStatus').textContent=message}
function selectStrategy(id){$('etfSampleNote').textContent='';resetComparison();resetPartial();$('goalEdit').open=false;$('partialPanel').open=false;$('decisionDetails').open=false;++calculationSeq;activeId=id;$('savedStrategy').value=id;$('simulatorLink').href='./virtual-trade-simulator.html'+(id?'#tracked='+encodeURIComponent(id):'');$('results').hidden=true;$('advancedPanel').hidden=true;$('closedPanel').hidden=true;$('historyPanel').hidden=true;$('closePanel').hidden=true;$('tradePanel').hidden=true;$('tradeMismatch').hidden=true;$('tradeMismatch').textContent='';$('error').textContent='';$('globalError').textContent='';$('closeStatus').textContent='';resetTax();$('cost').value='0';const s=active();$('activeDashboard').hidden=!s;$('emptyState').hidden=!!s;$('strategySummary').textContent='';$('planPreview').replaceChildren();$('rows').replaceChildren();if(!s){setStatus('가상거래 시뮬레이터에서 전략을 시작하세요.');return}
 const unit=s.target.kind==='stock'?'주':s.target.symbol,goal=s.target.mode==='growth'?s.baseline.quantity*(1+s.target.value/100):s.target.value;
 $('strategySummary').textContent=(ledger.accounts.find(a=>a.id===s.accountId)?.name||'계좌 정보 미확인')+' · 목표 '+s.target.symbol+' '+qty(s.target.kind==='stock'?Math.ceil(goal):goal)+' '+unit+' · 시작 '+new Date(s.startedAt).toLocaleDateString('ko-KR');
 setStatus((s.status==='closed'?'종료':pending.size?'반영 전 변경 사항 있음':'운용 중')+' · 서버 저장 전략');
 $('goalEdit').hidden=s.status!=='active'||s.target.kind!=='stock';$('goalMode').value=s.target.mode;$('goalValue').value=String(s.target.value);$('goalEditNote').textContent=s.goalProvisional?'초기 20%는 이전 예시를 적용한 임시 목표입니다. 원하는 목표로 변경하세요.':'목표만 변경되며 최초 거래·수량·금액은 고정됩니다.';showExecution(s);renderPlanPreview(s.plan||null,s.actualOrigin);$('assetPanel').hidden=s.status==='closed';$('costPanel').hidden=s.status==='closed';$('deleteDraft').hidden=s.status!=='active'||s.allocations.length>0||!!s.actualOrigin;
 if(s.status==='closed'){renderClosed(s);return}
 $('closePanel').hidden=false;$('tradePanel').hidden=false;$('calculate').disabled=false;renderTrades(s);
 try{renderAssets(projected().find(x=>x.id===id))}catch(e){$('error').textContent='전략 평가 보류: '+e.message;const mismatch=$('tradeMismatch');mismatch.hidden=false;mismatch.textContent=e.message+' · 아래에서 이 전략에 사용한 거래를 선택하고 전략에 반영하세요.';$('tradeDetails').open=true;}if(pending.size)renderHistory(s);else void $('calculate').onclick();
}
const tradeTypes={BUY:'매수',SELL:'매도',DIVIDEND:'배당',DEPOSIT:'입금',WITHDRAW:'출금',FX:'환전',LINK_IN:'이체 입금',LINK_OUT:'이체 출금',TAX:'세금',TAX_REFUND:'세금 환급',FEE_CREDIT:'수수료 환급',FX_ADJUST:'환전 조정'};
function tradeUnit(e){return ['BUY','SELL'].includes(e.type)?'주':e.currency}
function renderTrades(s){renderBatch(s);const sel=$('trade');sel.replaceChildren();const trades=eligibleTrades(s,ledger),byId=new Map(s.allocations.map(a=>[a.entryId,a]));for(const e of trades){const a=byId.get(e.id),unit=tradeUnit(e);sel.append(option(e.id,e.date+' '+(tradeTypes[e.type]||e.type)+' '+(e.symbol||'')+' '+qty(allocationLimit(e))+' '+unit+(a?' · 배정 '+qty(a.quantity)+' '+unit:'')))}for(const a of s.allocations)if(!trades.some(e=>e.id===a.entryId))sel.append(option(a.entryId,'삭제·변경된 거래 · 기존 배정 '+qty(a.quantity)));$('tradeSummary').textContent=s.allocations.length+'건 반영 · 전체 후속 거래 '+trades.length+'건';syncTradeQty()}

function renderBatch(s){
 const root=$('batchRows');root.replaceChildren();$('batchStatus').textContent='';$('batchAll').checked=false;
 const used=new Set(s.allocations.map(a=>a.entryId));
 const available=eligibleTrades(s,ledger).filter(e=>!used.has(e.id));
 $('unallocatedCount').textContent='새 거래 '+available.length+'건';
 $('batchAll').disabled=busy||!available.length;
 const change=()=>refreshTradePreview();
 for(const [i,e] of available.entries()){
  const row=document.createElement('div');row.className='batch-row';
  const check=document.createElement('input');check.type='checkbox';check.id='batchTrade'+i;check.dataset.entryId=e.id;check.disabled=busy;check.onchange=change;
  const label=document.createElement('label');label.htmlFor=check.id;label.textContent=e.date+' · '+tradeTypes[e.type]+' '+(e.symbol||e.currency+' 현금')+' '+qty(allocationLimit(e))+' '+tradeUnit(e);
  const sub=document.createElement('small');sub.textContent=['BUY','SELL'].includes(e.type)?'정산 USD '+fmt(tradeSettlement(e),2):e.type==='FX'?'수령 '+e.toCurrency+' '+qty(e.toAmount):'금액 '+e.currency+' '+qty(e.amount);label.append(sub);
  if(needsFundingFx(e)){const input=document.createElement('input');input.type='number';input.min='0';input.step='any';input.placeholder='거래 당시 KRW/USD 환율';input.setAttribute('aria-label','원화 입출금 당시 환율');input.dataset.funding='1';input.onclick=event=>event.stopPropagation();input.oninput=change;label.append(input);}
  row.append(check,label);root.append(row);
 }
 if(!available.length)root.textContent='새로운 거래가 없습니다.';
 $('batchAll').onchange=()=>{for(const b of root.querySelectorAll('input[type=checkbox]'))b.checked=$('batchAll').checked;change();};
 change();
}
function selectedNewTrades(){return [...$('batchRows').querySelectorAll('input[type=checkbox]:checked')].map(b=>({entryId:b.dataset.entryId,fundingFx:Number(b.parentElement.querySelector('[data-funding]')?.value)}))}
function tradeDocument(next){const doc=working();doc.strategies=doc.strategies.map(x=>x.id===next.id?next:x);return doc}
function newTradeProposal(s,selected){const next=withNewTradeBatch(s,ledger,selected,tradeSettlement),doc=tradeDocument(next);const after=projected(doc).find(x=>x.id===s.id);return {doc,after}}
function refreshTradePreview(){
 const s=active(),boxes=[...$('batchRows').querySelectorAll('input[type=checkbox]')],selected=selectedNewTrades(),count=selected.length;
 $('batchAll').checked=boxes.length>0&&count===boxes.length;
 $('batchAll').indeterminate=count>0&&count<boxes.length;
 $('batchChanges').hidden=true;$('batchChangeRows').replaceChildren();$('tradeActions').hidden=!count;
 $('saveAllocations').disabled=true;$('discardAllocations').disabled=busy||!count;
 $('saveAllocations').textContent=count?'선택 '+count+'건 전략에 반영하기':'전략에 반영하기';
 $('batchStatus').textContent='';
 if(!s||s.status!=='active'||!count||busy)return;
 try{
  const {after}=newTradeProposal(s,selected);
  let before=null;try{before=replayDocument(stored.payload,ledger,tradeSettlement,()=>true,accounts).find(x=>x.id===s.id)}catch{}
  const map=x=>new Map((x?.assets||[]).map(v=>[v.kind+':'+v.symbol,v])),a=map(before),b=map(after);
  for(const key of new Set([...a.keys(),...b.keys()])){
   const x=a.get(key),y=b.get(key),v=y||x;appendCells($('batchChangeRows'),[v.symbol+(v.kind==='cash'?' 현금':' 주식'),before?qty(x?.quantity??0):'—',qty(y?.quantity??0)]);
  }
  $('batchChanges').hidden=false;$('batchStatus').textContent='검증 완료 · 버튼을 누르면 전략에 저장됩니다.';$('saveAllocations').disabled=false;
 }catch(error){$('batchStatus').textContent='반영할 수 없습니다: '+error.message;}
}
$('saveAllocations').onclick=async()=>{
 if(busy)return;const s=active();if(!s||s.status!=='active')return;
 try{const selected=selectedNewTrades();const {doc}=newTradeProposal(s,selected);const ok=await persist(doc,s.id);if(ok)$('batchStatus').textContent=selected.length+'건 전략에 반영 완료';else $('batchStatus').textContent='저장하지 못했습니다. '+$('globalError').textContent;}
 catch(error){$('batchStatus').textContent='반영할 수 없습니다: '+error.message;}
};
$('discardAllocations').onclick=()=>{if(busy)return;for(const b of $('batchRows').querySelectorAll('input[type=checkbox]'))b.checked=false;refreshTradePreview()};
function selectedExclusions(){return [...$('executionRows').querySelectorAll('input[data-exclude-id]:checked')].map(b=>b.dataset.excludeId)}
function syncExclusions(){const n=selectedExclusions().length;$('excludeTrades').disabled=busy||!n;$('excludeTrades').textContent=n?'선택 '+n+'건 전략에서 제외':'선택 거래 제외'}
$('excludeTrades').onclick=async()=>{
 if(busy)return;const s=active();if(!s||s.status!=='active')return;
 const ids=new Set(selectedExclusions());if(!ids.size)return;
 try{
  const doc=tradeDocument({...s,allocations:s.allocations.filter(a=>!ids.has(a.entryId))});projected(doc);
  const ok=await persist(doc,s.id);$('excludeStatus').textContent=ok?ids.size+'건 제외 완료 · 통합원장은 변경되지 않았습니다.':'제외하지 못했습니다. '+$('globalError').textContent;
 }catch(error){$('excludeStatus').textContent='제외할 수 없습니다: '+error.message+' · 관련 거래도 함께 선택해 주세요.';}
};
function syncTradeQty(){const s=active(),a=s?.allocations.find(a=>a.entryId===$('trade').value);$('tradeQty').value=a?.quantity??'';const e=s&&eligibleTrades(s,ledger).find(e=>e.id===$('trade').value);$('tradeQty').max=e?String(allocationLimit(e)):'0';$('fundingFxLabel').hidden=!e||!needsFundingFx(e);$('fundingFx').value=a?.fundingFx??'';$('assignTrade').disabled=busy||!e;$('unassignTrade').disabled=busy||!a;}
$('trade').onchange=syncTradeQty;$('savedStrategy').onchange=()=>selectStrategy($('savedStrategy').value);
async function persist(next,selectId){if(busy||!client||!stored)return false;const n=seq,c=client,id=owner,revision=stored.revision,stamp=ledgerStamp;busy=true;for(const id of ['batchAll','saveAllocations','discardAllocations','excludeTrades'])$(id).disabled=true;for(const node of $('batchRows').querySelectorAll('input'))node.disabled=true;for(const node of $('executionRows').querySelectorAll('input'))node.disabled=true;$('assignTrade').disabled=true;$('unassignTrade').disabled=true;$('savedStrategy').disabled=true;$('reload').disabled=true;$('results').hidden=true;$('advancedPanel').hidden=true;try{projected(next);const saved=await saveTrackerDocument(c,id,revision,stamp,next);if(n!==seq)return false;stored=saved;pending.clear();activeId=selectId||(stored.payload.strategies.find(x=>x.status==='active')||stored.payload.strategies[0])?.id||'';renderStrategyList();selectStrategy(activeId);setStatus((active()?.status==='closed'?'전략 종료 저장 완료 · ':'서버 저장 완료 · ')+'문서 버전 '+saved.revision);return true}catch(e){if(n===seq){$('error').textContent=e.message;$('globalError').textContent=e.message;}return false}finally{if(n===seq){busy=false;$('savedStrategy').disabled=false;$('reload').disabled=false;if(active()?.status==='active'){renderBatch(active());syncTradeQty();showExecution(active())}}}}
async function changeTrade(remove){if(busy)return;const s=active();if(!s||s.status!=='active')return;try{const entryId=$('trade').value;const next=remove?{...s,allocations:s.allocations.filter(a=>a.entryId!==entryId)}:withTradeAllocation(s,ledger,entryId,Number($('tradeQty').value),tradeSettlement,Number($('fundingFx').value));const doc=tradeDocument(next);projected(doc);const ok=await persist(doc,s.id);$('batchStatus').textContent=ok?(remove?'거래 제외 완료':'거래 변경 완료'):'저장하지 못했습니다. '+$('globalError').textContent;}catch(e){$('batchStatus').textContent=e.message}}
$('assignTrade').onclick=()=>changeTrade(false);$('unassignTrade').onclick=()=>changeTrade(true);

for(const id of ['cost','taxEnabled','taxPrior','taxGain','taxDeduction','taxRate'])$(id).addEventListener('change',()=>{if(active()?.status==='active'&&!pending.size)void $('calculate').onclick()});
$('calculate').onclick=async()=>{const n=seq,request=++calculationSeq,selected=activeId,c=client,id=owner;$('error').textContent='';try{if(!c||!id)throw Error('로그인 필요');if(active()?.status!=='active')return;if(pending.size)throw Error('미저장 배정을 먼저 저장하거나 취소하세요.');const verified=await c.auth.getUser();if(n!==seq||request!==calculationSeq||selected!==activeId)return;if(verified.error||verified.data?.user?.id!==id){++seq;clear();$('status').textContent='계정 변경 · 다시 조회하세요.';return}const s=projected().find(x=>x.id===selected);if(!s)throw Error('운용전략 없음');const {kind,symbol}=s.target;applyQuotes();renderAssets(s);assertActualStrategyQuoteDates(s,quotes,{ledger});const deduction=deductionUsd();const r=evaluateStrategy(s,quotes,fx,{deductionUsd:deduction});const unit=kind==='stock'?'주':symbol;const planned=plannedTargetQuantity(s);renderAssets(s);const decision=actualDecision(s,r,quotes,fx),comparison=decision.comparison,root=$('metrics');root.replaceChildren();
const sign=n=>(n>=0?'+':'')+fmt(n,1)+'%';
const signedMoney=n=>(n<0?'−':'+')+'USD '+fmt(Math.abs(n));
if(s.actualOrigin){
metric(root,'전환전략 평가금액','USD '+fmt(r.valueUsd),{sub:'전략 운용자산만 합산'});
metric(root,symbol+' '+qty(s.actualOrigin.quantity)+'주 Hold',comparison?'USD '+fmt(comparison.holdUsd):'비교 불가',{sub:'최초 매도 종목 계속 보유'});
metric(root,'동일 투입금 차이 (전환 − Hold)',comparison?signedMoney(comparison.relativeUsd):'비교 불가',{tone:comparison?(comparison.relativeUsd>=0?'positive':'negative'):'',sub:comparison?'단순 평가금액 차이 '+signedMoney(comparison.rawDifferenceUsd):'시세·자금 기준 확인 필요'});
metric(root,'현재 '+symbol+' 재매수 가능량',qty(r.quantity)+' '+unit,{tone:r.quantity>=r.baseline?'positive':'negative',sub:'최초 '+qty(r.baseline)+' '+unit+' 대비 '+(r.quantity>=r.baseline?'+':'')+qty(r.quantity-r.baseline)+' '+unit});
}else{metric(root,'지금 '+symbol+(kind==='stock'?'로 전환하면':' 확보하면'),qty(r.quantity)+' '+unit,{sub:'최초 '+qty(r.baseline)+' '+unit+' 대비 '+(r.quantity>=r.baseline?'+':'')+qty(r.quantity-r.baseline)+' '+unit,tone:r.quantity>=r.baseline?'positive':'negative'});
metric(root,'지금 전량 현금화하면','USD '+fmt(r.valueUsd),{sub:fx>0?'KRW '+fmt(r.valueUsd*fx):'환율 미확인'});
metric(root,'최초 운용액 대비 순손익률',sign(r.returnPct),{tone:r.returnPct>=0?'positive':'negative',sub:'순입출금 제외 손익 / 최초 운용액 · USD '+fmt(s.baseline.valueUsd)});
metric(root,s.actualOrigin?symbol+' 계속 보유 대비':'목표자산 증가율',s.actualOrigin?(comparison?(comparison.relativePct>=0?'+':'')+fmt(comparison.relativePct,2)+'%':'비교 불가'):sign(r.increasePct),{tone:s.actualOrigin?(comparison?(comparison.relativeUsd>=0?'positive':'negative'):''):(r.increasePct>=0?'positive':'negative'),sub:comparison?signedMoney(comparison.relativeUsd)+' · 동일 투입금 기준':s.actualOrigin?'시세·자금 기준 확인 필요':'시작 기준 대비'});
}
$('goalStart').textContent='시작 '+qty(r.baseline)+' '+unit;$('goalCurrent').textContent='현재 '+qty(r.quantity)+' '+unit;$('goalEnd').textContent='목표 '+qty(r.goal)+' '+unit;
$('progressText').textContent='목표 달성도 '+fmt(r.progressPct,1)+'% · '+(r.remaining>0?qty(r.remaining)+' '+unit+' 부족':'목표 달성');$('progress').value=Math.min(100,Math.max(0,r.progressPct));
renderCashComparison(s,comparison);
const required=[...new Set([...s.assets.filter(a=>a.kind==='stock').map(a=>a.symbol),...(kind==='stock'?[symbol]:[])])],fallback=required.filter(t=>quotes.get(t)?.kind!=='current_quote');
$('resultQuoteStatus').textContent=(fallback.length?'최근 종가 포함: '+fallback.join(', '):'최신 가용 시세 '+required.length+'/'+required.length+'종목')+' · '+new Date().toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul'})+' KST 계산 · 1분 갱신'+(kind==='stock'?' · '+symbol+' USD '+fmt(quotes.get(symbol)?.price,1)+' ('+quoteLabel(quotes.get(symbol))+')':'');
$('resultCostNote').textContent='현금화·상대성과는 향후 매매비용·세금 차감 전. 목표 확보량은 '+(deduction>0?'입력한 예상 비용 USD '+fmt(deduction)+' 차감 후.':'비용 차감 전.')+' 실제 체결 및 환전 가능 금액과 다를 수 있습니다.';
const details=$('decisionMetrics');details.replaceChildren();const rows=[['최초 운용금액','USD '+fmt(s.baseline.valueUsd)],['순외부 입출금','USD '+fmt(r.netFundingUsd)],['예상 차감 후 평가금액','USD '+fmt(r.netValueUsd)],['목표 확보에 부족한 금액','USD '+fmt(decision.goalGapUsd)],...(kind==='stock'?[['실제 보유 '+symbol,qty(decision.actualTarget)+'주'],['목표 도달 가능한 '+symbol+' 가격',decision.maxTargetPrice===null?'목표 수량 보유':'USD '+fmt(decision.maxTargetPrice,1)]]:[]),...(!s.actualOrigin?[['가상계획 최종 보유량',planned===null?'비교 불가':qty(planned)+' '+unit]]:[])];for(const [label,value] of rows)metric(details,label,value);
$('decisionNote').textContent='목표 도달 가격은 나머지 자산의 현재 가격이 고정된 경우의 역산값입니다. 세금·비용은 입력한 가정값만 반영하며 실제 주문을 실행하지 않습니다.';
renderHistory(s,r,comparison,fallback.length>0);renderPartial(s);$('results').hidden=false;$('advancedPanel').hidden=false;}catch(e){if(n===seq&&request===calculationSeq&&selected===activeId){$('results').hidden=true;$('advancedPanel').hidden=true;$('error').textContent=e.message;const a=active();if(a)renderHistory(a)}}};


function renderCashComparison(s,c){
 $('cashCompare').hidden=!s.actualOrigin;if(!s.actualOrigin)return;
 $('holdLabel').textContent='기존 '+s.actualOrigin.symbol+' '+qty(s.actualOrigin.quantity)+'주 Hold + 동일 현금 조정';
 $('cashComparisonMetrics').replaceChildren();
 const tone=n=>n>=0?'positive':'negative',money=n=>(n<0?'−':'+')+'USD '+fmt(Math.abs(n));
 $('holdValue').textContent=c?'USD '+fmt(c.benchmarkUsd):'—';$('convertedValue').textContent=c?'USD '+fmt(c.convertedUsd):'—';
 const max=c?Math.max(c.benchmarkUsd,c.convertedUsd,1):1;
 $('holdBar').style.width=(c?c.benchmarkUsd/max*100:0)+'%';$('convertedBar').style.width=(c?c.convertedUsd/max*100:0)+'%';
 if(!c){$('cashComparisonNote').textContent='시세 또는 비교 기준금액이 유효하지 않아 비교할 수 없습니다.';return}
 metric($('cashComparisonMetrics'),'단순 현금 확보 차이',money(c.rawDifferenceUsd),{tone:tone(c.rawDifferenceUsd)});
 metric($('cashComparisonMetrics'),'최초 추가 투입 현금','USD '+fmt(c.extraCash));
 metric($('cashComparisonMetrics'),'후속 순외부 입출금',money(c.netFundingUsd),{sub:'전략에 배정한 외부 자금만'});
 metric($('cashComparisonMetrics'),'Hold 현금 조정 합계',money(c.totalFundingUsd),{sub:'최초 추가 투입 + 후속 순입출금'});
 metric($('cashComparisonMetrics'),'동일 투입금 기준 종목 유지','USD '+fmt(c.benchmarkUsd),{sub:s.actualOrigin.symbol+' '+qty(s.actualOrigin.quantity)+'주 + 현금 조정 합계'});
 metric($('cashComparisonMetrics'),'동일 투입금 기준 평가 차이',money(c.relativeUsd),{tone:tone(c.relativeUsd),sub:(c.relativePct>=0?'+':'')+fmt(c.relativePct,2)+'%'});
 $('cashComparisonNote').textContent='동일 투입금 비교 = 전환전략 평가액 − (최초 주식 Hold 평가액 + 최초 추가 현금 + 후속 순입출금). Hold 추가 자금은 USD 현금 유지 가정(이자·가상 Hold 배당·재투자 미반영). 현금 조정이 음수이면 비교용 차감액이며 실제 대출을 뜻하지 않습니다. 향후 매도비용·세금 차감 전.';
}
function renderHistory(s,current=null,comparison=null,usesClose=false){const previousPoint=comparisonSnapshot?.id===s?.id?$('strategyPoint').value:'';resetPoint();$('etfSampleNote').textContent='';comparisonSnapshot=null;$('chartComparisonDetail').replaceChildren();$('symbolChart').replaceChildren();
 $('historyPanel').hidden=false;const returns=$('returnChart'),cash=$('cashChart');returns.replaceChildren();cash.replaceChildren();$('cashHistoryPanel').hidden=!s?.actualOrigin;$('legacyHistory').hidden=!!s?.actualOrigin;if(!s)return;
 try{
  if(pending.size&&s.status!=='closed')throw Error('배정 변경을 먼저 저장하세요.');
  if(s.status!=='closed')projected();
  const {rows:history,gaps}=strategyHistoryReview(s,ledger,historyMarket||new Map(),{checkAccount:true});
  const rawGoal=s.target.mode==='growth'?s.baseline.quantity*(1+s.target.value/100):s.target.value,target=s.target.kind==='stock'?Math.ceil(rawGoal):rawGoal;
  const points=history.map(r=>({...r,goal:target,base:s.baseline.quantity}));
  const unit=s.target.kind==='stock'?'주':s.target.symbol,count=history.filter(r=>r.quantity!==null).length;
  if(current&&s.status==='active'){
   const basePrice=s.actualOrigin?s.actualOrigin.saleGross/s.actualOrigin.quantity:null,targetPrice=quotes.get(s.target.symbol)?.price;
   points.push({date:usesClose?'현재(종가 포함)':'현재',quantity:evaluateStrategy(s,quotes,fx).quantity,valueUsd:current.valueUsd,returnPct:current.returnPct,targetReturnPct:basePrice>0&&targetPrice>0?(targetPrice/basePrice-1)*100:null,goal:target,base:s.baseline.quantity,...(comparison?{benchmarkUsd:comparison.benchmarkUsd,holdUsd:comparison.holdUsd,relativeUsd:comparison.relativeUsd}:{})});
  }
  $('historyStatus').textContent=(history.length?'일별 평가 '+count+'/'+history.length+'일':'완결된 일별 자료 아직 없음')+(current?' · 현재 점은 '+(usesClose?'종가를 포함한 ':'최신 가용 ')+'시세 기준':'')+(s.status==='closed'?' · 종료 당시 보존 이력':' · 관측일 기준, 공표 시각 미검증');
  if(s.status==='active'&&historyMarket){
   const tracked=new Set([...s.openingAssets,...(s.assets||[])].filter(a=>a.kind==='stock').map(a=>a.symbol));
   const last=[...tracked].map(t=>(historyMarket.get(t)||[]).at(-1)).filter(r=>r?.source==='OHLC.io public coverage');
   $('etfSampleNote').textContent=last.length?'기존 게시 이력 사용 · 12월 18일 보완 종가는 분할계수 미확인':'';
  }
  if(gaps.size)$('historyStatus').textContent+=' · 평가 보류 사유(같은 날 중복 가능) '+[...gaps].map(([reason,n])=>reason+' '+n+'일').join(' / ');
  if(!s.actualOrigin)drawTrackerChart(returns,points,[{key:'returnPct',label:'운용손익률 %'},{key:'targetReturnPct',label:s.target.symbol+' 수익률 %'}],{title:'운용수익률과 목표자산 수익률'});
  if(s.actualOrigin){
 const bases=executionBases(strategyExecutionRows(s,ledger));
 const chartPoints=comparisonChartRows(history,current,comparison,s.actualOrigin,{currentLabel:usesClose?'현재(종가)':'현재',bases});
 const symbolPoints=[{date:'실제 체결',...Object.fromEntries(bases.map(b=>[b.symbol,0]))},...history.map(r=>r.symbolReturns||{date:r.date})];
 if(current&&s.status==='active'){const eligible=actualComparisonQuotes(s,quotes,{ledger}),prices=new Map(bases.map(b=>[b.symbol,eligible.get(b.symbol)?.price??null]));symbolPoints.push(originalPricePoint(bases,prices,usesClose?'현재(종가)':'현재'))}
 const attributed=withStrategyCosts(chartPoints,s,ledger);
 comparisonSnapshot={id:s.id,points:s.status==='active'?withStrategyRisk(attributed,s.actualOrigin.date):attributed,symbolPoints,bases,symbol:s.actualOrigin.symbol};
 const select=$('strategyPoint');
 for(const row of chartPoints)select.append(new Option(row.date,row.date));
 const prior=chartPoints.findIndex(row=>row.date===previousPoint);
 const recent=chartPoints.findLastIndex(row=>/^\d{4}-/.test(row.date)&&Number.isFinite(row.relativeUsd));
 select.selectedIndex=prior>=0?prior:recent>=0?recent:chartPoints.length-1;
 drawComparison();
 }
 }catch(e){$('historyStatus').textContent=e.message}
}
let comparisonSnapshot=null;
function resetComparison(){comparisonSnapshot=null;resetPoint();for(const id of ['executionRows','symbolRows','chartComparisonDetail','symbolChart','cashChart'])$(id).replaceChildren();for(const id of ['executionPanel','symbolComparison'])$(id).hidden=true;$('legacyAssetTable').hidden=false;$('comparisonBasis').value='fair';$('executionTotals').textContent='';$('executionNote').textContent='';$('symbolNote').textContent=''}
function appendCells(root,values){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=typeof v==='object'?v.text:String(v);if(typeof v==='object'&&v.tone)td.classList.add(v.tone);tr.append(td)}root.append(tr)}
function showExecution(s){
 $('executionPanel').hidden=!s.actualOrigin&&!s.allocations.length;$('excludeActions').hidden=s.status!=='active';$('excludeColumn').hidden=s.status!=='active';$('excludeStatus').textContent='';if($('executionPanel').hidden)return;
 $('executionRows').replaceChildren();
 const date=t=>t.executedAt?new Date(t.executedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):t.date;
 const amount=(n,currency)=>currency+' '+fmt(n,currency==='KRW'?0:2);
 let initialCount=0,initialError='';
 try{
  const trades=strategyExecutionRows(s,ledger);initialCount=trades.length;
  for(const t of trades)appendCells($('executionRows'),[date(t),'최초 · '+tradeTypes[t.type],t.symbol,qty(t.quantity),fmt(t.price,1),amount(t.settlement,'USD'),...(s.status==='active'?['—']:[])]);
 }catch(e){initialError=e.message;}
 const o=s.actualOrigin;
 $('executionTotals').textContent=o?'최초 기준 · 매도 순수령 USD '+fmt(o.saleNet)+' · 매수 정산 USD '+fmt(o.buyCost)+' · 최초 추가 투입 USD '+fmt(o.extraCash)+' · 최초 운용액 USD '+fmt(s.baseline.valueUsd):'최초 운용액 USD '+fmt(s.baseline.valueUsd);
 const saved=stored?.payload.strategies.find(x=>x.id===s.id)?.allocations??[];
 const follow=strategyFollowupRows(s,ledger,saved);
 for(const t of follow.rows){
  const label=(t.pending?'미저장 · ':'후속 · ')+(tradeTypes[t.type]||t.type);
  const settlement=t.type==='FX'?amount(t.settlement,t.currency)+' → '+amount(t.toAmount,t.toCurrency):amount(t.settlement,t.currency);
  appendCells($('executionRows'),[date(t),label,t.stock?t.symbol:t.currency+' 현금',qty(t.quantity)+(t.stock?'':' '+t.currency),t.price===null?'—':fmt(t.price,1),settlement]);if(s.status==='active'){const td=document.createElement('td'),check=document.createElement('input');check.type='checkbox';check.dataset.excludeId=t.id;check.setAttribute('aria-label',date(t)+' '+t.symbol+' '+tradeTypes[t.type]+' 제외 선택');check.disabled=busy;check.onchange=syncExclusions;td.append(check);$('executionRows').lastElementChild.append(td);}
 }
 $('excludeActions').hidden=s.status!=='active'||!follow.rows.length;syncExclusions();
 $('executionNote').textContent='최초 '+initialCount+'건 · 후속 '+follow.rows.length+'건 (미저장 '+follow.rows.filter(t=>t.pending).length+'건)'+(follow.pendingRemoval?' · 미저장 배정 해제 '+follow.pendingRemoval+'건':'')+(follow.issues.length?' · 원장 변경/누락으로 확인 불가 '+follow.issues.length+'건':'')+(initialError?' · 최초 기록 확인 오류: '+initialError:'')+' · 전략 배정분만 표시';
}
function showSymbolComparison(s){
 $('symbolComparison').hidden=!s.actualOrigin;$('legacyAssetTable').hidden=!!s.actualOrigin;$('symbolRows').replaceChildren();if(!s.actualOrigin)return;
 try{const bases=executionBases(strategyExecutionRows(s,ledger));const rows=comparisonSymbolRows(s,bases,actualComparisonQuotes(s,quotes,{ledger})).sort((a,b)=>Number(a.reference)-Number(b.reference));for(const a of rows){
 const sign=a.changePct===null?'—':(a.changePct>=0?'+':'')+fmt(a.changePct,2)+'%';
 appendCells($('symbolRows'),[(a.reference?'Hold · ':'전환 · ')+a.symbol,qty(a.reference?a.initialQuantity:a.quantity),a.initialPrice===null?'—':fmt(a.initialPrice,1),a.price===null?'—':fmt(a.price,1),{text:sign,tone:a.changePct===null?'':a.changePct>=0?'positive':'negative'},a.reference?(a.holdValue===null?'—':fmt(a.holdValue)):(a.value===null?'—':fmt(a.value))]);
 if(a.price!==null)appendCompactQuote($('symbolRows').lastElementChild.cells[3],a.quote);
 if(a.reference&&a.quantity>0)appendCells($('symbolRows'),['전환 · '+a.symbol,qty(a.quantity),'—',a.price===null?'—':fmt(a.price,1),'—',a.value===null?'—':fmt(a.value)]);
 }
 for(const a of s.assets.filter(a=>a.kind==='cash'))appendCells($('symbolRows'),['전환 · '+a.symbol+' 현금',qty(a.quantity),'—','—','—',a.symbol==='USD'?fmt(a.quantity):fx>0?fmt(a.quantity/fx):'—']);
 $('symbolNote').textContent='Hold 수량은 최초 매도 수량, 전환 수량은 전략 내 현재 배정량입니다. 최초 체결가는 계좌 평균단가가 아닙니다. 시세: Yahoo Finance / Finnhub · KST · 3분+는 최근 체결 후 3분 초과.';
 }catch(e){$('symbolNote').textContent=e.message}
}
function appendStrategyRisk(root,row){
 const note=document.createElement('small');
 if(!row.risk){
  if(Object.hasOwn(row,'risk'))note.textContent='시작일부터 연속 평가가 불가능해 누적 수익률과 최대 낙폭을 보류합니다.';
  else if(Object.hasOwn(row,'costUsd'))note.textContent='누적 수익률과 최대 낙폭은 그래프에서 날짜를 선택해 확인하세요.';
  if(note.textContent)root.append(note);
  return;
 }
 const r=row.risk;
 const pct=n=>fmt(n,2)+'%';
 const table=document.createElement('table');
 table.setAttribute('aria-label','선택일까지 동일 투입금 기준 성과와 위험');
 for(const [i,values] of [
  ['선택일까지','전환전략','계속 보유'],
  ['누적 수익률',pct(r.strategyReturn),pct(r.holdReturn)],
  ['최대 낙폭',pct(r.strategyMdd),pct(r.holdMdd)]
 ].entries()){
  const tr=document.createElement('tr');
  values.forEach((value,j)=>{
   const cell=document.createElement(i&&j?'td':'th');
   if(!i||!j)cell.scope=i?'row':'col';
   cell.textContent=value;tr.append(cell);
  });
  table.append(tr);
 }
 const lead=document.createElement('p');
 lead.textContent='계속 보유 대비 '+(r.excess>0?'+':'')+fmt(r.excess,2)+'%p';
 note.textContent='전환 직전부터 원장에 반영된 비용을 포함하고 일말 순입출금을 제외해 계산합니다. 이전 종가가 이월될 수 있으며 장중 낙폭은 포함하지 않습니다.';
 root.append(lead,table,note);
}
function showSelectedDifference(row){
 const root=$('chartComparisonDetail');root.replaceChildren();
 const heading=document.createElement('small');heading.textContent='선택 시점: '+row.date;root.append(heading);
 appendStrategyRisk(root,row);
 const signed=n=>Number.isFinite(n)?(n<0?'−':'+')+'USD '+fmt(Math.abs(n),2):'미확인';
 const lines=[['후속 순외부 입출금',row.netFundingUsd],['단순 평가금액 차이',row.rawDifferenceUsd]];
 if(Object.hasOwn(row,'costUsd')){
  lines.push(['동일 투입금 기준 · 비용 반영 전',row.beforeCostUsd],
   ['누적 매매비용',row.costUsd===null?null:-row.costUsd]);
 }
 lines.push([row.unpricedTrades?'동일 투입금 기준 · 원장 잠정치':'동일 투입금 기준 · 정산 후',row.relativeUsd]);
 for(const [label,n] of lines){
  const line=document.createElement('p'),strong=document.createElement('strong');
  line.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:10px;margin:8px 0';
  strong.style.cssText='font-size:19px;margin:0';strong.textContent=signed(n);
  if(Number.isFinite(n)&&n!==0&&label!=='후속 순외부 입출금')strong.classList.add(n>=0?'positive':'negative');
  line.append(document.createTextNode(label),strong);root.append(line);
 }
 if(Object.hasOwn(row,'costUsd')){
  const note=document.createElement('small');
  note.textContent=row.unpricedTrades?'비용 미확인 '+row.unpricedTrades+'건 · 원장 기준 잠정치입니다. 비용 합계와 반영 전 차액은 보류합니다.':'매매비용은 배정 수량만큼 정산액에 이미 반영됐습니다. 반영 전 차액은 같은 수량에서 비용만 되돌린 값입니다.';
  root.append(note);
 }
}
function resetPoint(){
 $('strategyPoint').replaceChildren();
 $('strategyPrev').disabled=true;$('strategyNext').disabled=true;
}
function movePoint(step){
 const select=$('strategyPoint'),next=select.selectedIndex+step;
 if(!comparisonSnapshot||next<0||next>=select.options.length)return;
 select.selectedIndex=next;drawComparison();
}
$('strategyPoint').onchange=drawComparison;
$('strategyPrev').onclick=()=>movePoint(-1);
$('strategyNext').onclick=()=>movePoint(1);
function drawComparison(){
 const x=comparisonSnapshot;if(!x)return;
 const select=$('strategyPoint');
 const selectedIndex=select.selectedIndex;
 const onSelect=row=>{
  if(comparisonSnapshot!==x)return;
  select.value=row.date;
  $('strategyPrev').disabled=select.selectedIndex<=0;
  $('strategyNext').disabled=select.selectedIndex>=x.points.length-1;
  showSelectedDifference(row);
 };
 const fair=$('comparisonBasis').value==='fair',holdKey=fair?'benchmarkUsd':'holdUsd';
 $('chartComparisonDetail').replaceChildren();
 drawTrackerChart($('cashChart'),x.points.map(p=>({...p,valueUsd:Number.isFinite(p[holdKey])?p.valueUsd:null})),[{key:'valueUsd',label:'전환전략',color:'#61d7a8'},{key:holdKey,label:x.symbol+' Hold'+(fair?' + 동일 현금 조정':''),color:'#80b6ff'}],{title:'평가금액 비교 USD',digits:2,selectedIndex,onSelect});
 drawTrackerChart($('symbolChart'),x.symbolPoints,[...x.bases].sort((a,b)=>Number(a.type==='SELL')-Number(b.type==='SELL')).map((b,i)=>({key:b.symbol,label:b.symbol+(b.type==='SELL'?' Hold':''),color:b.type==='SELL'?'#80b6ff':['#61d7a8','#e9b66e','#c5a2f5','#f38b9e'][i%4]})),{title:'체결가 대비 종목별 등락률',digits:2,selectedIndex});
}
$('comparisonBasis').onchange=drawComparison;

let partialState=null,partialSnapshot=null,partialRowsKey='';
function resetPartial(){$('advancedPanel').hidden=true;partialState=null;partialSnapshot=null;partialRowsKey='';$('partialPanel').hidden=true;$('partialRows').replaceChildren();$('partialMetrics').replaceChildren();$('partialSales').replaceChildren();$('partialStatus').textContent='';$('partialBuyPct').value='100';$('partialCost').value='0';$('partialUseCash').checked=false;$('goalEdit').hidden=true;}
function renderPartial(s){
 const root=$('partialPanel');root.hidden=s.target.kind!=='stock';if(root.hidden)return;
 partialSnapshot=s;
 if(!partialState)partialState={};
 const stocks=s.assets.filter(a=>a.kind==='stock'&&a.symbol!==s.target.symbol);
 const key=JSON.stringify(stocks.map(a=>[a.symbol,a.quantity]));
 if(key!==partialRowsKey){
  partialRowsKey=key;$('partialRows').replaceChildren();
  for(const a of stocks){
   const tr=document.createElement('tr'),td=document.createElement('td'),label=document.createElement('label'),range=document.createElement('input'),out=document.createElement('span');
   range.type='range';range.min='0';range.max='100';range.step='1';range.value=String(partialState[a.symbol]??0);range.setAttribute('aria-label',a.symbol+' 매도 비율');out.textContent=range.value+'%';label.append(range,out);td.append(label);
   const symbol=document.createElement('td');symbol.textContent=a.symbol+' '+qty(a.quantity)+'주';tr.append(symbol,td);
   range.oninput=()=>{partialState[a.symbol]=Number(range.value);out.textContent=range.value+'%';updatePartial()};$('partialRows').append(tr);
  }
 }
 updatePartial();
}
function updatePartial(){
 $('partialMetrics').replaceChildren();$('partialSales').replaceChildren();$('partialStatus').textContent='';
 if(!partialSnapshot||!partialState)return;
 try{
  applyQuotes();assertActualStrategyQuoteDates(partialSnapshot,quotes,{ledger});const r=partialConversion(partialSnapshot,quotes,{sellPct:partialState,buyPct:Number($('partialBuyPct').value),useExistingUsd:$('partialUseCash').checked,costUsd:Number($('partialCost').value)});
  for(const [label,value] of [['예상 매도대금','USD '+fmt(r.gross)],['추가 '+r.target+' 매수',qty(r.bought)+'주'],['전환 후 '+r.target,qty(r.totalTarget)+'주'],['전환 후 USD 현금','USD '+fmt(r.remainingUsd)],['남은 ETF·기타 주식 평가액','USD '+fmt(r.remainingStockValue)],['차감 가정 비용','USD '+fmt(r.costUsd)]])metric($('partialMetrics'),label,value);
  for(const a of r.rows){const p=document.createElement('p');p.textContent=a.symbol+' 매도 '+qty(a.sold)+'주 / 잔여 '+qty(a.remaining)+'주 · 예상 매도액 USD '+fmt(a.proceeds);$('partialSales').append(p)}
  const required=[...new Set([r.target,...r.rows.filter(a=>a.sold>0).map(a=>a.symbol)])];
  const fallback=required.filter(t=>quotes.get(t)?.kind!=='current_quote');
  $('partialStatus').textContent=(fallback.length?'종가 포함: '+fallback.join(', ')+' · ':'최신 가용 시세 · ')+'주문·원장 변경 없음. KRW 현금은 환전하지 않고 별도 유지'+(r.existingKrw?' (KRW '+fmt(r.existingKrw)+')':'')+'.';
 }catch(e){$('partialStatus').textContent=e.message}
}
for(const k of ['partialBuyPct','partialCost','partialUseCash'])$(k).oninput=updatePartial;
$('partialAll').onclick=()=>{if(!partialSnapshot)return;for(const a of partialSnapshot.assets)if(a.kind==='stock'&&a.symbol!==partialSnapshot.target.symbol)partialState[a.symbol]=100;partialRowsKey='';renderPartial(partialSnapshot)};
$('partialNone').onclick=()=>{partialState={};partialRowsKey='';if(partialSnapshot)renderPartial(partialSnapshot)};
$('goalSave').onclick=async()=>{if(busy||pending.size)return;try{const a=active();if(!a)throw Error('전략 선택 필요');const next=reviseStockGoal(a,$('goalMode').value,Number($('goalValue').value));if(!confirm('목표 수량만 변경합니다. 실제 거래와 최초 기준은 유지합니다. 저장할까요?'))return;await persist({version:1,strategies:stored.payload.strategies.map(x=>x.id===a.id?next:x)},a.id)}catch(e){$('goalEditNote').textContent=e.message}};
function metric(root,label,value,{sub='',tone=''}={}){const box=document.createElement('div');box.className='metric';const small=document.createElement('small'),strong=document.createElement('strong');small.textContent=label;strong.textContent=value;if(tone)strong.classList.add(tone);box.append(small,strong);if(sub){const note=document.createElement('span');note.className='sub';note.textContent=sub;box.append(note)}root.append(box)}
function renderClosed(s){const c=s.closure,unit=s.target.kind==='stock'?'주':s.target.symbol;$('closedPanel').hidden=false;$('calculate').disabled=true;$('rows').replaceChildren();rows=[];$('closedMetrics').replaceChildren();for(const [label,value] of [['시작 기준',qty(s.baseline.quantity)+' '+unit],['목표',qty(c.goal)+' '+unit],['실제 확보량',qty(c.actualQuantity)+' '+unit],['가상 계획 최종 보유량',c.plannedQuantity==null?'비교 불가':qty(c.plannedQuantity)+' '+unit],['계획 대비 실제 차이',c.plannedQuantity==null?'비교 불가':qty(c.actualQuantity-c.plannedQuantity)+' '+unit],['종료 시점 예상 전환 가능량',qty(c.estimateQuantity)+' '+unit],['실제 확보량 증가율',fmt(c.actualIncreasePct,1)+'%'],['실제 목표 달성도',fmt(c.actualProgressPct,1)+'%'],['종료 평가금액 (세전)','USD '+fmt(c.grossValueUsd)],['추정 비용·세금 차감 후','USD '+fmt(c.estimatedNetUsd)],['운용자산 평가수익률',fmt(c.returnPct,1)+'%']])metric($('closedMetrics'),label,value);$('closedStatus').textContent='종료 '+new Date(c.endedAt).toLocaleString('ko-KR')+' · 평가금액과 비용·세금은 종료 당시 추정값 · 실제 확보량은 배정된 원장 자산 기준';const root=$('closedAssets');root.replaceChildren();const heading=document.createElement('p');heading.textContent='종료 당시 보유자산 (다른 자산도 포함)';root.append(heading);for(const a of c.assets){const p=document.createElement('p');p.textContent=a.symbol+(a.kind==='cash'?' 현금 ':' (주식·ETF) ')+qty(a.quantity);root.append(p)}setStatus('종료된 전략 · 수정 불가 · 운용자산 배정 해제');renderHistory(s)}
$('closeStrategy').onclick=()=>{if(busy)return;if(pending.size){$('closeStatus').textContent='미저장 거래 배정을 먼저 저장하세요.';return}const s=active();if(!s||s.status!=='active')return;try{applyQuotes();const p=projected().find(x=>x.id===s.id);assertActualStrategyQuoteDates(p,quotes,{ledger});const deduction=deductionUsd(),result=evaluateStrategy(p,quotes,fx,{deductionUsd:deduction});const history=historyMarket?strategyHistory(s,ledger,historyMarket,{checkAccount:true}):[];const closed=closeStrategy(p,result,{endedAt:new Date().toISOString(),history,estimatedDeductionUsd:deduction});const unit=s.target.kind==='stock'?'주':s.target.symbol;if(!confirm('실제 확보량 '+qty(closed.closure.actualQuantity)+' '+unit+' · 예상 전환 가능량 '+qty(closed.closure.estimateQuantity)+' '+unit+'입니다. 종료 시 전략 자산 배정이 해제되고 종료 기록은 고정됩니다. 계속할까요?'))return;void persist({version:1,strategies:stored.payload.strategies.map(x=>x.id===s.id?closed:x)},s.id)}catch(e){$('closeStatus').textContent=e.message}};


$('deleteDraft').onclick=()=>{const s=active();if(busy||pending.size||!s||s.status!=='active'||s.allocations.length||s.actualOrigin)return;if(!confirm('아직 거래가 배정되지 않은 전략만 삭제합니다. 기존 원장은 변경하지 않습니다. 계속할까요?'))return;void persist({version:1,strategies:stored.payload.strategies.filter(x=>x.id!==s.id)},'')};
$('backupTracker').onclick=async()=>{const n=seq,c=client,id=owner;try{if(!c||!id||pending.size||busy)throw Error('저장되지 않은 작업을 먼저 정리하세요.');const remote=await loadTrackerDocument(c,id);if(n!==seq)return;const payload={format:'INVESTLAB_TRACKER_BACKUP',version:1,ownerId:id,exportedAt:new Date().toISOString(),document:remote.payload};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='investlab-tracker-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('backupStatus').textContent='서버 투자전략 '+remote.payload.strategies.length+'개 백업 완료'}catch(e){if(n===seq)$('backupStatus').textContent=e.message}};
$('restoreTracker').onclick=async()=>{const n=seq,id=owner;try{if(!client||!id||busy||pending.size||!stored||stored.payload.strategies.length)throw Error('현재 서버 전략이 비어 있을 때만 복원할 수 있습니다.');const file=$('restoreTrackerFile').files?.[0];if(!file||file.size>5*1024*1024)throw Error('5MB 이하의 백업 파일을 선택하세요.');const b=JSON.parse(await file.text());if(n!==seq||owner!==id)return;if(b.format!=='INVESTLAB_TRACKER_BACKUP'||b.version!==1||b.ownerId!==id)throw Error('동일 계정의 투자전략 백업 파일만 허용합니다.');validateDocument(b.document);projected(b.document);if(!confirm('전략 '+b.document.strategies.length+'개를 현재 빈 서버 목록에 복원합니다. 기존 원장은 변경하지 않습니다. 계속할까요?'))return;const ok=await persist(b.document,'');if(n===seq&&ok){$('restoreTrackerFile').value='';$('backupStatus').textContent='서버 전략 복원 완료'}else if(n===seq)$('backupStatus').textContent='복원 실패 · 선택한 파일 유지 · '+$('error').textContent}catch(e){if(n===seq)$('backupStatus').textContent=e.message}};

function deductionUsd(){const cost=Number($('cost').value);if(!Number.isFinite(cost)||cost<0)throw Error('추가 비용 입력값 오류');$('taxStatus').textContent='';if(!$('taxEnabled').checked)return cost;if(!Number.isFinite(fx)||fx<=0)throw Error('양도세 USD 환산에 유효한 환율이 필요합니다.');const ids=['taxPrior','taxGain','taxDeduction','taxRate'];if(ids.some(id=>$(id).value.trim()===''))throw Error('양도세 추정 입력값을 모두 입력하세요.');const tax=estimateOverseasStockTax({priorRealizedKrw:Number($('taxPrior').value),hypotheticalGainsKrw:[Number($('taxGain').value)],annualDeductionKrw:Number($('taxDeduction').value),taxRate:Number($('taxRate').value)/100});const extra=Math.max(0,tax.incrementalTaxKrw);$('taxStatus').textContent='기존 예상 연간세액 KRW '+fmt(tax.baselineTaxKrw)+' · 매도 후 KRW '+fmt(tax.projectedTaxKrw)+' · 추가 차감 KRW '+fmt(extra);return cost+extra/fx}
function renderPlanPreview(plan,origin){const root=$('planPreview');root.replaceChildren();if(origin){const p=document.createElement('p');p.textContent=origin.date+' 실제 거래 '+origin.entryIds.length+'건 · '+origin.symbol+' '+qty(origin.quantity)+'주 매도 · 순수령 USD '+fmt(origin.saleNet,2)+' · 매수 정산 USD '+fmt(origin.buyCost,2)+' · 추가 투입 USD '+fmt(origin.extraCash,2)+' · 잔여 현금 USD '+fmt(origin.remainingCash,2);root.append(p);return}if(!plan){root.textContent='가상거래 계획이 없는 기존 전략입니다.';return;}const title=document.createElement('p');title.textContent='가상 계획: '+plan.name+' · '+plan.trades.length+'개 거래 (예상값)';root.append(title);const list=document.createElement('ol');for(const t of plan.trades){const li=document.createElement('li');li.textContent=(t.side==='buy'?'매수 ':'매도 ')+t.ticker+' '+qty(t.quantity)+'주 · USD '+fmt(t.price,1);list.append(li)}root.append(list);const cash=document.createElement('p');cash.textContent='가정 잔여현금 USD '+fmt(plan.targetCash)+' · 실제 계좌 잔고 아님';root.append(cash)}
function setPublic(market,etf,rate,history){historyMarket=history?.status==='fulfilled'?history.value:null;const next=new Map();if(market.status==='fulfilled')for(const row of buildYahooLatestPrices(market.value).prices)if(row.price>0)next.set(row.ticker,{close:row.price,date:row.tradingDate,currency:'USD',kind:'close'});if(etf.status==='fulfilled')for(const [t,q] of etf.value)if(!next.has(t)||next.get(t).date<=q.date)next.set(t,{...q,kind:'close'});if(history?.status==='fulfilled'){const today=new Date().toISOString().slice(0,10);for(const t of ['BITU','TQQQ','USD','QLD','SOXL','TSLL','PLTR','TSLA']){const q=priorObservation(history.value.get(t),today,7);if(q&&!q.privateHistory&&Number.isFinite(q.as_traded_close)&&q.as_traded_close>0&&(!next.has(t)||next.get(t).date<q.date))next.set(t,{close:q.as_traded_close,date:q.date,currency:'USD',kind:'close'})}}publicCloses=next;fx=rate.status==='fulfilled'?rate.value.rate:null;lastPublic=Date.now();$('fx').textContent=fx?'적용환율 '+fmt(fx,1)+' KRW/USD · '+rate.value.date:'환율 미확인 · KRW 관련 계산 제한';applyQuotes()}
function applyQuotes(){const effective=effectivePortfolioPrices(publicCloses,personal);quotes=new Map([...effective].map(([t,q])=>[t,{...q,price:q.close}]));const count=[...quotes.values()].filter(q=>q.kind==='current_quote').length;$('quoteStatus').textContent='유효 현재가 '+count+'종목 · 공개 종가 '+(quotes.size-count)+'종목 · '+new Date().toLocaleTimeString('ko-KR')+' 확인 · 시세 미확인 종목 계산 제외'+(sharedQuoteStatus?' · '+sharedQuoteStatus:'');}
async function refreshPrices(force=false){if(refreshing||!client||!owner||!ledger||busy||document.hidden&&!force)return;const n=seq,c=client,id=owner;refreshing=true;if(!$('results').hidden)$('resultQuoteStatus').textContent='시세 갱신 중 · 직전 계산값 표시';try{const checked=await c.auth.getUser();if(n!==seq)return;if(checked.error||checked.data?.user?.id!==id){++seq;clear();$('status').textContent='로그인 계정 확인 필요';return}if(force||Date.now()-lastPublic>=300000){const [m,e,f,h]=await Promise.allSettled([loadPublishedYahooReview({origin:location.href}),loadPublishedEtfCloses({origin:location.href}),fetchUsdKrwRate(),loadPortfolioHistoryMarket(c,id)]);if(n!==seq)return;setPublic(m,e,f,h)}
 {const tickers=sharedQuoteUniverse(projectLedger(ledger,'ALL').holdings.map(h=>h.symbol),[...stored.payload.strategies.filter(s=>s.status==='active'&&s.target.kind==='stock').map(s=>s.target.symbol),...ledgerManagedSymbols(ledger).map(x=>x.ticker)]);quoteController?.abort();const controller=new AbortController();quoteController=controller;const timeout=setTimeout(()=>controller.abort(),25000);try{const result=await fetchSharedPersonalQuotes({client:c,userId:id,tickers,signal:controller.signal});if(n!==seq)return;if(!controller.signal.aborted){personal=result.quotes;sharedQuoteStatus=quoteStatusText(result,tickers,effectivePortfolioPrices(publicCloses,personal));}}catch{if(n===seq){personal.clear();sharedQuoteStatus='공통 시세 조회 실패 · 최근 종가 사용'}}finally{clearTimeout(timeout)}}
 const verified=await c.auth.getUser();if(n!==seq)return;if(verified.error||verified.data?.user?.id!==id){++seq;clear();$('status').textContent='로그인 계정 확인 필요';return}
 applyQuotes();if(active()?.status==='active'){if(!pending.size&&!busy){await $('calculate').onclick()}}
 }catch(e){if(n===seq){personal.clear();applyQuotes();$('quoteStatus').textContent='시세 갱신 오류: '+e.message;$('results').hidden=true}}finally{if(n===seq)refreshing=false}}
$('refreshPrices').onclick=()=>refreshPrices(true);
setInterval(()=>{if(client&&owner&&!document.hidden)void refreshPrices()},QUOTE_REFRESH_MS);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&client){applyQuotes();$('results').hidden=true;$('advancedPanel').hidden=true;void refreshPrices()}});

window.addEventListener('storage',e=>{if([AUTH,CONFIG].includes(e.key)){++seq;clear();$('status').textContent='로그인 상태 변경 · 다시 조회하세요.';$('reload').disabled=false;$('savedStrategy').disabled=false;}});window.addEventListener('pagehide',()=>{++seq;clear()});window.addEventListener('pageshow',e=>{if(e.persisted)load()});load();

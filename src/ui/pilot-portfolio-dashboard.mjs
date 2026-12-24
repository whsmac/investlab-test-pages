import {renderPositionExport} from './phase2-position-export.mjs';
import {renderHoldingsScenarios} from './phase2-holdings-scenarios-panel.mjs';
import {historicalInputs,holdingReturnPct} from '../analysis/phase2-portfolio-valuation.mjs';
import {renderCashConversion} from './cash-conversion-panel.mjs';
import {renderHoldingChart} from './phase2-price-chart.mjs';
import {createTickerChartButton} from './pilot-tradingview-chart.mjs';
import {formatPortfolioNumber,appendCompactQuote} from '../market/pilot-personal-current-quotes.mjs';
import {projectLedger} from '../ledger/pilot-portfolio-projection.mjs';
import {buildPortfolioAllocation,renderPortfolioAllocation} from './pilot-portfolio-allocation.mjs?v=20261206-ui2';
const $=id=>document.getElementById(id);
const fmt=(n,dec=0)=>Number(n).toLocaleString('en-US',{maximumFractionDigits:dec});
const krw=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:0});
const pct=n=>(n>=0?'+':'−')+Math.abs(n).toFixed(2)+'%';
const signed=n=>(n>=0?'+':'−')+fmt(Math.abs(n));
const fresh=quote=>quote&&Number.isFinite(Number(quote.close))&&Number(quote.close)>0&&quote.currency==='USD';
const cell=(tr,value,css)=>{const td=document.createElement('td');td.textContent=value;if(css)td.className=css;tr.append(td);return td;};
function pricedSummary(ledger,prices,fx){
 let value=0,pricedCost=0;const missing=[];
 for(const holding of ledger.holdings){
  const quote=prices.get(holding.symbol);
  if(fresh(quote)){value+=holding.qty*Number(quote.close);pricedCost+=holding.cost;}
  else missing.push(holding.symbol);
 }
 const complete=missing.length===0,profit=value-pricedCost,rate=holdingReturnPct(complete,profit,pricedCost);
 return {value,cost:pricedCost,profit,rate,missing,complete,usdCash:ledger.cash.USD||0,krwCash:ledger.cash.KRW||0,
  totalKrw:complete&&Number.isFinite(fx)?(value+ledger.cash.USD)*fx+ledger.cash.KRW:null};
}
export function renderPortfolioDashboard({data,prices,fx,fxDate,selected,displayCurrency='KRW',asOf=null,allowPositionExport=false,positionRevision=null,redrawResearch=null}){
 const exportAllowed=allowPositionExport===true&&!!asOf&&!!positionRevision&&data.accounts.length>0&&$('portfolioPrivate')?.hidden===false;
 if(!exportAllowed){renderPositionExport(null);renderHoldingsScenarios(null);}
 if(asOf!==null)({data,prices,fx,fxDate}=historicalInputs({data,prices,fx,fxDate,asOf}));
 const mode=displayCurrency==='USD'?'USD':'KRW';
 const haveFx=Number.isFinite(fx)&&fx>0;
 const all=projectLedger(data,'ALL'),allSummary=pricedSummary(all,prices,fx);
 const format=(n)=>!Number.isFinite(n)?'—':mode==='KRW'?'KRW '+krw(n):'USD '+fmt(n);
 const tableMoney=(n,dec=0)=>Number.isFinite(n)?mode+' '+formatPortfolioNumber(n,dec):'—';
 const tableGain=n=>Number.isFinite(n)?(n<0?'−':'+')+tableMoney(Math.abs(n)):'—';
 const signedMoney=(n)=>!Number.isFinite(n)?'—':(n<0?'−':'+')+(mode==='KRW'?'KRW '+krw(Math.abs(n)):'USD '+fmt(Math.abs(n)));
 const fromUsd=(n)=>mode==='USD'||n===0?n:haveFx?n*fx:null;
 const combinedCash=(summary)=>mode==='KRW'
  ?haveFx?summary.usdCash*fx+summary.krwCash:summary.usdCash===0?summary.krwCash:null
  :haveFx?summary.usdCash+summary.krwCash/fx:summary.krwCash===0?summary.usdCash:null;
 const portfolioTotal=(summary)=>{
  if(!summary.complete)return null;
  const cash=combinedCash(summary),stocks=fromUsd(summary.value);
  return Number.isFinite(cash)&&Number.isFinite(stocks)?stocks+cash:null;
 };
 const gain=(summary)=>summary.complete?fromUsd(summary.profit):null;
 document.querySelector('.total-label').textContent=(asOf?asOf+' 기준 ':'')+'전체 투자자산 ('+mode+')';
 $('dashboardTotal').textContent=format(portfolioTotal(allSummary));
 const totalGain=gain(allSummary);
 $('dashboardGain').textContent=signedMoney(totalGain);
 $('dashboardGain').className=totalGain===null?'':totalGain>=0?'positive':'negative';
 $('dashboardRate').textContent=allSummary.rate===null?'—':pct(allSummary.rate);
 $('dashboardRate').className=allSummary.rate!==null?(allSummary.profit>=0?'positive':'negative'):'';
 $('dashboardStocks').textContent=allSummary.complete?format(fromUsd(allSummary.value)):'—';
 $('dashboardCash').textContent=format(combinedCash(allSummary));
 $('dashboardCashBreakdown').textContent='USD '+fmt(allSummary.usdCash)+' · KRW '+krw(allSummary.krwCash);
 $('dashboardFx').textContent=haveFx?'적용환율 1 USD = '+fmt(fx,1)+' KRW'+(fxDate?' · '+fxDate+' 기준':''):
  '환율 미조회: 통화 전환이 필요한 금액은 표시하지 않습니다. (원본 통화 금액은 유지)';
 for(const id of ['accountTotalHeader','accountGainHeader']){
  const el=$(id);if(el)el.textContent=(id==='accountTotalHeader'?'총자산':'평가손익')+' ('+mode+')';
 }
 for(const [id,label] of [['holdingAverageHeader','평균단가'],['holdingCloseHeader',asOf?'적용 종가':all.holdings.some(h=>prices.get(h.symbol)?.kind==='current_quote')?'현재가 / 종가':'최근 종가'],
  ['holdingValueHeader','평가금액'],['holdingGainHeader','평가손익']]){
  const el=$(id);if(el)el.textContent=label+' '+mode;
 }
 const accountBody=$('dashboardAccounts');accountBody.replaceChildren();
 for(const a of data.accounts){
  const ledger=projectLedger(data,a.id),p=pricedSummary(ledger,prices,fx),tr=document.createElement('tr');
  const name=cell(tr,a.name);name.style.fontWeight='650';
  if(a.id===selected)tr.classList.add('selected-row');
  cell(tr,format(portfolioTotal(p)));
  const accountGain=gain(p);
  cell(tr,signedMoney(accountGain),accountGain===null?'':accountGain>=0?'positive':'negative');
  cell(tr,p.rate===null?'—':pct(p.rate),p.rate===null?'':p.profit>=0?'positive':'negative');
  tr.style.cursor='pointer';tr.title='클릭하면 이 계좌의 종목만 표시합니다.';
  tr.onclick=()=>{$('account').value=a.id;$('account').dispatchEvent(new Event('change'));};
  accountBody.append(tr);
 }
 const totalRow=document.createElement('tr');totalRow.className='total-row';
 cell(totalRow,'전체 합계');cell(totalRow,format(portfolioTotal(allSummary)));
 cell(totalRow,signedMoney(totalGain),totalGain===null?'':totalGain>=0?'positive':'negative');
 cell(totalRow,allSummary.rate===null?'—':pct(allSummary.rate),allSummary.rate===null?'':allSummary.profit>=0?'positive':'negative');
 accountBody.append(totalRow);
 const allocation=buildPortfolioAllocation({data,prices,fx,selected,displayCurrency:mode});
 renderPortfolioAllocation(allocation,{
  chart:$('allocationChart'),legend:$('allocationLegend'),
  status:$('allocationStatus'),title:$('allocationAccount')
 });
 if(exportAllowed){
  renderPositionExport(allocation,{asOf,authorized:true,revision:positionRevision});
  renderHoldingsScenarios(allocation,{asOf,authorized:true,revision:positionRevision});
 }
 renderCashConversion(allocation,{asOf,authorized:!$('portfolioPrivate')?.hidden&&data.accounts.length>0});
 const chosen=projectLedger(data,selected),holdingsBody=$('dashboardHoldings');holdingsBody.replaceChildren();
 renderHoldingChart(chosen.holdings.map(h=>h.symbol),asOf);
 for(const h of chosen.holdings){
  const tr=document.createElement('tr'),q=prices.get(h.symbol),valid=fresh(q),
   value=valid?h.qty*Number(q.close):null,gainUsd=valid?value-h.cost:null,
   rate=valid&&h.cost>0?100*gainUsd/h.cost:null;
  cell(tr,'','stock-label').append(createTickerChartButton(h.symbol));cell(tr,formatPortfolioNumber(h.qty));
  cell(tr,tableMoney(fromUsd(h.averageCost),mode==='USD'?1:0));
  const quoteCell=cell(tr,valid?tableMoney(fromUsd(Number(q.close)),mode==='USD'?1:0):'—');
  if(valid)appendCompactQuote(quoteCell,q);
  cell(tr,valid?tableMoney(fromUsd(value)):'—');
  const convertedGain=gainUsd===null?null:fromUsd(gainUsd);
  cell(tr,tableGain(convertedGain),convertedGain===null?'':gainUsd>=0?'positive':'negative');
  cell(tr,rate===null?'—':pct(rate),rate===null?'':gainUsd>=0?'positive':'negative');
  holdingsBody.append(tr);
 }
 if(!chosen.holdings.length){const tr=document.createElement('tr'),td=cell(tr,'선택한 계좌에 보유종목이 없습니다.');td.colSpan=7;holdingsBody.append(tr);}
 $('dashboardNotice').textContent=allSummary.missing.length
  ?(asOf?'기준일에 적용 가능한 종가 없음 ':'최근 종가 미조회 ')+allSummary.missing.join(', ')+' · 총자산·수익률은 불완전한 가격으로 계산하지 않습니다.'
  :!data.accounts.length?'계좌가 없습니다. 계좌·매매 기록 관리에서 먼저 등록하세요.'
  :asOf?'기준일 당일 또는 이전 7일 이내 종가를 사용했습니다. 종목별 관측일은 가격 아래에 표시됩니다. 실현손익·배당·세금은 제외됩니다.':(all.holdings.some(h=>prices.get(h.symbol)?.kind==='current_quote')?'현재 시세 및 대체 종가 기준 평가손익입니다. 시세 제공 범위와 지연 여부는 공급자에 따릅니다.':'최근 종가 기준 평가손익입니다.')+' 출처: Yahoo Finance / Finnhub · KST · 3분+는 최근 체결 후 3분 초과. 실제 체결가가 아니며 실현손익·배당·세금은 포함하지 않습니다.';
}
export async function fetchUsdKrwRate(){
 const response=await fetch('https://open.er-api.com/v6/latest/USD',{cache:'no-store'});
 if(!response.ok)throw Error('환율 조회 HTTP '+response.status);
 const result=await response.json(),rate=Number(result?.rates?.KRW);
 if(result?.result!=='success'||!Number.isFinite(rate)||rate<=0)throw Error('환율 응답 오류');
 return {rate,date:result.time_last_update_utc||''};
}

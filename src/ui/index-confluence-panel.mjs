import {mountEventRange} from './phase2-event-range-chart.mjs';
import {researchPeriodLabel} from '../analysis/phase2-common-contracts.mjs';
import {currentIndexSnapshot} from '../analysis/index-confluence-research.mjs';
import {drawTrackerChart,updateTrackerHistoricalEvents} from './pilot-tracker-chart.mjs';
const $=id=>document.getElementById(id);
const signed=(v,suffix='%')=>(v>0?'+':'')+v.toFixed(1)+suffix;
const states={BOTH_WEAK:'두 지수 동반 하락',BOTH_FIRM:'두 지수 비하락(상승 또는 보합)',NDX_ONLY_WEAK:'나스닥100만 하락',SPX_ONLY_WEAK:'S&P500만 하락'};
let refreshMarkers=()=>{};
export function refreshIndexConfluenceEvents(){refreshMarkers();}
export function renderIndexConfluence(data,ticker,{readEvents=()=>[],onSelect=()=>{}}={}){
 const panel=$('indexConfluence');panel.hidden=!['NDX','SPX'].includes(ticker);
 const chart=$('indexPairChart'),spread=$('indexSpreadChart'),metrics=$('indexPairMetrics'),status=$('indexPairStatus'),control=$('indexPairPeriod');
 const clear=()=>{refreshMarkers=()=>{};drawTrackerChart(chart,[],[]);drawTrackerChart(spread,[],[]);metrics.replaceChildren();$('indexPairState').textContent='';};
 if(panel.hidden){clear();control.disabled=true;return;}
 const draw=()=>{clear();control.disabled=true;
  try{
   if(!data||data.series.NDX?.status!=='ok'||data.series.SPX?.status!=='ok'){status.textContent='두 지수의 공개 시세가 모두 필요합니다.';return;}
   const r=currentIndexSnapshot(data.series.NDX.rows,data.series.SPX.rows,Number(control.value));if(!r){status.textContent='최신 동일 거래일 또는 연속 거래일 자료 부족 · 비교 보류';return;}
   control.disabled=false;status.textContent=r.from+' ~ '+r.through+' · 실제 종가 '+(researchPeriodLabel(r.period)??r.period+'거래일')+' ('+r.period+'거래일) 수익률 비교 · 예측 아님';
   $('indexPairState').textContent='최근 1개월 (20거래일) 실제 추세: '+states[r.state];
   for(const n of [5,20])for(const [k,label] of [['NDX','나스닥100'],['SPX','S&P500'],['spread','수익률 격차(NDX−SPX)']]){
    const box=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');box.className='metric';a.textContent=researchPeriodLabel(n)+' ('+n+'거래일) '+label;b.textContent=signed(r.returns[n][k],k==='spread'?'%p':'%');box.append(a,b);metrics.append(box);
   }
   // Reuse the original matched array and baseline returns; dragging only redraws visible points.
   const surfaces=new Map();let events=[];
   const dates=new Set(r.rows.map(x=>x.date)),actual=data.series[ticker].rows.filter(x=>dates.has(x.date)&&Number.isFinite(x.close)&&x.close>0);
   refreshMarkers=()=>{events=readEvents(ticker,actual,r.through);for(const surface of surfaces.values())updateTrackerHistoricalEvents(surface,events,onSelect);};
   const mount=(target,lines,title)=>mountEventRange(target,r.rows,lines,{title,digits:1,researchDates:true},{
    description:'표시기간만 변경합니다. 두 지수의 동일 시작일·수익률 기준·비교기간·추세 판단은 유지됩니다.',
    renderChart:(surface,shown,series,options)=>{surfaces.set(target,surface);drawTrackerChart(surface,shown,series,{...options,historicalEvents:events,onHistoricalEventSelect:onSelect});}
   });
   mount(chart,[{key:'NDX',label:'나스닥100 (%)',color:'#80b6ff'},{key:'SPX',label:'S&P500 (%)',color:'#e9b66e'}],'동일 시작일 이후 실제 수익률');
   mount(spread,[{key:'spread',label:'나스닥100 − S&P500 수익률 격차 (%p)',color:'#61d7a8'}],'실제 상대 수익률 격차');
   status.textContent+=' · 이벤트는 선택 지수 '+(ticker==='NDX'?'나스닥100 (NDX)':'S&P500 (SPX)')+'만';refreshMarkers();
  }catch{status.textContent='동일 거래일 시세 검증 실패 · 비교 보류';}
 };
 control.onchange=draw;draw();
}

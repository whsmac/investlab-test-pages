import {currentIndexSnapshot} from '../analysis/index-confluence-research.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
const $=id=>document.getElementById(id);
const signed=(v,suffix='%')=>(v>0?'+':'')+v.toFixed(1)+suffix;
const states={BOTH_WEAK:'두 지수 동반 하락',BOTH_FIRM:'두 지수 비하락(상승 또는 보합)',NDX_ONLY_WEAK:'나스닥100만 하락',SPX_ONLY_WEAK:'S&P500만 하락'};
export function renderIndexConfluence(data,ticker){
 const panel=$('indexConfluence');panel.hidden=!['NDX','SPX'].includes(ticker);
 const chart=$('indexPairChart'),spread=$('indexSpreadChart'),metrics=$('indexPairMetrics'),status=$('indexPairStatus'),control=$('indexPairPeriod');
 const clear=()=>{drawTrackerChart(chart,[],[]);drawTrackerChart(spread,[],[]);metrics.replaceChildren();$('indexPairState').textContent='';};
 if(panel.hidden){clear();control.disabled=true;return;}
 const draw=()=>{clear();control.disabled=true;
  try{
   if(!data||data.series.NDX?.status!=='ok'||data.series.SPX?.status!=='ok'){status.textContent='두 지수의 공개 시세가 모두 필요합니다.';return;}
   const r=currentIndexSnapshot(data.series.NDX.rows,data.series.SPX.rows,Number(control.value));if(!r){status.textContent='최신 동일 거래일 또는 연속 거래일 자료 부족 · 비교 보류';return;}
   control.disabled=false;status.textContent=r.from+' ~ '+r.through+' · 실제 종가 '+r.period+'거래일 수익률 비교 · 예측 아님';
   $('indexPairState').textContent='최근 20거래일 실제 추세: '+states[r.state];
   for(const n of [5,20])for(const [k,label] of [['NDX','나스닥100'],['SPX','S&P500'],['spread','수익률 격차(NDX−SPX)']]){
    const box=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');box.className='metric';a.textContent=n+'일 '+label;b.textContent=signed(r.returns[n][k],k==='spread'?'%p':'%');box.append(a,b);metrics.append(box);
   }
   drawTrackerChart(chart,r.rows,[{key:'NDX',label:'나스닥100 (%)',color:'#80b6ff'},{key:'SPX',label:'S&P500 (%)',color:'#e9b66e'}],{title:'동일 시작일 이후 실제 수익률',digits:1});
   drawTrackerChart(spread,r.rows,[{key:'spread',label:'NDX − SPX 수익률 격차 (%p)',color:'#61d7a8'}],{title:'실제 상대 수익률 격차',digits:1});
  }catch{status.textContent='동일 거래일 시세 검증 실패 · 비교 보류';}
 };
 control.onchange=draw;draw();
}

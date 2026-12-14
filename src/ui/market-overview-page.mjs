import {historicalEvidence,indexObservation,INDEXES,MARKET_INDEX_NAMES,marketHistoryView,marketRiskReadiness} from '../analysis/market-overview.mjs';
import {validateInflectionHistory,loadInflectionHistory,MAX_INFLECTION_BYTES} from './market-inflection-history.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
const $=id=>document.getElementById(id);let generation=0,activeData=null,activeOrigin=null;
const risk=marketRiskReadiness();$('marketRiskState').textContent=risk.level;$('marketRiskReason').textContent=risk.reason;
function cellRow(root,values){const tr=document.createElement('tr');for(const value of values){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}root.append(tr);}
async function read(path){const r=await fetch(path,{credentials:'omit',cache:'no-store',redirect:'error'});if(!r.ok)throw Error('unavailable');const s=await r.text();if(s.length>150000)throw Error('size');return JSON.parse(s);}
(async()=>{try{const h=historicalEvidence(...await Promise.all([read('./research/macro-research-summary.json'),read('./research/model-review.json')]));$('historicalStatus').textContent='고정 사후 연구 기준 '+h.asOf+' · 자료 실행 '+h.sourceRun;for(const s of h.series)cellRow($('historyRows'),[s.ticker,s.n,s.detected+' / '+s.events,s.missed,s.brier.toFixed(4),s.baselineBrier.toFixed(4)]);for(const [k,c] of Object.entries(h.coverage))cellRow($('coverageRows'),[k,c.first+' ~ '+c.last,c.count,c.missingEquitySessions]);}catch{$('historicalStatus').textContent='고정 연구 결과 미게시 또는 검증 실패';}})();
const fmt=v=>v===null?'미확인':(v>0?'+':'')+v.toFixed(2)+'%';
function clear(message){activeData=null;activeOrigin=null;$('observationStatus').textContent=message;for(const t of INDEXES){$('obs'+t).textContent='관측자료 미확인';$('peak'+t).textContent='';$('range'+t).textContent='';$('chart'+t).replaceChildren();}}
const points=v=>v.toLocaleString('en-US',{maximumFractionDigits:1});
function render(data,origin){const label=origin==='local'?'로컬 입력자료 (실제·가상 여부 미확인)':'게시 후보자료 (원자료 독립 검증 전)';clear(label+' · 자료 기준 '+data.asOf+' · 실시간 시세 아님 · 거래일 달력 및 원자료 권리 별도 확인 필요');activeData=data;activeOrigin=origin;renderCharts();}
function renderCharts(){
 if(!activeData)return;
 const months=Number($('overviewPeriod').value),maPeriods=[...document.querySelectorAll('[data-overview-ma]:checked')].map(x=>Number(x.dataset.overviewMa));
 for(const t of INDEXES){
  const s=indexObservation(activeData,t),h=marketHistoryView(activeData,t,{months,maPeriods});if(!s||!h)continue;
  $('obs'+t).textContent=s.date+' · '+points(s.close)+' 지수 포인트 · 1 / 5 / 20 관측일 '+[1,5,20].map(n=>fmt(s.changes[n]?.pct??null)).join(' / ')+(h.twenty?' · 20일 기준 '+h.twenty.from+' ~ '+h.twenty.to:' · 20일 자료 부족');
  $('peak'+t).textContent='최근 1년 관측 최고 종가 '+points(h.peak.close)+' ('+h.peak.date+') · 대비 '+fmt(h.peak.pct)+' · '+h.peak.elapsedCalendarDays+'일 경과 (달력일) · 관측 '+h.peak.observedFrom+' ~ '+h.peak.through+(h.peak.partialStart?' · 시작 자료 부족':'');
  $('range'+t).textContent='조회 '+h.requestedFrom+' ~ '+h.through+' · 입력 관측 '+h.observedFrom+' ~ '+h.through+' · '+h.observedCount+'건'+(h.partialStart?' · 시작 자료 부족':'')+' · 최고 '+points(h.high.close)+' ('+h.high.date+') · 최저 '+points(h.low.close)+' ('+h.low.date+')';
  mountEventRange($('chart'+t),h.allRows,[{key:'close',label:MARKET_INDEX_NAMES[t]+' 종가 (지수 포인트)',changeUnit:'포인트'},...maPeriods.map(n=>({key:'ma'+n,label:n+' 관측일 이동평균',changeUnit:'포인트'}))],{title:MARKET_INDEX_NAMES[t]+(activeOrigin==='local'?' 로컬 입력 흐름 (실제·가상 미확인)':' 게시 후보 흐름 (독립 검증 전)'),researchDates:true,markers:[{date:h.high.date,label:'조회기간 최고 종가'},{date:h.low.date,label:'조회기간 최저 종가'}]},{initialStart:h.observedFrom,initialEnd:h.through,description:(activeOrigin==='local'?'로컬 입력 흐름 · 실제·가상 여부 미확인. ':'게시 후보 흐름 · 원자료 독립 검증 전. ')+'그래프 표시 범위만 변경합니다. 위 요약·고점/저점 표시는 선택한 기본 조회기간 기준을 유지합니다.'});
 }
}
$('overviewPeriod').onchange=renderCharts;
for(const c of document.querySelectorAll('[data-overview-ma]'))c.onchange=renderCharts;
$('loadPrices').onclick=async()=>{const token=++generation;clear('자료 확인 중');try{const d=await loadInflectionHistory();if(token===generation)render(d,'published');}catch{if(token===generation)clear('공개 지수 자료 미게시 또는 검증 실패');}};
$('priceFile').onchange=async()=>{const token=++generation;clear('로컬 자료 확인 중');try{const f=$('priceFile').files[0];if(!f||f.size>MAX_INFLECTION_BYTES)throw Error('size');const d=validateInflectionHistory(JSON.parse(await f.text()));if(token===generation)render(d,'local');}catch{if(token===generation)clear('연구용 자료 형식 검증 실패');}};

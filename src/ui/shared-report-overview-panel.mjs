import {researchIndexLabel} from './phase2-research-display.mjs';
// D9-B compact report graph: same existing path and chart functions as module 08.
import {readReportOverviewReference} from '../analysis/shared-report-overview-reference.mjs';
import {OVERVIEW_PERIODS} from '../analysis/overview-continuous-path.mjs';
import {anchoredRangeRenderer,mountEventRange} from './phase2-event-range-chart.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const colors={A:'#80b6ff',B:'#61d7a8',C:'#e9b66e',D:'#c5a2f5'};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
export function appendReportOverview(root,packet,{asOf,end}){
 return appendReportOverviewView(root,readReportOverviewReference(packet,{asOf,end,consent:true}),{sample:true});
}
export function appendReportOverviewView(root,r,{sample=false}={}){
 const area=el('section');area.dataset.reportOverview='true';
 area.append(el('h4',sample?'시장전망 참고 · 08번 합성 연구 경로':'08번 개인 로컬 연구 경로 · 미검증'),el('p',researchIndexLabel(r.packet.snapshot.ticker)+' · 기준일 '+r.packet.snapshot.asOf+' · 기준 종가 '+fmt(r.packet.snapshot.close)+' · 자료 기록 '+r.packet.recordedAt));
 const label=el('label','연구 기간 '),select=el('select');select.setAttribute('aria-label','보고서 연구 기간');for(const [k,v] of Object.entries(OVERVIEW_PERIODS))select.append(new Option(v,k));label.append(select);
 const chart=el('div');chart.dataset.reportOverviewChart='true';const summary=el('div');summary.dataset.reportOverviewSummary='true';
 area.append(label,chart,summary,el('p',(sample?'실선: 합성 관측 종가':'실선: 연결된 로컬 관측 종가')+' · 점선: 과거 유사사례 중앙 경로 · D+n은 후보 관측 순번입니다. 실제 시장 예측·목표가·경보가 아닙니다.'));root.append(area);
 function render(){
  const p=r.paths.find(v=>v.period===select.value);
  mountEventRange(chart,p.rows,[{key:'observed',label:sample?'합성 관측 종가':'로컬 관측 종가',color:'#d0dcf0'},...p.active.map(m=>({key:m.id,label:m.label+' ('+m.id+')',color:colors[m.id],dashed:true}))],{title:'보고서: 관측 종가와 과거 유사사례 중앙 경로',researchDates:true,markers:[{date:p.asOf,label:'관측·연구 경계'}]},{
   coordinateMode:'ordered',coordinateLabel:'표시 관측점',
   description:'보고서의 관측일과 D+n 순번 중 표시 범위만 바뀝니다. 기준일과 요약 수치는 유지됩니다.',
   renderChart:anchoredRangeRenderer(p.asOf)
  });
  summary.replaceChildren(el('p',p.horizon+' 후보 관측일 · '+(p.scenarioAvailable?'연구 경로 '+p.active.length+'개':'충분한 연구 경로 없음 · 관측만 표시')));
  for(const m of p.profiles)summary.append(el('p',m.label+' ('+m.id+') · 사례 '+(m.count??'미확인')+' · '+(m.available?'종료 중앙값 '+fmt(m.terminal)+'% · 환산 지수 '+fmt(m.endIndex):m.reason)));
 }
 select.onchange=render;render();return area;
}

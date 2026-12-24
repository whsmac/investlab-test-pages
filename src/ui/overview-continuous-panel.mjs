import {appendEventOpinionLink} from './phase2-event-opinion-link.mjs';
import {marketEventResearchLink,eventResearchNumber} from '../analysis/phase2-event-research-identity.mjs';
import {statementTracker} from './phase2-statement-dates.mjs';
import {setResearchComposeSelection} from './shared-compose-selection.mjs';
import {researchPeriodLabel} from '../analysis/phase2-common-contracts.mjs';
import {renderOverviewCaseChooser} from './overview-case-detail-panel.mjs';
import {describeOverviewPaths,buildOverviewPath,resolveOverviewPublicReturn,OVERVIEW_PERIODS,OVERVIEW_HISTORY_SESSIONS,overviewPeriodDisplay} from '../analysis/overview-continuous-path.mjs';
import {MARKET_INDEX_NAMES} from '../analysis/market-overview.mjs';
import {projectOverviewEvents} from '../analysis/overview-event-projection.mjs';
import {currentOverviewEvents,subscribeOverviewEvents} from './overview-event-state.mjs';
import {showEventReferencePopup} from './phase2-event-reference-popup.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
import {drawTrackerChart,updateTrackerHistoricalEvents} from './pilot-tracker-chart.mjs';
import {makePrivateOverviewReference} from '../analysis/private-report-market-reference.mjs';
import {downloadPrivateMarketReference} from './private-report-reference-download.mjs';
import {makeReportOverviewReference} from '../analysis/shared-report-overview-reference.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const colors={A:'#80b6ff',B:'#61d7a8',C:'#e9b66e',D:'#c5a2f5'};
const num=v=>Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:1}):'미확인';
function renderPathComparison(root,summary,horizon){
 root.replaceChildren(el('h4','선택한 중앙 경로 비교 · 전체 '+horizon+'개 후보 관측일'));
 if(!summary.models.length){root.append(el('p','비교할 경로가 없습니다.'));return;}
 const {widest,firstOpposing}=summary;
 const names=ids=>ids.map(id=>summary.models.find(m=>m.id===id).label).join(', ');
 if(!widest)root.append(el('p','경로 간 차이는 두 개 이상 선택하면 표시됩니다.'));
 else{
  root.append(el('p',widest.spread===0?'선택 경로가 전 구간에서 같습니다.':
   '최대 차이 D+'+widest.step+' · '+num(widest.spread)+'%p ('+num(widest.points)+' 지수 포인트) · 하단 '+names(widest.lowIds)+' / 상단 '+names(widest.highIds)));
  root.append(el('p',firstOpposing?'기준 종가보다 높은 경로와 낮은 경로가 처음 함께 나타난 지점은 D+'+firstOpposing.step+'입니다.':'기준 종가를 사이에 두고 상승과 하락이 동시에 나타난 지점은 없습니다.'));
 }
 const at=i=>i===0?'기준일':'D+'+i;
 for(const m of summary.models){
  const line=el('p',m.label+' ('+m.id+') · 종료 '+num(m.terminal)+'% · '+(m.from===null?'고점 대비 하락 없음':'최대 낙폭 '+num(m.worst)+'% ('+at(m.from)+' → '+at(m.to)+')'));
  line.dataset.moPathRisk=m.id;
  root.append(line);
 }
 root.append(el('p','기준 종가를 포함한 중앙 경로 자체의 낙폭입니다. 개별 사례의 낙폭이나 예측 신뢰구간으로 해석할 수 없습니다. 같은 최댓값은 처음 나타난 지점을 표시합니다.'));
}
export function appendContinuousOverview(root,snapshot,{sample=false,signal,onRestoreReady}={}){
 const area=el('section');area.id='moContinuous';area.append(el('h3','시장전망 · 관측과 과거 유사사례 중앙 경로'),el('p',(sample?'가상 예제 · 실제 시장 아님':'로컬 관측 · 원자료/공개시점 미검증')+' · '+MARKET_INDEX_NAMES[snapshot.ticker]+' · 기준 '+snapshot.asOf+' · '+num(snapshot.close)+' 포인트'));
 const controls=el('div');controls.className='overview-controls';
 const period=el('select');period.id='moContinuousPeriod';period.setAttribute('aria-label','미래 연구 기간');for(const [k,label] of Object.entries(OVERVIEW_PERIODS))period.append(new Option(overviewPeriodDisplay(k).text,k));
 const history=el('select');history.id='moContinuousHistory';history.setAttribute('aria-label','과거 관측 범위');for(const n of OVERVIEW_HISTORY_SESSIONS)history.append(new Option('최근 '+researchPeriodLabel(n)+' ('+n+'관측일)',String(n)));history.value='240';
 const filters=el('fieldset');filters.append(el('legend','연구모델 선택'));controls.append(el('label','미래 기간'),period,el('label','과거 범위'),history,filters);
 const status=el('p');status.id='moContinuousStatus';status.setAttribute('role','status');
 const chart=el('div');chart.id='moContinuousChart';
 const comparison=el('section');comparison.id='moPathComparison';
 const detail=el('p');detail.id='moContinuousDetail';
 const eventList=el('div');eventList.id='moContinuousEvents';
 const table=el('div');table.id='moContinuousTable';table.className='overview-scroll';
 const stats=el('details');stats.id='moCaseStatistics';stats.append(el('summary','기간별 사례 분포 및 최대 하락폭 상세'));const statsBody=el('div');statsBody.className='overview-scroll';stats.append(statsBody,el('p','종료 수익률은 기준 종가 대비 마지막 값입니다. 기간 중 상승·하락폭은 시작값 대비 최고·최저이며, 최대 낙폭은 기간 중 고점에서 이후 저점까지의 하락률입니다. 10~90 분위는 과거 표본의 분포이지 신뢰구간이나 예측 확률이 아닙니다. 보합은 정확히 0%인 사례입니다.'));
 const cases=el('details');cases.id='moCaseChooser';
 area.append(controls,status,chart,detail,comparison,eventList,table,stats,cases,el('p','실선: 관측 종가 · 점선: 동일 기준 종가에 환산한 과거 유사사례 중앙 경로. D+n은 미래 후보 관측 순번이며 실제 거래일 날짜가 아닙니다. 모델 간 과거 표본은 다를 수 있고, 중앙 경로는 검증된 예측 또는 목표가가 아닙니다.'));
 if(sample){const save=el('button','보고서용 합성 전망 JSON 저장');save.type='button';save.id='moReportOverviewExport';const note=el('p','');save.onclick=()=>{try{const p=makeReportOverviewReference(snapshot,{sample:true,recordedAt:new Date().toISOString(),consent:true}),url=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'})),a=el('a');a.href=url;a.download='INVESTLAB-report-overview-'+p.snapshot.ticker+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);note.textContent='합성 보고서용 전망 파일 저장 요청 완료';}catch(e){note.textContent=e.message;}};area.append(save,note);}
 if(!sample){const save=el('button','개인 브리핑용 08번 연구 경로 저장');save.type='button';save.id='moPrivateMarketExport';const notice=el('p','');notice.setAttribute('role','status');save.onclick=()=>{try{if(signal?.aborted)return;if(!confirm('표시된 과거 관측 종가와 연구 중앙 경로를 개인 브리핑용 JSON으로 저장할 이용권을 확인했습니까? 원본 가격 일부를 포함하며 공유·전송하지 않습니다.'))return;downloadPrivateMarketReference(makePrivateOverviewReference(snapshot,{sample:false,recordedAt:new Date().toISOString(),consent:true}));notice.textContent='개인 기기 저장 요청 · 지식센터 개인 브리핑에 연결하세요.';}catch(e){notice.textContent=e.message;}};area.append(save,notice);}
 root.append(area);
 const selections=new Set(['A','B','C','D']);let currentPath=null,currentSurface=null,visibleMarkers=[],selectMarker=()=>{};
 const applyMarkers=()=>{
  currentSurface?.classList.toggle('oe-markers-hidden',currentOverviewEvents().show===false);
  updateTrackerHistoricalEvents(currentSurface,visibleMarkers,selectMarker);
 };
 const names={decline:'급락 후보',surge:'급등 후보',weekly_below:'주봉 하향 교차',weekly_above:'주봉 상향 교차'};
 function closePopup(){const d=document.getElementById('linkedEventPopup');if(d?.dataset.overviewContinuous==='true'){if(d.open)d.close();d.remove();}}
 function renderEvents(){if(!currentPath||signal?.aborted)return;const state=currentOverviewEvents(),r=projectOverviewEvents(currentPath,state,sample);eventList.replaceChildren();const nodes=new Map();
  if(r.connected){const d=el('details'),heading=el('summary','관측 구간 사건 후보 '+r.total+'건 · 08번 기존 이벤트 입력');d.append(heading,el('p','사후 검토 · 원인/최초 가용성 미검증 · 가격점 없는 날짜는 목록에만 표시'));eventList.append(d);
   for(const ev of r.events){const row=el('details');row.dataset.continuousEvent=ev.key;row.append(el('summary',ev.date+' · '+names[ev.kind]),el('p','확인일 '+ev.confirmationDate+' · 입력 지수 '+(ev.observed===null?'미확보':num(ev.observed))+' · 자료 기준 '+ev.sourceAsOf+' · 참조 '+ev.key));const identity=el('p','사건 연구번호 (로컬): '+eventResearchNumber({ticker:currentPath.ticker,id:ev.id,date:ev.date}));identity.style.overflowWrap='anywhere';row.append(identity);const a=el('a','11번 동일 사건 후보 조회');a.href=marketEventResearchLink(currentPath.ticker,ev);a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';row.append(a);appendEventOpinionLink(row,currentPath.ticker,ev);d.append(row);nodes.set(ev.key,row);}
   if(!r.total)d.append(el('p','입력 사건 미확보 · 사건 없음이나 안전을 뜻하지 않음'));if(r.nextDate)d.append(el('p',r.events.length+'건 표시 · 다음 사건 표시 시작일 '+r.nextDate));
   visibleMarkers=r.markers;selectMarker=(ev,group)=>{d.open=true;for(const item of group){const row=nodes.get(item.key);if(row)row.open=true;}showEventReferencePopup(currentPath.ticker,group,state.packets);const popup=document.getElementById('linkedEventPopup');if(popup)popup.dataset.overviewContinuous='true';};applyMarkers();
  }else{eventList.append(el('p',sample?'가상 예제에는 시장 사건 자료를 결합하지 않습니다.':'기존 시장 이벤트 자료 미연결'));visibleMarkers=[];selectMarker=()=>{};applyMarkers();}
 }
 if(!sample){subscribeOverviewEvents(()=>{closePopup();renderEvents();},signal);signal?.addEventListener('abort',closePopup,{once:true});}
 function render(){
  const r=buildOverviewPath(snapshot,{period:period.value,historyCount:Number(history.value),modelIds:[...selections]});
  const summary=describeOverviewPaths(r);
  renderPathComparison(comparison,summary,r.horizon);
  currentPath=r;currentSurface=null;visibleMarkers=[];selectMarker=()=>{};closePopup();if(!sample)setResearchComposeSelection('08',{ticker:r.ticker,base:r.asOf,from:r.historyFrom,observations:r.historyCount,horizon:r.horizon,models:r.active.map(m=>m.id)});
  filters.replaceChildren(el('legend','연구모델 선택'));
  for(const m of r.profiles){const l=el('label'),c=el('input');c.type='checkbox';c.dataset.moModel=m.id;c.checked=m.selected;c.disabled=!m.available;c.onchange=()=>{if(c.checked)selections.add(m.id);else selections.delete(m.id);render();};l.append(c,document.createTextNode(' '+m.label+' ('+m.id+')'+(!m.available?' · '+m.reason:'')));filters.append(l);}
  const pd=overviewPeriodDisplay(r.period),requested=Number(history.value);status.textContent=pd.text+(pd.legacy?' · 표준 '+pd.label+' '+pd.standard+'관측일과 다른 기존 연구 프로필':'')+' · 기준 '+r.asOf+' · 과거 '+researchPeriodLabel(requested)+' ('+requested+'관측일 요청) · '+r.historyFrom+' ~ '+r.asOf+' · 입력 '+r.historyCount+' 관측일 (종가 확보 '+r.observedValueCount+'개 / 결측 '+r.missingObservationCount+'개) · 미래 '+r.horizon+' 후보 관측일 · '+(r.scenarioAvailable?'선택한 '+r.active.length+'개 연구모델 표시':'선택 또는 충분한 모델 경로 없음 · 관측만 표시')+' · '+(r.status==='RESEARCH_ONLY'?'모델별 최소 사례 확보':'일부 또는 전체 모델 사례 부족');
  mountEventRange(chart,r.rows,[{key:'observed',label:sample?'가상 관측 종가':'관측 종가',color:'#d0dcf0'},...r.active.map(m=>({key:m.id,label:m.label+' ('+m.id+')',color:colors[m.id],dashed:true}))],{title:'관측 종가와 과거 유사사례 중앙 경로 (지수 포인트)',researchDates:true,selectedIndex:r.anchorIndex,historicalMarkerTopOffset:24,markers:[{date:r.asOf,label:'관측·연구 경계'}],onSelect:row=>{detail.textContent=row.phase==='scenario'?'미래 후보 관측순번 '+row.date+' · 기준 '+r.asOf+' · 과거 사례 중앙 경로 (실제 발행 전망 아님) · '+r.active.map(m=>m.label+' '+num(row[m.id])+' 포인트 ('+num((row[m.id]/r.baseClose-1)*100)+'%)').join(' / '):(sample?'가상 관측일 ':'입력 관측일 ')+row.date+' · '+(Number.isFinite(row.observed)?num(row.observed)+' 포인트':'종가 결측 · 임의 보간 없음');
   const step=row.phase==='scenario'?summary.steps[Number(row.date.slice(2))-1]:null;
   if(step)detail.textContent+=' · 선택 경로 차이 '+num(step.spread)+'%p';}},{
   coordinateMode:'ordered',coordinateLabel:'표시 관측점 (D+n은 실제 거래일 아님)',
   description:'그래프 표시 범위만 변경됩니다. 전체 연구 조건·통계·사례·사건 목록 및 공동작성 조회 기준은 유지됩니다. D+n은 미래 후보 순번입니다.',
   renderChart:(surface,rows,series,options)=>{closePopup();currentSurface=surface;detail.textContent='표시 구간 내 확인 가능한 종가·경로 없음';const anchor=rows.findIndex(row=>row.date===r.asOf);
     // D+n positions have no calendar day and must never carry historical events.
     const past=rows.filter(row=>row.phase!=='scenario'&&row.date<=r.asOf).map(row=>({date:row.date,close:row.observed}));
     const onPlot=sample?null:statementTracker(past,{ticker:r.ticker,through:r.asOf});
     drawTrackerChart(surface,rows,series,{...options,onPlot,selectedIndex:anchor>=0?anchor:rows.length-1});applyMarkers();}
  });
  renderEvents();
  table.replaceChildren();const t=el('table'),head=el('thead'),body=el('tbody'),tr=el('tr');
  for(const h of ['연구모델','사례 수','기간 종료 중앙값','환산 지수','기간 중 -'+r.thresholdPct+'% 관측 빈도'])tr.append(el('th',h));head.append(tr);t.append(head,body);
  for(const m of r.profiles){const row=el('tr');row.dataset.moSummary=m.id;for(const s of [m.label+' ('+m.id+')'+(m.available?(m.selected?' · 표시':' · 숨김'):' · '+m.reason),m.count??'미확인',m.available?num(m.terminal)+'%':'미확인',num(m.endIndex),m.available?num(m.frequency*100)+'%':'미확인'])row.append(el('td',String(s)));body.append(row);}
  table.append(t);
  statsBody.replaceChildren();const st=el('table'),sh=el('thead'),sb=el('tbody'),sr=el('tr');for(const h of ['연구모델','사례 수','종료 평균','종료 중앙값','종료 10~90 분위','종료 최저~최고','상승 / 보합 / 하락','기간 중 최대 상승 / 하락 (시작 대비)','고점 대비 최악 낙폭 / 중앙값','급락 사례 수 / 비율'])sr.append(el('th',h));sh.append(sr);st.append(el('caption',MARKET_INDEX_NAMES[r.ticker]+' · 기준 '+r.asOf+' · '+pd.text+' · 동일 모델 사례 통계'),sh,sb);
  const pct=v=>num(v)+'%';const share=(x,n)=>x+'건 ('+num(100*x/n)+'%)';
  for(const m of r.profiles){const s=m.statistics,row=el('tr');row.dataset.moDistribution=m.id;row.dataset.statisticsStatus=s?'available':'unconfirmed';const values=s?[m.label,s.count,pct(s.mean),pct(s.median),pct(s.p10)+' ~ '+pct(s.p90),pct(s.minEnd)+' ~ '+pct(s.maxEnd),[s.up,s.flat,s.down].map(x=>share(x,s.count)).join(' / '),pct(s.maxRise)+' / '+pct(s.maxDrop),pct(s.worstDrawdown)+' / '+pct(s.medianDrawdown),share(s.events,s.count)]:[m.label+' · 분포 통계 미확인',m.count??'미확인',...Array(8).fill('미확인')];for(const val of values)row.append(el('td',String(val)));sb.append(row);}statsBody.append(st);renderOverviewCaseChooser(cases,snapshot,r,{sample});
 }
 period.onchange=history.onchange=render;render();
 if(!sample&&onRestoreReady)onRestoreReady(x=>{
  if(signal?.aborted)throw Error('현재 입력자료가 변경되었습니다.');
  const next=resolveOverviewPublicReturn(snapshot,x);
  period.value=next.period;history.value=String(next.historyCount);selections.clear();for(const id of next.modelIds)selections.add(id);render();
  return '현재 입력자료에서 공개 조회조건을 적용했습니다. 원래 자료/결과 동일 여부는 확인되지 않았습니다.';
 });
 return area;
}

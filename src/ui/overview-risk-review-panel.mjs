import {domainRiseHistory,riskThresholdRuns,domainWatchLists,researchRiskLevel,compareDomainDeclarations,reviewOverviewRisk,sampleOverviewRisk,MAX_RISK_REVIEW_BYTES,orderRiskDomains,reviewIndexRiskPair} from '../analysis/overview-risk-review.mjs';
import {attachSharedLookup} from './shared-knowledge-lookup-panel.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
import {reviewCompoundRiskCandidate,reviewDeclaredRapidRule} from '../analysis/shared-compound-risk-candidate.mjs';
import {MARKET_INDEX_NAMES} from '../analysis/market-overview.mjs';
// A cropped row keeps its original assessment index, including an unavailable observation.
function mountReviewRange(chart,rows,series,options,onPoint){
 let selected=rows.length-1;
 const view=mountEventRange(chart,rows,series,options,{
  coordinateMode:'ordered',coordinateLabel:'기준시점',
  description:'저장된 기준시점 순서대로 표시합니다. 구간을 바꿔도 원래 평가와 관측 근거는 유지됩니다.',
  renderChart(surface,visible,lines,config){
   const local=visible.findIndex(row=>row.index===selected);
   function selectRow(row){selected=row.index;onPoint(selected);}
   // A slice with no numeric value has no interactive plot. Still update its detail.
   selectRow(local<0?visible.at(-1):visible[local]);
   drawTrackerChart(surface,visible,lines,{...config,selectedIndex:local<0?null:local,onSelect:row=>{
    if(row.index!==selected)selectRow(row);
   }});
  }
 });
 return index=>{selected=index;view?.revealIndex(index);};
}
const $=id=>document.getElementById(id),el=(tag,s)=>{const e=document.createElement(tag);if(s!==undefined)e.textContent=s;return e;};
const num=v=>Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:3}):'미확인';
let generation=0;
function reset(message='연구용 위험평가 자료 미확인'){generation++;$('orOutput').replaceChildren();$('orStatus').textContent=message;}
function table(head,rows){const wrap=el('div');wrap.className='overview-scroll';const t=el('table');for(const [i,row] of [head,...rows].entries()){const tr=el('tr');for(const x of row){const cell=el(i?'td':'th');if(x instanceof Node)cell.append(x);else cell.textContent=String(x);tr.append(cell);}t.append(tr);}wrap.append(t);return wrap;}
const indicatorStatus={'available-for-review':'검토 가능 (출처 미검증)','stale-observation':'지연','unbound-source':'미연결','latest-unusable':'최신값 검증 불가','no-eligible-vintage':'유효 자료 없음'};
function indicatorChart(d,series,sample){
 const wrap=el('section');wrap.className='or-indicator-chart';wrap.append(el('h4','지표별 기록 추이 (최근 3개월 기준시점)'));
 const label=el('label','지표 선택');label.htmlFor='orIndicator-'+d.id;const select=el('select');select.id=label.htmlFor;select.append(new Option('지표를 선택하세요',''));for(const i of series)select.append(new Option(i.label,i.id));wrap.append(label,select);
 const view=el('div');view.hidden=true;const note=el('p'),chart=el('div');chart.dataset.indicatorChart=d.id;
 const timeLabel=el('label','상세 기준시점');timeLabel.htmlFor='orPoint-'+d.id;const time=el('select');time.id=timeLabel.htmlFor;
 const detail=el('button','관측·발표·출처 상세');detail.type='button';detail.setAttribute('aria-haspopup','dialog');detail.dataset.indicatorDetail=d.id;
 const dialog=el('dialog');dialog.className='common-alert-dialog or-indicator-dialog';const heading=el('h3','지표 근거 상세');heading.id='orIndicatorHeading-'+d.id;dialog.setAttribute('aria-labelledby',heading.id);const info=el('div'),close=el('button','닫기');close.type='button';close.onclick=()=>dialog.close();dialog.append(heading,info,close);
 view.append(note,chart,timeLabel,time,detail,dialog);wrap.append(view);
 let active=null,rows=[];
 let focusPoint=null;
 select.onchange=()=>{focusPoint=null;chart.replaceChildren();time.replaceChildren();active=series.find(i=>i.id===select.value)??null;view.hidden=!active;if(!active)return;
  note.textContent=(sample?'가상 예제 · 실제 시장 아님':'로컬 제공 기록 · 출처 미검증')+' · 단위 '+(active.unit??'미확인')+' · 기준시점별 마지막 가용값 (표본 간격 동일 표시, 연속 상태 아님). 지연·결측은 공백이며 동일 관측의 반복은 새 관측이 아닙니다.';
  const dates=active.points.map(p=>new Date(p.asOf).toISOString().slice(0,10));
  rows=active.points.map((p,index)=>({date:dates.filter(x=>x===dates[index]).length===1?dates[index]+' 기준':dates[index]+' #'+(dates.slice(0,index+1).filter(x=>x===dates[index]).length),value:p.value,index}));for(const [index,p] of active.points.entries())time.append(new Option(p.asOf+' · '+indicatorStatus[p.status],String(index)));
  focusPoint=mountReviewRange(chart,rows,[
   {key:'value',label:active.label+(active.unit?' ('+active.unit+')':''),relativePercent:false}
  ],{title:active.label+' 기준시점별 연구용 기록',digits:3,researchDates:true},index=>{time.value=String(index);});
 };
 time.onchange=()=>focusPoint?.(Number(time.value));
 detail.onclick=()=>{if(!active)return;const index=Number(time.value),p=active.points[index],prev=active.points[index-1];if(!p)return;heading.textContent=active.label+' · 지표 근거 상세';const repeat=p.observationDate&&prev?.observationDate===p.observationDate?(p.versionId&&prev.versionId===p.versionId&&prev.availableAt===p.availableAt?'동일 관측 기록 반복 (새 관측 아님)':'동일 관측일의 기록 변경 또는 검증 불가'):'직전 표본과 관측일 비교 불가 또는 다름';
  info.replaceChildren(...[(sample?'가상 예제 · 실제 시장 아님':'로컬 제공 기록 · 출처 미검증'),'기준시점: '+p.asOf,'자료 상태: '+indicatorStatus[p.status],'그래프 표시값: '+num(p.value)+(active.unit?' '+active.unit:''),'선택 당시 기록값 (지연 포함): '+num(p.recordedValue)+(active.unit?' '+active.unit:''),'관측일: '+(p.observationDate??'미확인'),'발표일시: '+(p.publishedAt??'미확인'),'가용일시: '+(p.availableAt??'미확인'),'출처 식별자: '+(active.sourceId??'미확인'),'근거 참조: '+(p.evidenceRef??'미확인'),'자료 버전: '+(p.versionId??'미확인'),repeat,'독립적인 출처·발표 검증 미완료 · 실제 위험수준 및 알림 미산정'].map(x=>el('p',x)));dialog.showModal();};
 return wrap;
}
function rapidResearchControl(change){
 const section=el('section');section.id='orRapidReview';section.append(el('h4','종합 연구점수 급속 변화 조건 비교'),el('p','입력한 연구 기준으로 인접한 종합 선언 점수의 일평균 상승을 비교합니다. 기본 임계값은 제공하지 않으며, 실제 급속 위험이나 개별 분야의 악화를 판정하지 않습니다.'));
 const threshold=el('input');threshold.id='orRapidRate';threshold.type='number';threshold.min='0';threshold.step='any';threshold.inputMode='decimal';const rateLabel=el('label','최소 상승폭 (점/달력일)');rateLabel.htmlFor=threshold.id;
 const window=el('input');window.id='orRapidDays';window.type='number';window.min='1';window.max='30';window.step='1';window.inputMode='numeric';const windowLabel=el('label','최대 비교 간격 (1~30달력일)');windowLabel.htmlFor=window.id;
 const apply=el('button','연구 조건 비교');apply.id='orRapidApply';apply.type='button';const clear=el('button','조건 초기화');clear.id='orRapidClear';clear.type='button';const status=el('p','연구 기준 미입력 · 판단 보류');status.id='orRapidStatus';status.setAttribute('role','status');
 const invalidated=()=>{status.textContent='연구 기준 변경 · 비교 실행 필요';apply.disabled=!threshold.value||!window.value;};threshold.oninput=window.oninput=invalidated;apply.disabled=true;
 const reasons={'stale-snapshot':'오래된 분석자료','adjacent-assessment-missing':'인접 평가 누락','method-changed':'평가방법 변경','record-order-unconfirmed':'기록 순서 미확인','late-assessment':'기준시각 이후 기록','elapsed-window-exceeded':'입력한 최대 비교 간격 초과','comparison-unavailable':'비교 근거 부족'};
 apply.onclick=()=>{try{const minIncreasePointsPerDay=threshold.valueAsNumber,maxElapsedDays=window.valueAsNumber;const r=reviewDeclaredRapidRule(change,{minIncreasePointsPerDay,maxElapsedDays});status.textContent=(r.status==='research-comparison'?(r.match?'연구 조건 충족':'연구 조건 미충족')+' · 실제 위험 판정 아님':'비교 보류 · '+(reasons[r.reason]??'비교 근거 부족'))+' · 입력 기준 '+minIncreasePointsPerDay+'점/일 이상 · '+maxElapsedDays+'일 이내';
  if(r.status==='research-comparison'){
   const labels={entered:'이번 구간에 새로 충족',continued:'두 구간 연속 충족',exited:'직전 구간만 충족',outside:'두 구간 모두 미충족'};
   status.textContent+=' · '+(labels[r.transition]??'직전 구간 비교 보류');
  }
 }catch{status.textContent='입력 오류 · 양수 상승폭과 1~30의 정수 일수를 입력하세요.';}};
 clear.onclick=()=>{threshold.value='';window.value='';apply.disabled=true;status.textContent='연구 기준 미입력 · 판단 보류';};
 const controls=el('div');controls.className='or-rapid-controls';controls.append(rateLabel,threshold,windowLabel,window,apply,clear);section.append(controls,status,el('p','현재 열린 검토 화면에서만 사용하며 저장·발령·모델 반영·이메일 전송을 하지 않습니다. 조건 미충족은 시장 정상 판정이 아닙니다.'));
 return section;
}
function confidenceEvidenceSection(r,compound){
 const e=r.confidenceEvidence,s=e.states,h=e.historicalEvidence,t=e.assessmentTiming,d=e.declaredEvidence,dir=e.directionEvidence,section=el('section');
 section.id='orConfidenceEvidence';
 section.append(el('h3','판단 신뢰도 · 근거 현황'),el('p',MARKET_INDEX_NAMES[e.ticker]+' · '+e.asOf+' · 판단 신뢰도 미확정 (실제 신뢰도 점수 없음)'),
  el('p','위험점수·분야 우선순위와 별개입니다. 자료 가용성은 판단 신뢰도나 시장 정상 여부를 의미하지 않습니다.'),
  el('p','핵심지표 '+e.indicatorCount+'개: 검토 가능 '+s['available-for-review']+' · 지연 '+s['stale-observation']+' · 미연결 '+s['unbound-source']+' · 최신값 검증 불가 '+s['latest-unusable']+' · 유효 자료 없음 '+s['no-eligible-vintage']),
  el('p','16개 분야: 모든 핵심지표 검토 가능 '+e.domains.complete+' · 일부 '+e.domains.partial+' · 검토 가능 지표 없음 '+e.domains.none),
  el('p','최근 3개월 기준시점의 선언 평가 기록 '+h.declaredAssessments+'/'+h.checkpoints+' · 검토 가능 지표 중 변화속도 '+h.availableWithRate+'개 / 가속도 '+h.availableWithAcceleration+'개'),
  el('p','기준시각 내 '+t.onTime+'건 · 사후 기록 '+t.late+'건 · 미기록 '+t.missing+'건'),
  el('p',t.latest==='late'?'최근 평가는 사후 기록입니다. 당시 지지·반대 근거 집계에서 제외했습니다.':d.latestAssessmentRecorded?'최근 선언 평가: 지지 '+d.supportCount+' · 반대 '+d.counterCount+' · 중복 제외 지표 '+d.uniqueIndicators+' · 양쪽 공통 지표 '+d.sharedIndicatorCount+' · 원본 그룹 '+compound.sourceGroups.length+'개 (독립 증거 아님)':'최근 선언 평가 없음 · 지지·반대 근거 미확인'),
  el('p','방향 가설 검토 가능 '+dir.reviewable+'/'+dir.declared+' (선언 가설 기준) · 구성점수 비교 가능 '+e.componentComparableDomains+'/16'),
  el('p','출처·근거 독립성·실제 예측성과·신뢰도 보정 미검증. 가용 지표가 모두 있어도 실제 판단 신뢰도를 확정하지 않습니다.'));
 return section;
}
const checkReasons={missing:'평가 누락',late:'기준시각 이후 기록',first:'조회 범위 첫 기록',gap:'직전 평가 누락','prior-late':'직전 평가가 사후에 기록됨',method:'평가 방식 변경'};
function appendThresholdRuns(root,points,show){
 const box=el('details'),result=el('div');
 box.id='orThresholdRuns';
 box.append(el('summary','연구 점수의 진입·해제와 재진입 살펴보기'),
  el('p','선택한 단계 이상이면 진입하고 해제 기준 미만이면 종료합니다. 두 기준 사이에서는 기존 구간을 유지합니다. 예시 조건을 바꿔도 실제 경보와 저장된 평가는 바뀌지 않습니다.'));
 function select(label,initial){
  const wrap=el('label',label+' '),control=el('select');
  for(const n of [20,40,60,80])control.add(new Option(researchRiskLevel(n)+' ('+n+'점)',String(n)));
  control.value=String(initial);control.onchange=draw;wrap.append(control);box.append(wrap);return control;
 }
 const enter=select('진입 기준',60),exit=select('해제 기준',40);
 result.setAttribute('role','status');box.append(result);root.append(box);
 function draw(){
  result.replaceChildren();
  if(Number(exit.value)>Number(enter.value)){result.append(el('p','해제 기준을 진입 기준 이하로 선택하세요.'));return;}
  const r=riskThresholdRuns(points,Number(enter.value),Number(exit.value));
  if(!r.usable){result.append(el('p','비교 가능한 연구 점수가 없습니다.'));return;}
  result.append(el('p','평가 '+r.usable+'회 · 관측 구간 '+r.runs.length+'개 · 해제 확인 '+r.released+'회 · 재진입 '+r.reentries+'회'),
   el('p','공백과 평가 방법 변경은 해제로 세지 않습니다. 관측 사이의 지속 여부는 알 수 없습니다.'));
  const starts={entry:'진입',unknown:'첫 확인 · 진입 시점 미확인',reentry:'재진입'};
  const ends={gap:'기록 공백',method:'평가 방법 변경',open:'마지막 평가까지 해제 미확인',released:'해제 확인'};
  for(const run of r.runs){
   const row=el('section');
   row.append(el('h4',starts[run.entry]+' · '+points[run.start].asOf),
    el('p','마지막 유지 관측 '+points[run.last].asOf+' · '+run.checks+'회 · '+ends[run.endReason]+(run.exit===null?'':' '+points[run.exit].asOf)));
   for(const [text,index] of [['최고 '+num(run.peakScore)+'점 근거',run.peak],['해제 시점 근거',run.exit]]){
    if(index===null)continue;
    const button=el('button',text);button.type='button';
    button.onclick=()=>{show(index);$('orCheckSelect').focus();};
    row.append(button);
   }
   result.append(row);
  }
 }
 draw();
}
function renderRiskHistory(out,r){
 const points=r.reviewPoints,chart=el('div'),detail=el('section'),select=el('select');
 chart.id='orHistory';detail.id='orCheckEvidence';select.id='orCheckSelect';
 select.setAttribute('aria-label','연구평가 기준시각 선택');
 for(const p of points)select.append(new Option(p.asOf+' · '+p.level,String(p.index)));
 select.style.maxWidth='100%';
 out.append(chart,select,detail);
 appendThresholdRuns(out,points,index=>draw(index));
 function show(index){
  const point=points[index],a=r.history[index].assessment;
  select.selectedIndex=index;detail.replaceChildren();
  detail.append(el('h4',point.asOf+' · '+point.level+(point.score===null?'':' · '+num(point.score)+'점')));
  if(point.comparable){
   detail.append(el('p',point.transition.join(' → ')+' · 직전 대비 '+(point.delta>0?'+':'')+num(point.delta)+'점'));
  }else detail.append(el('p','변화 비교 보류 · '+checkReasons[point.reason]));
  if(!a){
   detail.append(el('p','이전 평가를 이어 쓰지 않습니다.'));
   return;
  }
  if(point.checks>1)detail.append(el('p','같은 단계의 첫 기준시각 '+point.start+' · '+point.checks+'회 관측 · 첫 기록과의 간격 '+num(point.elapsedDays)+'일'));
  const box=el(point.delayed?'details':'div');
  if(point.delayed)box.append(el('summary','사후 기록 보기 · 당시 판단과 분리'),el('p',r.history[index].level+' · '+num(a.score)+'점'));
  box.append(el('p','기록 '+a.recordedAt+' · '+a.method));
  for(const [title,items] of [['근거',a.support],['반대 근거',a.counter]]){
   box.append(el('h4',title));
   for(const item of items){
    const series=r.indicatorHistory.find(i=>i.id===item.indicatorId),v=series.points[index];
    box.append(el('p',series.label+' · '+item.note+' · '+num(v.value)+' '+series.unit+' · 관측일 '+v.observationDate+' · 가용 '+v.availableAt+' · '+v.evidenceRef));
   }
  }
  box.append(el('p','기록된 해제 조건 · '+a.releaseCondition));detail.append(box);
 }
 const draw=mountReviewRange(chart,points.map(p=>({date:p.asOf,score:p.score,index:p.index,gapBefore:!p.comparable})),
  [{key:'score',label:'기준시각 내 연구점수',relativePercent:false,changeUnit:'점'}],
  {title:'최근 3개월 연구용 평가 기록',fixedBounds:[0,100],researchDates:true},show);
 select.onchange=()=>draw(select.selectedIndex);
 out.append(el('p','기록 누락·사후 기록은 공백입니다. 평가 방식이 바뀌면 선을 끊습니다. 관측 사이의 지속 여부는 알 수 없습니다.'));
 out.append(el('p','연구점수 기준 · 정상 0 이상 · 관심 20 이상 · 주의 40 이상 · 경고 60 이상 · 심각 80~100점. 급락 확률은 아닙니다.'));
}
function mountWatchLists(parent,cr){
 const section=el('section');section.id='orWatchLists';
 section.append(el('h4','고위험과 급속 악화 별도 검토'),
  el('p','선언한 수준과 속도 구성점수에 각각 기준을 입력하세요. 상위 5개 밖의 분야도 포함합니다. 실제 위험 기준은 미검증입니다.'));
 const out=el('div');out.setAttribute('role','status');
 const fields=['현재 수준','상승 속도'].map((name,i)=>{
  const label=el('label',name+' 최소 점수 '),field=el('input');
  field.type='number';field.min='0';field.max='100';field.step='any';field.inputMode='decimal';
  field.id=i?'orWatchSpeed':'orWatchLevel';field.style.maxWidth='100%';field.style.boxSizing='border-box';
  field.oninput=()=>out.replaceChildren(el('p','기준 변경 · 다시 비교하세요.'));
  label.append(field);section.append(label);return field;
 });
 const run=el('button','두 기준 비교');run.type='button';
 run.onclick=()=>{
  out.replaceChildren();
  try{
   const x=domainWatchLists(cr,{level:fields[0].valueAsNumber,speed:fields[1].valueAsNumber});
   out.append(el('p','중복 제외 '+x.unique+'개 분야 · 근거 부족 '+x.held+'개 분야 제외'));
   for(const [title,rows] of [['고위험 검토 후보',x.high],['급속 악화 검토 후보',x.rapid]]){
    out.append(el('h5',title+' '+rows.length+'개'));
    for(const d of rows){
     const b=el('button',d.label+' · 구성 '+num(d.component)+'점 · 가중 '+num(d.score)+'점 ('+d.band+')');
     b.type='button';b.dataset.watchDomain=d.id;b.style.whiteSpace='normal';
     b.onclick=()=>openRiskDomain(d.id);out.append(b);
    }
   }
  }catch(e){out.replaceChildren(el('p',e.message));}
 };
 section.append(run,out);parent.append(section);
}
function openRiskDomain(id){
 const target=$('orDomains')?.querySelector('details[data-risk-domain="'+id+'"]');
 if(target){target.open=true;target.querySelector('summary').focus();target.scrollIntoView({block:'start'});}
}
function render(r,sample,compound){
 const out=$('orOutput');out.replaceChildren();$('orStatus').textContent=(sample?'가상 예제 · 실제 시장 아님':'로컬 사용자 제공 기록 · 출처 및 실제 발령 미검증')+' · '+MARKET_INDEX_NAMES[r.ticker]+' · '+r.asOf;
 const lastPoint=r.reviewPoints.at(-1);
 out.append(el('h3','시장 위험수준 · 판단 보류'),el('p','실제 발령일·지속기간·현재 위험수준은 미확인입니다.'));
 out.append(el('h3','기록된 연구용 평가 (실제 위험수준 아님)'),el('p',lastPoint.score!==null?lastPoint.level+' · '+num(lastPoint.score)+'점 · 동일 단계 연속 기록 '+lastPoint.checks+'회':'판단 보류 · '+checkReasons[lastPoint.reason]));
 if(compound.change.reason==='stale-snapshot')out.append(el('p','오래된 분석자료 · 마지막 기록을 현재 상태로 사용하지 않습니다.'));
 const periods=el('details');
 periods.id='orIssuedPeriods';
 periods.append(el('summary','최근 3개월과 겹치는 발령 기록 · 입력 기준 '+r.issuedPeriods.length+'건'));
 periods.append(el('p','입력한 발령 시각부터 마지막 확인 시각까지의 경과일입니다. 범위 이전에 시작한 기간도 전체 길이를 표시합니다. 실제 발령과 현재 지속 여부는 미검증입니다.'));
 if(!r.issuedPeriods.length)periods.append(el('p','발령 이력 미제공 또는 해당 기간 기록 없음 · 관측 간격으로 추정하지 않습니다.'));
 for(const x of r.issuedPeriods.slice().reverse()){
  const block=el('section');
  block.style.overflowWrap='anywhere';
  block.append(el('h4',x.level+' · '+num(x.durationDays)+'일'),el('p','발령 '+x.issuedAt+' · 확인 종료 '+x.through),
   el('p','평가 기준 '+x.assessmentAsOf+' · '+x.method),el('p','이력 기록 '+x.recordedAt+' · 출처 '+x.sourceRef));
  for(const [name,items] of [['근거',x.support],['반대 근거',x.counter]])
   for(const item of items)block.append(el('p',name+' · '+item.indicatorId+' · '+item.note));
  periods.append(block);
 }
 out.append(periods);
 renderRiskHistory(out,r);
 out.append(confidenceEvidenceSection(r,compound));
 const change=compound.change,review=el('section');review.id='orCompoundReview';
 review.append(el('h3','위험 변화·복합 근거 검토 (미검증)'),el('p',change.status==='review-candidate'?'기록 점수 변화 '+num(change.declaredScoreChange)+'점 / '+num(change.elapsedDays)+'일 · 일평균 '+num(change.scoreChangePerCalendarDay)+'점 · 가속도 '+num(change.scoreAccelerationPerCalendarDaySquared)+'점/일²':'비교 보류 · '+({'stale-snapshot':'오래된 분석자료','adjacent-assessment-missing':'인접 평가 누락','method-changed':'평가방법 변경','record-order-unconfirmed':'기록 순서 미확인','late-assessment':'기준시각 이후 기록'}[change.reason]??change.reason)),el('p','복합 검토 후보: '+(compound.compoundReviewCandidate?(compound.supportOverlap.groupCount===1?'같은 근거 묶음 공유 · 중복 제외 후 1개':'해당'):'판단 보류 또는 조건 미충족')+' · 새 관측 지지 분야 '+compound.supportingDomainsWithNewObservations.length+'개 · 원본 그룹 '+compound.sourceGroups.length+'개 (독립 증거 아님)'),el('p','급속 악화 기준 및 실제 위험 해소 미검증 · 실제 알림 발행 없음'));
 const changePeriods=el('details');changePeriods.id='orChangePeriods';
 changePeriods.append(el('summary','점수 변화·상승 속도 비교 기간'));
 if(change.status==='review-candidate'){
  changePeriods.append(el('p','이번 구간 '+change.prior.asOf+' ~ '+change.current.asOf+' · '+num(change.elapsedDays)+'달력일'));
  changePeriods.append(el('p',Number.isFinite(change.previousScoreChangePerCalendarDay)
   ?'직전 구간 '+r.history.at(-3).asOf+' ~ '+change.prior.asOf+' · '+num(change.previousElapsedDays)+'달력일'
   :'직전 구간 비교 보류'));
 }else changePeriods.append(el('p','비교 보류 · 평가 시각 '+change.current.asOf));
 review.append(changePeriods);
 const easing=el('section');easing.id='orEasing';
 easing.append(el('h4','점수 하락과 해제 조건'));
 const e=change.easing;
 if(!e)easing.append(el('p','인접 평가 비교 불가 · 완화 판단 보류'));
 else{
  easing.append(el('p',e.steps?e.start+'부터 '+e.steps+'구간 연속 하락 · '+num(e.spanDays)+'일간 '+num(e.drop)+'점 하락 · '+(e.levelFell?'연구 등급 하락':'연구 등급 유지'):
   e.rebound?'직전 하락 후 점수 재상승':'현재 구간 점수 하락 없음'));
  if(e.conditionChanged)easing.append(el('p','직전 해제 조건 · '+e.previousCondition));
  easing.append(el('p',(e.conditionChanged?'변경된 해제 조건':'직전과 같은 해제 조건')+' · '+e.currentCondition));
 }
 easing.append(el('p','해제 조건 충족 여부 미확인 · 실제 경보 상태 유지'));
 review.append(easing);
 const support=compound.supportOverlap;
 const detail=el('details');detail.id='orSupportOverlap';
 detail.append(el('summary','새 지지 관측의 출처 묶음 '+support.groupCount+'개 · 분야 쌍 '+support.pairs.length+'개'));
 detail.append(el('p','같은 출처나 근거로 이어진 지표는 한 묶음입니다. 묶음이 달라도 독립성은 확인되지 않았습니다.'));
 if(!support.comparable)detail.append(el('p','인접 평가 비교 보류 · 출처 구성만 표시'));
 const relations={same:'출처 묶음 동일',partial:'일부 공유',disjoint:'공유 묶음 없음'};
 const names=new Map(compound.domains.map(d=>[d.id,d.label]));
 for(const pair of support.pairs)detail.append(el('p',names.get(pair.left)+' · '+names.get(pair.right)+' · '+relations[pair.relation]+' ('+pair.shared+'개 공유)'));
 review.append(detail,rapidResearchControl(change));
 for(const row of compound.rows)review.append(el('p',row.label+' · '+(row.supportNote?'지지 '+row.supportNote:'')+' '+(row.counterNote?'반대 '+row.counterNote:'')+' · 관측 변화 '+num(row.rawDelta)+' '+(row.unit??'')+' · 위험방향 미확인'));
 const overlap=compound.overlap,overlapSection=el('details');overlapSection.id='orDomainOverlap';
 overlapSection.append(el('summary','위험분야 동시 발생 연구'),el('p','선언된 지표 가설의 관측 시점 중첩입니다. 위험 악화 확정, 인과 또는 독립 증거가 아닙니다. 미선언·자료 부족 분야는 판단 보류합니다.'));
 if(overlap.status==='not-declared')overlapSection.append(el('p','방향 가설 미제공 · 동시 발생 판단 보류'));
 else{
  const c=overlap.current;
  const v=c.coverage;
  overlapSection.append(el('p','최근 표본: 선언 가설 전체 확인·활성 '+v.completeActive+'/16 · 전체 확인·활성 없음 '+v.completeNoActive+'/16 · 자료 부족·일부 활성 '+v.partialActive+'/16 · 자료 부족·활성 미확인 '+v.incompleteNoActive+'/16 · 미선언 '+v.undeclared+'/16 · 중복 통합 원본 그룹 '+c.sourceGroupCount+'개'),el('p','전체 확인은 해당 분야의 선언 가설만을 뜻하며, 전체 핵심지표 검증이나 실제 위험 판정이 아닙니다.'),table(['분야 A','분야 B','비교 가능 표본','동시 활성','양쪽 새 관측','새 관측·다른 / 비중첩 그룹','최근 연속 표본','관측 시점 간격 (일)'],overlap.pairs.map(x=>[x.leftLabel,x.rightLabel,x.comparableChecks+' / '+x.plannedChecks+' (미확인 '+x.incompleteChecks+')',x.jointActiveChecks+' ('+(x.jointActiveShare===null?'미확인':num(100*x.jointActiveShare)+'%')+')',x.bothFreshChecks,x.bothFreshDistinctGroupChecks+' / '+x.bothFreshDisjointGroupChecks,x.currentConsecutiveJointChecks,num(x.currentObservedSpanDays)])),el('p','비교 가능은 두 분야의 모든 선언 가설이 확인된 표본만 의미합니다. 반복 관측과 공통 출처는 독립 사건으로 계산하지 않습니다. 동시 활성 비율은 비교 가능 표본 내 기술통계이며 확률이 아닙니다. 다른 그룹이 일부 있어도 공통 그룹이 남을 수 있어 비중첩 그룹 건수를 구분합니다. 표본 사이의 연속 상태 및 실제 금융충격은 미검증입니다.'));
  const episodeDetails=el('details');episodeDetails.append(el('summary','과거 동시 활성 관측구간'),el('p','비교 불가 또는 동시 활성 미관측 표본에서 구간을 나눕니다. 관측 사이 실제 지속기간이나 위험 해소 시점은 확인되지 않습니다.'));
  const reasonLabels={'non-joint-observed':'다음 표본에서 동시 활성 미관측','incomplete-check':'다음 표본 자료 부족','open-at-last-check':'마지막 표본까지 관측'};
  for(const p of overlap.pairs){if(!p.jointEpisodeCount)continue;episodeDetails.append(el('h4',p.leftLabel+' · '+p.rightLabel),el('p','관측구간 '+p.jointEpisodeCount+'개 · 최장 관측 간격 '+num(p.longestObservedJointSpanDays)+'일'));for(const e of p.jointEpisodes)episodeDetails.append(el('p',e.firstObservedAt+' ~ '+e.lastObservedAt+' · '+e.checks+'개 표본 · '+num(e.observedSpanDays)+'일 · '+reasonLabels[e.closureReason]+(e.nextCheckAt?' ('+e.nextCheckAt+')':'')));}
  if(!overlap.pairs.some(p=>p.jointEpisodeCount))episodeDetails.append(el('p','동시 활성 관측구간 없음'));overlapSection.append(episodeDetails);
 }
 if(overlap.transitions){
  const box=el('section');box.id='orTransitionNotice';box.setAttribute('role','status');
  const t=overlap.transitions;
  const describe=x=>names.get(x.id)+' ('+x.indicators.join(', ')+')';
  box.append(el('h4','위험 조건 변화 · '+overlap.current.asOf),
   el('p',change.reason==='stale-snapshot'?'과거 기록 · 현재 판단 보류':'검토용 선언 조건 · 실제 경보 미발령'),
   el('p','새로 충족 '+t.entered.length+'개 분야 · 해제 관측 '+t.released.length+'개 분야'));
  if(t.entered.length)box.append(el('p','새로 충족 · '+t.entered.map(describe).join(' / ')+' · 중복 제외 출처 묶음 '+t.sourceGroups+'개'));
  if(t.entered.length>1)box.append(el('p',t.disjointPairs.length?'동시 진입 검토 후보 · '+t.disjointPairs.map(pair=>pair.map(id=>names.get(id)).join(' + ')).join(' / '):'공통 출처 또는 근거 중복 · 복합 판단 보류'));
  if(t.released.length)box.append(el('p','선언 조건 해제 · '+t.released.map(describe).join(' / ')));
  box.append(el('p','직전과 이번 모두 확인된 선언 조건만 비교합니다. 출처 독립성은 미검증이며 일부 조건 해제가 시장 위험 해소를 뜻하지 않습니다.'));
  review.append(box);
 }
 review.append(overlapSection);mountDomainEvidence(review,overlap);
 out.append(review);
 const link=el('a','내 투자현황에서 가상 현금전환 비교');link.href='my-portfolio.html#cashConversion';link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';out.append(el('p','개인 보유 및 평가액은 로그인된 내 투자현황에서만 비교합니다. 위험점수·개인정보는 링크로 전달하지 않습니다.'),link);
 const latest=r.latest,available=latest.indicators.filter(i=>i.status==='available-for-review').length;
 out.append(el('h3','16개 위험분야 · 40개 핵심지표'),el('p','검토 가능한 지표 '+available+'/40 · 실제 위험점수 및 상위 5개 우선순위 미산정. 자료 부족은 정상 아님.'));
 const cr=r.componentReview,component=el('section');component.id='orComponentReview';
 component.append(el('h3','분야별 구성점수 · 연구용 선언값'),el('p','현재 수준 30% · 속도 25% · 가속도 15% · 지속기간 15% · 동시 발생 15%'),el('p','비교 가능 '+cr.comparableCount+'/16 · '+({ 'not-declared':'구성점수 미제공',incomplete:'전체 비교 보류', 'boundary-tie':'5위 경계 동점 · 상위 5개 선정 보류', 'research-ranking':'선언 연구점수 상위 5개 (실제 위험 순위 아님)' }[cr.status])),el('p','실제 위험수준·독립성·표준화 기준·경보 미검증. 자료 부족을 0점으로 처리하지 않습니다.'));
 if(cr.method)component.append(el('p','선언 방법: '+cr.method+' · 기록 '+cr.recordedAt));
 if(cr.topFive.length)component.append(table(['연구 분야 (상세 열기)','선언 가중점수'],cr.topFive.map(d=>{const b=el('button',d.label);b.type='button';b.dataset.riskDetail=d.id;b.onclick=()=>openRiskDomain(d.id);return [b,num(d.researchScore)];})));
 if(cr.comparableCount)mountWatchLists(component,cr);
 if(!sample&&cr.comparableCount===16){mountDomainComparison(component,r);mountRiseHistory(component,r);}
 out.append(component);
 const dr=r.directionReview,direction=el('section');direction.id='orDirectionReview';
 direction.append(el('h3','지표별 방향 가설 및 지속성 연구'),el('p',dr.status==='not-declared'?'방향 가설 미제공 · 판단 보류':'사용자 선언 방향 가설 '+dr.rules.length+'개 · 실제 위험방향/경보 아님'),el('p','서로 다른 새 관측만 집계합니다. 자료 누락, 수정, 과도한 간격은 연속성 판단을 중단합니다. 실제 금융충격 검증 전입니다.'));
 const states={'unknown':'판단 보류','candidate':'연구 후보','active':'연구 조건 지속','released':'연구 조건 해제','not-met':'연구 조건 미충족'};
 const episodeReasons={'exit-observed':'선언 해제 조건 관측','entry-not-confirmed':'지속 조건 충족 전 미충족','checkpoint-gap':'기준시점 간격 초과','observation-gap':'관측일 간격 초과','unavailable-or-incomparable':'자료 부족·비교 불가','revised-or-nonadvancing':'수정·비전진 관측','open-at-last-check':'마지막 표본까지 관측'};
 for(const rule of dr.rules){
  const details=el('details');details.dataset.directionIndicator=rule.indicatorId;const ep=rule.episodeReview;
  details.append(el('summary',rule.label+' · '+states[rule.current.state]),el('p','가설: '+(rule.orientation==='high'?'높은 값':'낮은 값')+' 위험 방향 후보 · '+rule.rationale),el('p','비교 '+(rule.baseline==='pooled'?'전체 과거':'동일 월')+' · 진입 '+rule.enterPercentile+' / 해제 '+rule.exitPercentile+' · 새 관측 '+rule.minObservations+'개 · 최대 간격 '+rule.maxGapDays+'일'),table(['기준시점','관측일','방향 백분위','새 관측 수','연구 상태','연속성 중단 사유'],rule.points.map(p=>[p.asOf,p.observationDate??'미확인',num(p.orientedPercentile),p.distinctObservationCount,states[p.state],p.continuityBreak?episodeReasons[p.continuityBreak]:'—'])));
  const summary=el('section');summary.dataset.directionEpisodes=rule.indicatorId;summary.append(el('h4','지표 조건의 지속·해제·재진입 기록'),el('p','활성 진입 '+ep.activatedCount+'회 · 선언 해제 '+ep.observedReleaseCount+'회 · 해제 후 재진입 '+ep.reentryAfterObservedReleaseCount+'회'),el('p','지속 충족 전 미충족 '+ep.entryNotConfirmedCount+'회 · 자료상 중단 '+ep.interruptedCount+'회'),el('p','해제는 선언 조건을 새 관측으로 확인한 경우만 집계합니다. 자료 누락·수정·간격 초과는 해제가 아닙니다. 재진입은 중단 없이 관측한 선언 해제 이후만 집계하며 실제 위험 해소·재발 또는 연속 지속기간을 뜻하지 않습니다.'));
  if(ep.episodes.length)summary.append(table(['후보 첫 기준 / 마지막 기준','활성 진입 기준','새 관측 / 기준 표본','표본 간격 (일)','종료 구분 / 다음 기준','직전 선언 해제 기준'],ep.episodes.map(e=>[e.firstObservedAt+' / '+e.lastObservedAt,e.activatedAt??'미충족',e.distinctObservations+' / '+e.checks,num(e.observedSpanDays),episodeReasons[e.closureReason]+(e.nextCheckAt?' / '+e.nextCheckAt:''),e.previousReleaseAt??'해당 없음 또는 미확인'])));
  else summary.append(el('p','선언 진입 후보 관측 없음 · 정상 판정 아님'));
  details.append(summary);direction.append(details);
 }
 out.append(direction);
 const label=el('label','16개 분야 표시 순서');label.htmlFor='orDomainOrder';const sort=el('select');sort.id='orDomainOrder';for(const [value,title] of [['registry','기본 분야 순서'],['coverage','검토 가능 비율 높은 순'],['stale','지연 지표 많은 순'],['declared-score','선언 연구점수 높은 순 (미확인 마지막)']])sort.append(new Option(title,value));const hint=el('p','표시 순서만 변경합니다. 선언 점수가 없거나 비교 불가능한 분야는 미확인으로 유지되며 실제 위험 순위가 아닙니다.');hint.id='orDomainOrderHint';sort.setAttribute('aria-describedby',hint.id);out.append(label,sort,hint);
 const list=el('div');list.id='orDomains';
 for(const d of latest.domains){const section=el('details');section.dataset.riskDomain=d.id;section.append(el('summary',d.label+' · 검토 '+d.availableForReview+'/'+d.expected+' · 지연 '+d.stale+' · 판단 보류'));
 const cd=cr.domains.find(x=>x.id===d.id);if(cd?.components){section.append(el('p','선언 가중점수 '+num(cd.researchScore)+' · 연구 등급 '+researchRiskLevel(cd.researchScore)+' · '+({ 'component-missing':'구성값 누락', 'indicator-unavailable':'지표 자료 부족', 'evidence-missing':'지지/반대 근거 부족', 'evidence-unavailable':'근거 미가용', 'history-incomplete':'변화 이력 부족' }[cd.reason]??'연구 검토 가능')),table(['수준','속도','가속도','지속기간','동시 발생'],[[...['level','speed','acceleration','duration','cooccurrence'].map(k=>num(cd.components[k]))]]));for(const [label,refs] of [['지지',cd.support],['반대',cd.counter]])for(const e of refs)section.append(el('p',label+' · '+e.indicatorId+' · '+e.note));}
 const inds=latest.indicators.filter(i=>i.domainId===d.id);
 section.append(table(['지표','자료 상태','관측값','관측일 / 공개일','변화 / 일평균 변화','비교 관측일 (시작 ~ 종료)','가속도 (단위/일²)','같은 변화 지속','출처'],inds.map(i=>[i.label,indicatorStatus[i.status]??i.status,num(i.latest?.value)+(i.unit?' '+i.unit:''),(i.latestObservationDate??'미확인')+' / '+(i.latest?.availableAt??'미확인'),num(i.change)+' / '+num(i.changePerCalendarDay),Number.isFinite(i.change)&&i.prior&&i.latest?i.prior.observationDate+' ~ '+i.latest.observationDate:'비교 보류',num(i.accelerationPerCalendarDaySquared),i.streakCalendarDays===null?'미확인':i.streakCalendarDays+'달력일 · '+i.streakObservations+'관측',i.sourceId??i.source])));
 section.append(indicatorChart(d,r.indicatorHistory.filter(i=>i.domainId===d.id),sample));
 const related=el('p','공동 연구 관련 자료 (합성 체험, 실제 서버 미연결)');section.append(related);attachSharedLookup(related,'08',{ticker:r.ticker,riskDomainId:d.id,riskAsOf:r.asOf,triggerId:'orShared-'+d.id});
 section.append(el('h4','과거 관측 분포 비교 (현재 관측값 제외)'),el('p','2000년 이후 해당 기준시점 가용 원자료 · 동일 출처/단위 · 등록 발표주기 기준. 백분위는 위험확률이 아닙니다. 전체 과거 표본은 관측일 단위이며 자료 달력 및 계절조정 미검증.'));
 const distributionRows=[];
 for(const i of inds){const h=i.historicalDistribution;
  for(const [label,v] of [['전체 과거',h?.pooled],['동일 달',h?.sameCalendarMonth],['동일 분기',h?.sameCalendarQuarter]]){if(!v){if(label==='전체 과거')distributionRows.push([i.label,label,'미확인','미확인','미확인','미확인','미확인']);continue;}
   const state=({'known-unusable':'가용 결측/충돌','insufficient-sample':'표본 부족','constant-baseline':'표준편차 0','numeric-overflow':'수치 검토','ambiguous-period':'동일 기간 복수 관측일','descriptive':'연구 비교 가능'})[v.status]??v.status;
   distributionRows.push([i.label,label,v.numericCount+'/'+v.expectedKnownCount+' (최소 '+v.minCount+')',v.firstDate&&v.lastDate?v.firstDate+' ~ '+v.lastDate:'미확인',num(v.percentile),num(v.sampleStdDev)+' / '+num(v.zScore),state]);
  }
 }
 section.append(table(['지표','비교 범위','표본','과거 기간','백분위','표준편차 / z값','상태'],distributionRows));
 if(inds.some(i=>i.historicalDistribution?.sameCalendarQuarter)){
  section.append(el('p','동일 분기는 관측일 기준으로 과거 같은 달력 분기를 비교합니다. 같은 달 표본과 중복될 수 있어 합산하지 않습니다. 한 분기에 관측일이 여럿이면 해당 계절 비교를 보류합니다.'));
 }
 const coverageRows=inds.flatMap(i=>{const c=i.historicalDistribution?.periodCoverage;return c?[[i.label,c.basis==='calendar-quarter'?'분기':'월',c.spanPeriods,c.singleNumericPeriods,c.unusablePeriods,c.multipleDatePeriods,c.absentPeriods,c.currentPeriodEarlierDates]]:[];});
 if(coverageRows.length){section.append(el('p','최초 가용 관측기간부터 현재 관측기간 직전까지의 달력 구간 점검입니다. 미제공은 공식 발표 누락을 의미하지 않습니다.'),table(['지표','달력 단위','기간 수','단일 수치','단일 사용 불가','복수 관측일','미제공','현재 기간 이전 관측일'],coverageRows));}
 section.append(el('p','원자료 변화 방향·달력일 기준 속도/가속도만 표시합니다. 결측·충돌 시 비교 보류, 위험 악화·완화 방향이나 인과관계를 판정하지 않습니다.'));list.append(section);}
 out.append(list);
 sort.onchange=()=>{const sections=new Map([...list.children].map(x=>[x.dataset.riskDomain,x]));for(const d of orderRiskDomains(latest.domains,cr.domains,sort.value))list.append(sections.get(d.id));};
}
$('orSample').onclick=()=>{reset();$('orConsent').checked=false;$('orFile').value='';try{const p=sampleOverviewRisk(),asOf=new Date().toISOString();
 p.issuedPeriods=[{assessmentAsOf:p.assessments[1].asOf,issuedAt:'2024-02-03T00:00:00Z',through:'2024-02-06T00:00:00Z',recordedAt:'2024-02-06T01:00:00Z',sourceRef:'가상 발령 예시'}];
 render(reviewOverviewRisk(p,{consent:true,now:asOf}),true,reviewCompoundRiskCandidate(p,{consent:true,asOf}));}catch{reset('가상 자료 검증 실패');}};
$('orClear').onclick=()=>{reset();$('orConsent').checked=false;$('orFile').value='';};
$('orConsent').onchange=()=>{reset();if(!$('orConsent').checked)$('orFile').value='';};
$('orFile').onchange=()=>reset('자료 변경 · 검토 실행 필요');
$('orRun').onclick=async()=>{reset('자료 확인 중');const token=generation;try{const f=$('orFile').files[0];if(!$('orConsent').checked||!f||f.size>MAX_RISK_REVIEW_BYTES)throw Error();const p=JSON.parse(await f.text());if(token!==generation||!$('orConsent').checked)return;const asOf=new Date().toISOString();render(reviewOverviewRisk(p,{consent:true,now:asOf}),false,reviewCompoundRiskCandidate(p,{consent:true,asOf}));}catch{if(token===generation)reset('자료 검증 실패 · 형식, 이용권한, 근거 연결 확인');}};

// A separate local dual-index review does not modify either individual risk view.
let pairEpoch=0;
const pairStatus=$('orPairStatus'),pairOut=$('orPairOutput'),pairConsent=$('orPairConsent'),pairFiles=$('orPairFiles'),pairRun=$('orPairRun');
function clearPair(message='지수별 자료 미연결'){++pairEpoch;pairOut.replaceChildren();pairStatus.textContent=message;pairFiles.disabled=!pairConsent.checked;pairRun.disabled=!pairConsent.checked||pairFiles.files.length!==2;}
function resetPair(){pairConsent.checked=false;pairFiles.value='';clearPair();}
pairConsent.onchange=()=>{pairFiles.value='';clearPair();};pairFiles.onchange=()=>clearPair('자료 변경 · 검토 실행 필요');
$('orPairClear').onclick=resetPair;
$('orClear').addEventListener('click',resetPair);
function appendPairHistory(root,history){
 const block=el('details'),c=history.counts;
 block.id='orPairHistory';block.style.overflowWrap='anywhere';
 block.append(el('summary','최근 3개월 · 두 지수의 점수 변화 대조 '+history.compared+'구간'));
 block.append(el('p','두 파일의 기준시각과 직전 시각이 각각 일치하고 평가 방법이 같은 구간만 비교합니다. 입력 점수의 변화이며 실제 위험 발령이나 독립적인 두 근거를 뜻하지 않습니다.'));
 block.append(el('p','동반 상승 '+c.up+' · 동반 하락 '+c.down+' · 반대 방향 '+c.opposite+' · 양쪽 동일 점수 유지 '+c.flat+' · 한쪽 유지 '+c['one-flat']));
 const reasons={unmatched:'한쪽 시점 없음',late:'기준시각 이후 기록',missing:'평가 누락','different-method':'지수 간 평가 방법 다름',first:'첫 비교 기준','different-start':'직전 시각 불일치','changed-method':'평가 방법 변경','prior-unavailable':'직전 평가 확인 불가'};
 const names={up:'동반 상승',down:'동반 하락',opposite:'반대 방향',flat:'양쪽 유지','one-flat':'한쪽 유지'};
 const point=p=>!p?'시점 없음':p.delayed?'사후 기록':p.score===null?'미확인':num(p.score)+'점 · '+p.level;
 const delta=x=>(x>0?'+':'')+num(x)+'점';
 for(const r of [...history.rows].reverse()){
  const d=el('details'),v=r.change;
  d.dataset.riskPairAt=r.asOf;
  d.append(el('summary',r.asOf+' · '+(v?names[v.direction]:reasons[r.reason])));
  if(v)d.append(el('p','비교 시작 '+v.from));
  d.append(el('p','나스닥100 · '+point(r.ndx)+(v?' · '+delta(v.ndx):'')),
   el('p','S&P500 · '+point(r.spx)+(v?' · '+delta(v.spx):'')));
  block.append(d);
 }
 root.append(block);
}
function appendPairDomains(root,pair){
 const box=el('section'),list=el('div'),sort=el('select');
 box.id='orPairDomains';sort.id='orPairSort';sort.setAttribute('aria-label','두 지수 근거 대조 순서');
 for(const [key,label] of [['conflicts','수치 불일치 우선'],['opposite','최신값 일치·증감 방향 차이 우선'],['changedBasis','증감 근거 차이·부족 우선'],['missing','자료 부족 우선'],['registry','분야 번호순']])sort.append(new Option(label,key));
 if(!pair.aligned){sort.value='registry';sort.disabled=true;}
 const labels={shared:'같은 식별·수치 일치',conflict:'같은 식별·수치 불일치',distinct:'출처·단위 또는 관측 정보 다름',missing:'자료 부족',unaligned:'기준시각 차이로 대조 보류'};
 function describe(v){
  if(v.value===null)return indicatorStatus[v.status]??'미확인';
  const direction={increasing:'증가',decreasing:'감소',unchanged:'보합'};
  const summary=String(v.value)+' '+v.unit+' · '+v.date+' · '+v.source+' · '+v.version+' · 발표 '+v.publishedAt+' · 가용 '+v.availableAt+' · '+v.evidence;
  const prior=v.prior;
  return summary+(prior?' · 직전 '+prior.value+' '+v.unit+' · '+prior.date+' · '+prior.version+' · 발표 '+prior.publishedAt+' · 가용 '+prior.availableAt+' · '+prior.evidence+' · '+(direction[v.direction]??'방향 미확인'):' · 직전값 미확보');
 }
 function basis(i){
  const reasons={'same-inputs':'두 시점 근거 일치','missing-prior':'직전값 또는 방향 미확인','latest-metadata':'최신 발표시각 또는 근거 다름','prior-date':'직전 관측일 다름','prior-version':'직전 자료 버전 다름','prior-metadata':'직전 발표·가용시각 또는 근거 다름','prior-conflict':'같은 직전 자료의 수치 불일치'};
  if(i.state!=='shared')return labels[i.state]+' · 방향 대조 보류';
  return labels[i.state]+' · '+reasons[i.change.status]+' · '+(i.change.agree===null?'방향 대조 보류':i.change.agree?'증감 방향 일치':'증감 방향 다름');
 }
 const sections=pair.domainEvidence.map(d=>{
  const item=el('details');item.dataset.pairDomain=d.id;
  const status=pair.aligned?'수치 불일치 '+d.conflicts+' · 정보 다름 '+d.distinct+' · 자료 부족 '+d.missing+' · 최신값 일치 '+d.shared+' · 그중 증감 방향 다름 '+d.opposite+' · 근거 차이·부족 '+d.changedBasis:'기준시각 불일치';
  item.append(el('summary',d.label+' · '+status),
   table(['지표','나스닥100','S&P500','관측 대조'],d.rows.map(i=>[i.label,describe(i.ndx),describe(i.spx),basis(i)])));
  return {d,item};
 });
 function order(){
  const key=sort.value;
  const ordered=[...sections].sort((a,b)=>(key==='registry'?0:b.d[key]-a.d[key])||a.d.id.localeCompare(b.d.id));
  list.replaceChildren(...ordered.map(x=>x.item));
 }
 sort.onchange=order;order();
 box.append(el('h4','16개 분야별 근거 대조'),el('p','최신 관측의 식별 정보와 수치가 일치할 때만 직전값과 증감 방향을 대조합니다. 증가는 지표 수치의 변화이며 위험 악화 여부는 미확정입니다.'),el('p','자료 상태에 따른 순서입니다. 수치가 다르면 해당 원자료를 확인하세요. 관측 정보가 달라도 독립된 근거로 단정할 수 없습니다.'),sort,list);
 root.append(box);
}
pairRun.onclick=async()=>{clearPair('자료 확인 중');const token=pairEpoch;try{
 const files=[...pairFiles.files];if(!pairConsent.checked||files.length!==2||files.some(f=>f.size>MAX_RISK_REVIEW_BYTES))throw Error('지수별 두 파일 및 이용조건 확인');
 pairRun.disabled=true;const packets=await Promise.all(files.map(async f=>JSON.parse(await f.text())));if(token!==pairEpoch||!pairConsent.checked)return;
 const r=reviewIndexRiskPair(packets,{consent:true,now:new Date().toISOString()});
 pairStatus.textContent=r.aligned?'동일 기준시각 · 지수별 독립 연구 검토':'기준시각 불일치 · 개별 기록만 표시, 동일시점 비교 보류';
 for(const x of r.reviews){const box=el('section');box.dataset.orPairTicker=x.ticker;const cr=x.componentReview,cf=x.confidenceEvidence;
  box.append(el('h4',MARKET_INDEX_NAMES[x.ticker]),el('p','기준시각 '+x.asOf+' · 실제 위험수준 판단 보류'),el('p','선언 연구평가 '+(x.reviewPoints.at(-1).delayed?'판단 보류 · 기준시각 이후 기록':x.current.assessment?num(x.current.score)+'점 · '+x.current.level:'미확인')+' · 독립 검증 전'),el('p','검토 가능 지표 '+cf.states['available-for-review']+'/'+cf.indicatorCount+' · 완비 분야 '+cf.domains.complete+'/'+cf.domains.total+' · 구성점수 비교 가능 '+cr.comparableCount+'/16 · 판단 신뢰도 미검증'));
  if(cr.topFive.length)box.append(table(['선언 연구점수 상위 분야','연구점수'],cr.topFive.map(d=>[d.label,num(d.researchScore)])));
  else box.append(el('p',cr.boundaryTie?'5위 경계 동점 · 상위 5개 선정 보류':'구성점수 및 근거 부족 · 상위 5개 선정 보류'));
  pairOut.append(box);
 }
 if(r.aligned)pairOut.append(el('p','일치하는 선언 관측 식별 '+r.shared.length+'건 · 독립 증거로 합산하지 않음 · 동일 식별에 수치 불일치 '+r.shared.filter(x=>!x.valuesAgree).length+'건'));
 if(r.shared.length){const d=el('details');d.append(el('summary','동일 선언 관측 대조'),table(['지표','출처 ID','관측일','자료 버전','선언값 대조'],r.shared.map(x=>[x.label,x.sourceId,x.observationDate,x.versionId,x.valuesAgree?'일치 선언 · 독립성 미검증':'불일치 · 원자료 재검토'])));pairOut.append(d);}
 if(r.pairedHistory)appendPairHistory(pairOut,r.pairedHistory);
 appendPairDomains(pairOut,r);
 pairOut.append(el('p','지수별 독립 검토이며 공통 점수·순위·발령·실제 위험·신뢰도 산정 없음.'));
 }catch(e){if(token===pairEpoch)clearPair('검토 보류: '+e.message);}finally{if(token===pairEpoch)pairRun.disabled=!pairConsent.checked||pairFiles.files.length!==2;}};
resetPair();

function mountDomainComparison(root,current){
 const box=el('details');box.id='orDomainChanges';
 const label=el('label','이전 위험평가 JSON '),file=el('input');
 file.type='file';file.accept='.json,application/json';file.style.maxWidth='100%';label.append(file);
 const clear=el('button','이전 자료 지우기');clear.type='button';
 const status=el('p');status.setAttribute('role','status');
 const result=el('div');result.id='orDomainChangeRows';
 box.append(el('summary','이전 기록과 상위 5개 분야 변화 비교'),
  el('p','같은 지수와 산정 방법으로 기록한 자료를 선택하세요. 두 시점의 선언값 차이만 비교하며 실제 경보로 사용하지 않습니다.'),label,clear,status,result);
 root.append(box);
 let seq=0;
 clear.onclick=()=>{seq++;file.value='';result.replaceChildren();status.textContent='';};
 const names={level:'현재 수준',speed:'변화 속도',acceleration:'가속도',duration:'지속기간',cooccurrence:'동시 발생'};
 const reasons={ticker:'지수 불일치',order:'현재보다 앞선 기준시각 필요',method:'산정 방법 누락 또는 불일치',late:'이전 자료가 현재 기준시각 전에 기록되지 않음',coverage:'16개 분야 근거 부족',source:'지표 출처 또는 단위 불일치',conflict:'같은 관측일·버전의 지표 근거 충돌',regression:'지표의 최신 관측일이 이전보다 오래됨'};
 const membership={entered:'진입',left:'이탈',retained:'유지',outside:'상위 5개 밖',withheld:'선정 보류'};
 const change=v=>Math.abs(v)<1e-9?'변화 없음':num(Math.abs(v))+'점 '+(v>0?'상승':'하락');
 file.onchange=async()=>{
  const request=++seq;
  result.replaceChildren();status.textContent='';
  const f=file.files[0];if(!f)return;
  const active=()=>request===seq&&box.isConnected&&$('orConsent').checked;
  try{
   if(f.size>MAX_RISK_REVIEW_BYTES)throw Error();
   const raw=await f.text();if(!active())return;
   const prior=reviewOverviewRisk(JSON.parse(raw),{consent:true,now:new Date().toISOString()});
   const x=compareDomainDeclarations(prior,current);
   if(x.reason){status.textContent='비교 보류 · '+reasons[x.reason];return;}
   status.textContent=x.from+' → '+x.to+' · 이전 기록 '+x.previousRecordedAt+(x.delayed?' · 시차가 있는 기록 포함':' · 두 기록 모두 기준시각 일치');
   const members=key=>x.rows.filter(d=>d.membership===key).map(d=>d.label).join(', ')||'없음';
   if(x.tie)result.append(el('p','5위 경계 동점 · 두 시점의 상위 5개 진입·이탈 판정 보류'));
   else for(const key of ['entered','left','retained'])result.append(el('p',membership[key]+' · '+members(key)));
   result.append(el('p','현재 연구점수 순서입니다. 동점은 같은 순위이며 세부 항목은 가중치 적용 후 점수 차이입니다.'));
   const sameScore=x.rows.filter(d=>d.rankOnly);
   result.append(el('p','자체 점수 변화 없이 순위가 바뀐 분야 '+sameScore.length+'개'+(sameScore.length?' · '+sameScore.map(d=>d.label).join(', '):'')));
   const role={support:'지지',counter:'반대',both:'지지·반대',unused:'직접 인용 없음'};
   const state={'new-date':'새 관측일','previously-available':'이전 기준시각에도 가용했던 관측일',revision:'같은 관측일의 다른 버전',same:'같은 관측일·버전'};
   const stamp=x=>x.date+' ('+x.version+' · 가용 '+x.availableAt+')';
   for(const d of x.rows){
    const card=el('details');card.dataset.changeDomain=d.id;card.style.overflowWrap='anywhere';
    card.append(el('summary',d.label+' · '+membership[d.membership]+' · '+d.first+'위 → '+d.last+'위 · '+change(d.delta)),
     el('p','선언 가중점수 '+num(d.before)+' → '+num(d.after)));
    for(const c of d.components)card.append(el('p',names[c.key]+' '+c.weight+'% · '+num(c.before)+' → '+num(c.after)+' · '+change(c.delta)));
    if(d.rankOnly)card.append(el('p','자체 점수는 동일합니다. 순위 이동만으로 위험의 악화나 완화를 판단할 수 없습니다.'));
    const proof=el('details');proof.dataset.rankEvidence=d.id;
    const count=key=>d.evidence.filter(i=>i.status===key).length;
    proof.append(el('summary','지표 '+d.evidence.length+'개 · 새 관측일 '+count('new-date')+' · 같은 관측일의 다른 버전 '+count('revision')+' · 이전에도 가용 '+count('previously-available')+' · 동일 '+count('same')));
    proof.append(el('p','두 기록의 최신·직전 관측과 인용 구분입니다. 지지와 반대에 함께 쓰인 지표도 한 번만 셉니다.'));
    for(const i of d.evidence){
     proof.append(el('p',i.label+' · '+state[i.status]+' · '+role[i.fromRole]+' → '+role[i.toRole]),
      el('p',stamp(i.before)+' → '+stamp(i.after)));
     if(i.baseline!=='same')proof.append(el('p',(i.baseline==='revision'?'직전값 버전 변경':'직전 관측일 변경')+' · '+stamp(i.priorBefore)+' → '+stamp(i.priorAfter)));
    }
    card.append(proof);
    result.append(card);
   }
  }catch{if(active()){result.replaceChildren();status.textContent='이전 자료의 형식과 근거를 확인하세요.';}}
 };
}

import {currentDomainEvidence} from '../analysis/phase2-long-domain-persistence.mjs';
function mountDomainEvidence(root,overlap){
 const rows=currentDomainEvidence(overlap);
 if(!rows.length)return;
 const section=el('details');section.id='orDomainEvidence';
 section.append(el('summary','누적 관측기간과 함께 활성화된 분야'),
  el('p','마지막 기록을 기준으로 선언한 모든 조건을 검토할 수 있고 하나 이상 활성인 구간입니다. 새 관측이 있는 점검이 2회 이상인 분야를 첫·마지막 새 관측 점검 간격순으로 표시합니다. 변동성 분야는 제외하며, 표본 사이의 연속 지속과 인과관계는 미확인입니다.'));
 for(const r of rows){
  const d=el('details');d.dataset.activeDomain=r.domainId;
  const status=r.priorityEligible?'새 관측 점검 간격 '+num(r.current.freshSpanDays)+'일':r.current?'새 관측 점검 2회 미만':r.state==='incomplete'?'자료 부족':'마지막 점검에서 활성 없음';
  d.append(el('summary',r.label+' · '+status),el('p','전체 '+r.plannedChecks+'회 · 비교 가능 '+r.comparableChecks+'회 · 그중 활성 '+r.activeCompleteChecks+'회 · 자료 부족 '+r.incompleteChecks+'회'));
  if(r.current){
   d.append(el('p',r.current.firstObservedAt+' → '+r.current.lastObservedAt+' · 현재 구간 '+r.current.checks+'회 · 새 관측 점검 '+r.current.freshChecks+'회 · 최대 점검 간격 '+(r.maxGapDays===null?'비교 불가':num(r.maxGapDays)+'일')),
    el('p','모든 점검에서 활성인 지표 · '+(r.throughout.join(', ')||'없음 · 활성 지표 구성 변경')),
    table(['점검시각','활성 지표','새 관측이 있는 활성 지표'],r.trace.map(p=>[p.asOf,p.active.join(', '),p.fresh.join(', ')||'없음'])));
   if(r.peers.length)d.append(el('h5','마지막 활성 구간의 타 분야 비교'),
    el('p','양쪽 모두 새 관측이 있어도 같은 출처일 수 있습니다. 독립 증거로 합산하지 않습니다.'),
    table(['분야','동시 활성 / 비교 가능','양쪽 새 관측 동시 활성','자료 부족'],r.peers.map(p=>[p.label,p.eligible?p.joint+' / '+p.eligible:'비교 보류',p.eligible?String(p.fresh):'미확인',String(p.unknown)])));
  }
  section.append(d);
 }
 root.append(section);
}

function mountRiseHistory(root,current){
 const box=el('details'),label=el('label','이전 기록 2~30개 선택'),input=el('input');
 box.id='orRiseHistory';input.type='file';input.accept='.json';input.multiple=true;label.append(input);
 const status=el('p'),out=el('div'),clear=el('button','누적 비교 지우기');
 clear.type='button';status.setAttribute('role','status');
 box.append(el('summary','분야별 연구점수 상승 기간과 속도'),
  el('p','현재 자료와 같은 지수·방법의 이전 파일을 한 번에 선택하세요. 기준시각에 기록된 16개 분야가 모두 필요합니다. 파일당 2MB, 합계 12MB까지 가능합니다.'),
  label,clear,status,out);root.append(box);
 const reasons={count:'이전 기록 2~30개 필요',order:'기준시각 중복 또는 현재 이후 기록',coverage:'16개 분야 근거 부족',
  method:'산정 방법 불일치',ticker:'지수 불일치',delayed:'기준시각 이후 기록',source:'출처 또는 단위 불일치',
  regression:'관측일 역행',conflict:'동일 관측·버전의 근거 충돌'};
 let seq=0;
 const reset=()=>{seq++;out.replaceChildren();status.textContent='';};
 clear.onclick=()=>{reset();input.value='';};
 input.onchange=async()=>{
  reset();const token=seq,files=[...input.files];
  const active=()=>seq===token&&box.isConnected&&$('orConsent').checked;
  if(!files.length)return;
  if(files.length<2||files.length>30){status.textContent=reasons.count;return;}
  if(files.some(f=>f.size>MAX_RISK_REVIEW_BYTES)||files.reduce((s,f)=>s+f.size,0)>12000000){
   status.textContent='파일 크기 제한 초과';return;
  }
  const prior=[],now=new Date().toISOString();
  try{
   for(const f of files){
    const raw=await f.text();if(!active())return;
    prior.push(reviewOverviewRisk(JSON.parse(raw),{consent:true,now}));
   }
   const x=domainRiseHistory(prior,current);
   if(x.reason){status.textContent=['누적 비교 보류',reasons[x.reason],x.from,x.to].filter(Boolean).join(' · ');return;}
   status.textContent=x.from+' → '+x.to+' · '+(files.length+1)+'개 시점';
   out.append(el('p','최근까지 연이어 점수가 오른 기간이 긴 순서입니다. 선택한 시점 사이의 미입력 변화는 알 수 없습니다. 실제 위험 순위나 급락 확률이 아닙니다.'),
    el('p','마지막 구간 상승 '+x.rows.filter(d=>d.count).length+'개 분야 · 동반 상승은 같은 구간에 점수가 오른 횟수이며 인과관계를 뜻하지 않습니다.'));
   for(const d of x.rows){
    const card=el('details');card.dataset.riseDomain=d.id;
    card.append(el('summary',d.label+' · '+(d.count?d.count+'구간 상승 · '+num(d.days)+'일 · 평균 '+num(d.rate)+'점/일':'최근 상승 없음')));
    if(d.count){
     card.append(el('p',d.start+'부터 총 '+num(d.gain)+'점 상승 · 새 관측일이 확인되지 않은 구간 '+d.withoutNewDates+'개'),
      el('p','상승 구간 중 동반 상승 · '+(d.peers.map(p=>p.label+' '+p.times+'/'+d.count+'회').join(', ')||'없음')));
    }
    for(const t of d.intervals)card.append(el('p',t.from+' → '+t.to+' · '+num(t.before)+' → '+num(t.after)+'점 · '+num(t.rate)+'점/일 · 새 관측일 지표 '+t.newDates+'개'));
    out.append(card);
   }
  }catch{if(active()){out.replaceChildren();status.textContent='누적 비교 보류 · 이전 파일 규격과 근거를 확인하세요.';}}
 };
}

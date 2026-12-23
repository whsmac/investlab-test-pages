import {mountRevisionReason} from './phase2-institution-premises-panel.mjs';
import {calendarRangeRows,mountEventRange} from './phase2-event-range-chart.mjs';
import {mountHistoricalEventOverlay,drawHistoricalEventMarkers} from './historical-event-overlay.mjs';
import {mountExpandedCandidateHistoryOverlay,renderExternalCandidateList,showExpandedCandidatePopup,closeExpandedCandidatePopup} from './expanded-candidate-history-overlay.mjs';
import {loadInstitutionDisplayPreference,saveInstitutionDisplayPreference,clearInstitutionDisplayPreference} from './institution-display-preference.mjs';
import {buildInstitutionTargetTimeline,targetStatementHistory} from '../analysis/phase2-institution-target-timeline.mjs';
const $=id=>document.getElementById(id),colors=['#80b6ff','#f3bc68','#74d5b4','#d6a0ff','#ff8e98','#a6d66e','#f4a7d3','#62cbd9'];
const line=(root,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;root.append(e);return e;};
const svg=(tag,attrs={},text)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!==undefined)e.textContent=text;return e;};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
const ms=d=>Date.parse(d+'T00:00:00Z');
// Preserve supplied numeric precision, distinct from rounded axis and change labels.
const originalValue=p=>(p.value===null?'단일 목표 미제공':String(p.value))+(p.targetLow===undefined?'':' (원발표 범위 '+p.targetLow+' ~ '+p.targetHigh+')');
const targetLabel=p=>p.target+' ('+({day:'일',month:'월',year:'연'}[p.precision])+' 단위)';
let selected=null,selectionTicker=null,last=null,preferenceStatus='',eventOverlay=null,timelineEvents=[],refreshWindowMarkers=null,publicationEventContext=null;
let expandedOverlay=null,expandedEpoch=0,expandedProject=null,refreshExpandedWindowMarkers=null;
function clearExpandedDisplay(){++expandedEpoch;expandedProject=null;closeExpandedCandidatePopup();const root=$('itExpandedContext');if(root){root.replaceChildren();root.hidden=true;}refreshExpandedWindowMarkers?.();publicationEventContext?.onExpandedChange?.(null);}
export function clearInstitutionExpandedReferences(){clearExpandedDisplay();expandedOverlay?.clear();}
async function syncExpandedContext(){
 clearExpandedDisplay();const token=expandedEpoch,context=publicationEventContext,r=last?.result;
 if(!expandedOverlay||!context&&!r)return;
 const ticker=context?.ticker??r.ticker,cutoff=context?.cutoff??new Date(ms(r.today)-86400000).toISOString().slice(0,10);
 const full=(context?.expandedRows??last?.opts.observations??[]).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const scope=context?.rows??r.observed.map(p=>({date:p.date,close:p.value}));
 try{const result=await expandedOverlay.externalReview(ticker,full,cutoff,scope);
  if(token!==expandedEpoch||context!==publicationEventContext||r!==last?.result)return;
  expandedProject=result.project??null;renderExternalCandidateList($('itExpandedContext'),result,{label:'기관 비교용 관측 입력'});
  refreshExpandedWindowMarkers?.();context?.onExpandedChange?.(expandedProject);
 }catch(e){if(token===expandedEpoch)renderExternalCandidateList($('itExpandedContext'),{status:'error',events:[],total:0});}
}
function syncTimelineEvents(r){timelineEvents=r&&eventOverlay?eventOverlay.review(r.ticker,r.observed.map(p=>({date:p.date,close:p.value})),new Date(ms(r.today)-86400000).toISOString().slice(0,10)):[];if(!r&&eventOverlay)eventOverlay.review('NDX',[],null);refreshWindowMarkers?.();}
function syncPublicationEvents(){if(!publicationEventContext)return;const {ticker,rows,cutoff,onChange}=publicationEventContext;onChange(eventOverlay.review(ticker,rows,cutoff),(e,group)=>eventOverlay.select(e,group));}
function ensureEventOverlay(){if(eventOverlay)return;eventOverlay=mountHistoricalEventOverlay($('itEventOverlay'),()=>{if(last?.result)syncTimelineEvents(last.result);else syncPublicationEvents();});const root=line($('itEventOverlay').parentNode,'div');root.id='itExpandedOverlay';root.hidden=true;$('itEventOverlay').after(root);expandedOverlay=mountExpandedCandidateHistoryOverlay(root,syncExpandedContext,{idPrefix:'it',externalOnly:true});const context=line(root,'div');context.id='itExpandedContext';context.hidden=true;}
export function configureInstitutionPublicationEvents({ticker,rows,cutoff,onChange,expandedRows,onExpandedChange}){ensureEventOverlay();publicationEventContext={ticker,rows,cutoff,onChange,expandedRows,onExpandedChange};$('itEventOverlay').hidden=false;$('itExpandedOverlay').hidden=false;$('itEventScopeNote').textContent='발표 이력: 지수 관측일과 같은 날짜의 사건만 별도 날짜 영역에 표시. 사건 시각, 발표 선후, 인과관계 미확인.';syncPublicationEvents();syncExpandedContext();}
export function clearInstitutionTimeline({preserveSelection=false}={}){clearExpandedDisplay();if(!preserveSelection){selected=null;selectionTicker=null;preferenceStatus='';}last=null;publicationEventContext=null;refreshWindowMarkers=null;refreshExpandedWindowMarkers=null;syncTimelineEvents(null);$('itEventOverlay').hidden=true;if($('itExpandedOverlay'))$('itExpandedOverlay').hidden=true;delete $('itDetail').dataset.itDetailId;$('itTimeline').hidden=true;for(const id of ['itGroups','itChart','itRows','itDetail','itStatus'])$(id).replaceChildren();}
function showDetail(p){
 last?.onDetail?.(p);
 for(const node of $('itChart').querySelectorAll('[data-it-target]'))node.setAttribute('aria-pressed',String(node.dataset.itTarget===p.id));
 for(const row of $('itRows').querySelectorAll('[data-it-row]')){const active=row.dataset.itRow===p.id;row.classList.toggle('it-row-selected',active);row.querySelector('button').setAttribute('aria-pressed',String(active));}
 const root=$('itDetail');root.replaceChildren();root.dataset.itDetailId=p.id;line(root,'p',p.institution+' · '+targetLabel(p)+' · '+p.scenario+' · '+originalValue(p)+' 포인트');
 const condition=line(root,'p','원발표 시나리오 조건: '+(p.scenarioCondition??'미제공 · 추정하지 않음'));condition.className='institution-scenario-condition';condition.dataset.scenarioConditionId=p.id;
 if(p.precision!=='day')line(root,'p','명시 목표기간 '+p.start+' ~ '+p.end+' · 정확한 목표일 미제공');
 line(root,'p','발표 '+p.publishedAt+' · 직전 변경 '+(p.change===null?'미확인':fmt(p.change)+' 포인트')+' · 원문 독립 검증 전');
 mountRevisionReason(root,p);
 line(root,'p','자료 최초 이용가능 시각 미확인 · 발표 시각과 동일하다고 가정하지 않음').dataset.statementAvailability='unknown';
 line(root,'p','조회 기준일 (UTC) '+(last?new Date(last.opts.asOf).toISOString().slice(0,10):'미확인')+' · 공통 수익률 비교 기준과 별개');
 const a=line(root,'a',p.sourceTitle+' 원문 확인');a.href=p.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';
 const base=r=>r.baseDate?r.baseDate+' · '+fmt(r.baseValue)+' 포인트':'미제공';
 line(root,'p','원발표 기준일·기준값 '+base(p));
 const history=targetStatementHistory(last.records,p.id,last.opts.asOf);
 const box=line(root,'details','');
 line(box,'summary','같은 기관과 목표의 발표 이력 '+history.length+'건');
 line(box,'p','선택 발표부터 과거순입니다. 조회기간 밖의 이전 발표를 포함합니다. 동시 발표 또는 범위만 있는 자료와의 차이는 계산하지 않습니다.');
 for(const {record:r,conflict,delta} of history){
  const article=line(box,'article','');article.dataset.itHistoryId=r.id;
  line(article,'p',r.publishedAt+' · '+originalValue(r)+' 포인트'+(conflict?' · 동시 발표 확인 필요':''));
  line(article,'p','원발표 기준일·기준값 '+base(r)+' · 직전 대비 '+(delta===null?'미확인':fmt(delta)+' 포인트'));
  line(article,'p','시나리오 조건 '+(r.scenarioCondition??'미제공'));
  const link=line(article,'a',r.sourceTitle+' 원문');link.href=r.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';
 }

}
function drawWindow(r,root,from,to){
 root.replaceChildren();refreshWindowMarkers=null;refreshExpandedWindowMarkers=null;
 const observed=r.observed.filter(p=>p.date>=from&&p.date<=to),valid=observed.filter(p=>p.value!==null),points=r.points.filter(p=>p.start<=to&&p.end>=from),values=[...valid.map(p=>p.value),...points.flatMap(p=>p.targetLow===undefined?[p.value]:[p.targetLow,p.targetHigh])];
 const context=line(root,'p','조회 기준일 (UTC) '+r.today+' · 실제 종가가 아닌 조회 경계'+(r.today<from||r.today>to?' · 현재 표시범위 밖':''));context.dataset.itCutoffContext=r.today;
 const coverage=line(root,'p',valid.length?'입력 관측지수 '+valid[0].date+' ~ '+valid.at(-1).date+' · 유효 '+valid.length+'건 · 최근 입력 종가 '+String(valid.at(-1).value)+' 포인트 · 독립 검증 전':'현재 표시기간 비교용 지수 종가 미확보');coverage.dataset.itObservedCoverage='true';
 const info=line(root,'p','그래프 표시 '+from+' ~ '+to+' · 목표 전망 '+points.length+'/'+r.points.length+'건 · 전체 전망표와 조회조건 유지');Object.assign(info.dataset,{itDisplayFrom:from,itDisplayTo:to,itVisibleTargets:String(points.length),itVisibleObservations:String(valid.length)});
 if(!r.selectedGroups.length)line(root,'p','선택한 기관 전망 없음 · 입력 관측지수는 유지');
 if(!values.length){line(root,'p','표시기간 내 관측지수·목표 전망 없음');return;}
 const loT=ms(from),hiT=ms(to),hi=Math.max(...values),lo=Math.min(...values);
 const x=d=>loT===hiT?195:55+288*(ms(d)-loT)/(hiT-loT),y=v=>hi===lo?105:190-162*((v-lo)/(hi-lo));
 const g=svg('svg',{viewBox:'0 0 360 225',role:'img','aria-label':'입력 지수 실선과 기관별 원발표 목표시점 점 또는 기간 범위'});
 const todayT=ms(r.today),todayX=x(r.today);if(hiT>todayT){const start=todayT<loT?55:todayX;g.append(svg('rect',{x:start,y:18,width:343-start,height:172,fill:'#80b6ff','fill-opacity':.09,'data-it-future-region':'true'}));}
 for(const t of [0,.5,1]){const v=lo*(1-t)+hi*t,yy=y(v);g.append(svg('line',{x1:55,x2:343,y1:yy,y2:yy,stroke:'#536785'}),svg('text',{x:51,y:yy+3,'text-anchor':'end','font-size':10,fill:'#bac8df','data-it-axis-value':v},fmt(v)));}
 if(todayT>=loT&&todayT<=hiT){const cutoffLine=svg('line',{x1:todayX,x2:todayX,y1:18,y2:190,stroke:'#bac8df','stroke-dasharray':'3 4','data-it-cutoff':r.today});cutoffLine.append(svg('title',{},'조회 기준일 (UTC) '+r.today));g.append(cutoffLine);}
 for(const [t,anchor] of [[0,'start'],[.5,'middle'],[1,'end']]){if(loT===hiT&&t!==.5)continue;const d=new Date(loT+(hiT-loT)*t).toISOString().slice(0,10);g.append(svg('text',{x:55+288*t,y:210,'font-size':10,fill:'#bac8df','text-anchor':anchor},d));}
 let segment=[];const flush=()=>{if(segment.length>1)g.append(svg('polyline',{points:segment.map(p=>x(p.date)+','+y(p.value)).join(' '),stroke:'#edf3ff','stroke-width':2.4,fill:'none','data-it-observed':'true'}));else if(segment.length)g.append(svg('circle',{cx:x(segment[0].date),cy:y(segment[0].value),r:3,fill:'#edf3ff','data-it-observed':'true'}));segment=[];};
 for(const p of observed){if(p.value===null){flush();continue;}if(segment.length&&ms(p.date)-ms(segment.at(-1).date)>7*86400000)flush();segment.push(p);}flush();
 for(const p of points){
  const c=colors[r.groups.indexOf(p.groupId)%colors.length],yy=p.value===null?null:y(p.value),a=p.start<from?from:p.start,z=p.end>to?to:p.end,clipped=a!==p.start||z!==p.end,node=svg('g',{'data-it-target':p.id,'data-it-original-start':p.start,'data-it-original-end':p.end,'data-it-visible-start':a,'data-it-visible-end':z,role:'button',tabindex:0,'aria-pressed':String($('itDetail').dataset.itDetailId===p.id),'aria-label':p.institution+' '+targetLabel(p)+' '+originalValue(p)+' 포인트'+(clipped?' · 표시 범위에서 일부만 표시':'')});
  if(p.targetLow!==undefined){
   const top=y(p.targetHigh),bottom=y(p.targetLow);
   const bounds={stroke:c,'stroke-width':2,'data-it-bounds':p.id};
   node.append(a===z?svg('line',{...bounds,x1:x(a),x2:x(a),y1:top,y2:bottom}):
    svg('rect',{...bounds,x:x(a),y:top,width:x(z)-x(a),height:bottom-top,fill:c,'fill-opacity':.12}));
  }
  if(yy!==null&&p.start===p.end){node.append(svg('circle',{cx:x(p.start),cy:yy,r:5,fill:c,stroke:'#101b30','stroke-width':1}));}
  else if(yy!==null){node.append(svg('line',{x1:x(a),x2:x(z),y1:yy,y2:yy,stroke:c,'stroke-width':5,'stroke-linecap':'round'}));}
  node.append(svg('title',{},p.institution+' · '+targetLabel(p)+' · '+originalValue(p)+' 포인트 · '+p.scenario+(clipped?' · 원래 기간 '+p.start+' ~ '+p.end+' 중 표시범위 일부':'')));node.addEventListener('click',()=>showDetail(p));node.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showDetail(p);}});g.append(node);
 }
 const layer=svg('g',{'data-it-event-layer':'true'});g.append(layer);const validDays=new Set(valid.map(p=>p.date));refreshWindowMarkers=()=>{layer.replaceChildren();drawHistoricalEventMarkers(layer,timelineEvents.filter(e=>validDays.has(e.date)),d=>validDays.has(d)?x(d):null,18,190,(e,group)=>eventOverlay.select(e,group));};refreshWindowMarkers();
 const expandedLayer=svg('g',{'data-it-expanded-layer':'true'});g.append(expandedLayer);
 refreshExpandedWindowMarkers=()=>{expandedLayer.replaceChildren();const markers=expandedProject?.(observed.map(p=>({date:p.date,close:p.value}))).markers??[];g.setAttribute('viewBox',markers.length?'0 0 360 267':'0 0 360 225');if(!markers.length)return;
  expandedLayer.append(svg('text',{x:55,y:224,'font-size':10,fill:'#bac8df'},'확장 후보 · 관측 날짜만'),svg('line',{x1:55,x2:343,y1:259,y2:259,stroke:'#8497b3'}));
  drawHistoricalEventMarkers(expandedLayer,markers,d=>validDays.has(d)?x(d):null,236,259,showExpandedCandidatePopup);
 };refreshExpandedWindowMarkers();
 const viewport=line(root,'div');viewport.className='it-chart-viewport';viewport.tabIndex=0;viewport.setAttribute('role','region');viewport.setAttribute('aria-label','기관 목표지수 그래프 · 좁은 화면에서 좌우 이동');viewport.append(g);line(root,'p','좁은 화면에서는 그래프를 좌우로 이동할 수 있습니다.').className='muted institution-scroll-hint';line(root,'p','흰 실선: 입력 관측지수 · 세로 점선: 조회 기준일 · 음영: 기준일 이후 전망 영역 (실제 종가 없음) · 점: 정확한 목표일 · 가로 범위: 월/연 단위 목표기간 (가격 경로 아님, 일부만 표시될 수 있음) · 사건 표시는 실제 관측지수 날짜에만 연결 · 결측 또는 7일 초과 공백은 연결하지 않음 (거래일 미검증)').className='muted';
}
function draw(r){
 last?.onDetail?.(null);
 refreshWindowMarkers=null;refreshExpandedWindowMarkers=null;
 for(const id of ['itChart','itRows','itDetail'])$(id).replaceChildren();delete $('itDetail').dataset.itDetailId;
 $('itStatus').textContent='입력 목표 전망 '+r.selectedGroups.length+'/'+r.groups.length+'개 금융그룹 · 표시 '+r.points.length+'건 · 비교 제외 '+r.excluded.length+'건 · 독립 검증 0개';
 $('itStatus').textContent+=' · '+(r.defaultSelection?'기본 최대 8개':'직접 선택')+' · 표시 중 집중 대상 '+r.priorityCount+'개'+(r.groups.length<5?' · 입력된 대상만 표시':'');
 for(const p of r.points){
  const tr=line($('itRows'),'tr');tr.dataset.itRow=p.id;const name=line(tr,'td'),b=line(name,'button',p.institution);b.type='button';b.className='it-detail-button';b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',p.institution+' '+targetLabel(p)+' '+p.scenario+' 상세');b.onclick=()=>showDetail(p);
  for(const v of [targetLabel(p)+' · '+p.scenario,originalValue(p),p.change===null?'—':fmt(p.change)])line(tr,'td',v);
  const time=line(line(tr,'td'),'time',p.publishedAt);time.dateTime=p.publishedAt;
 }
 if(!r.points.length){const tr=line($('itRows'),'tr');const td=line(tr,'td','선택한 목표 전망 없음');td.colSpan=5;}
 const dates=[r.today,...r.observed.filter(p=>p.value!==null).map(p=>p.date),...r.points.flatMap(p=>[p.start,p.end])].sort(),a=dates[0],z=dates.at(-1),root=$('itChart');
 // Avoid allocating arbitrary long calendar ranges for rare outlier target dates. Preserve the full chart.
 if((ms(z)-ms(a))/86400000+1>12000){line(root,'p','목표기간이 12,000일을 초과하여 전체 표시 유지 · 개별 목표 필터로 범위를 축소할 수 있습니다.');const surface=line(root,'div');drawWindow(r,surface,a,z);return;}
 mountEventRange(root,calendarRangeRows(a,z),[],{},{coordinateLabel:'달력일 좌표 (관측값 아님)',description:'화면 표시기간만 조절합니다. 발표 기준일·선택 금융그룹·전체 전망표·원발표 목표기간과 수치를 변경하지 않습니다.',renderChart:(surface,shown)=>drawWindow(r,surface,shown[0].date,shown.at(-1).date)});
}
function localPreferenceStorage(){try{return window.localStorage;}catch{return null;}}
function restorePreference(ticker){selectionTicker=ticker;const p=loadInstitutionDisplayPreference(localPreferenceStorage(),ticker);selected=p.groups;preferenceStatus=p.status==='saved'?'이 기기에 저장된 표시 선택을 적용했습니다.':p.status==='invalid'?'저장 설정 오류 · 기본 표시 적용':p.status==='unavailable'?'이 기기의 저장 기능을 사용할 수 없음 · 기본 표시 적용':'저장된 표시 선택 없음 · 기본 표시 적용';}
function refresh(){
 if(!last)return;
 const {records,opts}=last;
 const r=buildInstitutionTargetTimeline(records,{...opts,selectedGroups:selected});last.result=r;refreshWindowMarkers=null;refreshExpandedWindowMarkers=null;clearExpandedDisplay();syncTimelineEvents(r);
 // Keep the default policy or explicit selections separate from the currently filtered groups.
 const outside=()=>selected===null?[]:selected.filter(g=>!r.groups.includes(g));
 const root=$('itGroups');root.replaceChildren();
 for(const group of r.groups){const l=line(root,'label');const c=document.createElement('input');c.type='checkbox';c.checked=r.selectedGroups.includes(group);c.dataset.itGroup=group;
  const names=[...new Set(records.filter(p=>p.groupId===group&&p.ticker===opts.ticker).map(p=>p.institution))];
  l.append(c,document.createTextNode(' '+(names.length===1?names[0]:group)));
  c.onchange=()=>{selected=[...outside(),...(c.checked?[...r.selectedGroups,group]:r.selectedGroups.filter(x=>x!==group))];refresh();[...root.querySelectorAll('input')].find(x=>x.dataset.itGroup===group)?.focus();};
 }
 $('itAll').disabled=!r.groups.length;$('itNone').disabled=!r.groups.length;$('itPreferenceStatus').textContent=preferenceStatus;$('itSavePreference').disabled=!r.groups.length;$('itSavePreference').onclick=()=>{const ok=saveInstitutionDisplayPreference(localPreferenceStorage(),opts.ticker,selected??r.selectedGroups);preferenceStatus=ok?'현재 지수의 표시 선택만 이 기기에 저장했습니다.':'저장 실패 · 현재 화면의 선택은 유지됩니다.';$('itPreferenceStatus').textContent=preferenceStatus;};$('itClearPreference').onclick=()=>{const ok=clearInstitutionDisplayPreference(localPreferenceStorage(),opts.ticker);if(ok){selected=null;preferenceStatus='현재 지수의 저장 설정 삭제 · 기본 표시 적용';refresh();}else{$('itPreferenceStatus').textContent='삭제 실패 · 저장 기능을 확인하세요.';}};
 $('itAll').onclick=()=>{selected=[...outside(),...r.groups];refresh();};$('itNone').onclick=()=>{selected=outside();refresh();};draw(r);syncExpandedContext();
}
export function renderInstitutionTimeline(records,opts,{reset=false,onDetail=()=>{}}={}){
 ensureEventOverlay();publicationEventContext=null;$('itEventOverlay').hidden=false;$('itExpandedOverlay').hidden=false;$('itEventScopeNote').textContent='목표지수 비교: 입력 관측지수 날짜에만 사건 표시. 미래 목표 전망과 구분.';if(selectionTicker!==opts.ticker)restorePreference(opts.ticker);
 last={records,opts,onDetail};$('itTimeline').hidden=false;
 try{refresh();}catch(e){clearInstitutionTimeline();$('itTimeline').hidden=false;$('itStatus').textContent='목표일 비교 보류: '+e.message;}
}

// Shared comparison display selection: revision history filtering is presentation only.
export function renderInstitutionRevisionSelection(root,{ticker,groups,names,onChange}){
 if(selectionTicker!==ticker)restorePreference(ticker);
 const chosen=selected===null?groups.slice(0,8):groups.filter(g=>selected.includes(g));
 const outside=()=>selected===null?[]:selected.filter(g=>!groups.includes(g));
 const section=line(root,'fieldset');section.id='irGroupControls';line(section,'legend','발표일 수정 그래프 · 표시 금융그룹');
 for(const group of groups){const label=line(section,'label');const c=document.createElement('input');c.type='checkbox';c.checked=chosen.includes(group);c.dataset.irGroup=group;
  label.append(c,document.createTextNode(' '+(names.get(group)??group)));
  c.onchange=()=>{selected=[...outside(),...(c.checked?[...chosen,group]:chosen.filter(g=>g!==group))];onChange();[...document.querySelectorAll('[data-ir-group]')].find(x=>x.dataset.irGroup===group)?.focus();};
 }
 const buttons=line(section,'div');buttons.className='buttons';
 const button=(id,title,fn,disabled=false)=>{const b=line(buttons,'button',title);b.id=id;b.type='button';b.disabled=disabled;b.onclick=fn;return b;};
 button('irAll','전체 선택',()=>{selected=[...outside(),...groups];onChange();document.getElementById('irAll')?.focus();},!groups.length);
 button('irNone','전체 해제',()=>{selected=outside();onChange();document.getElementById('irNone')?.focus();},!groups.length);
 button('irSavePreference','이 기기에 표시 선택 저장',()=>{const ok=saveInstitutionDisplayPreference(localPreferenceStorage(),ticker,selected??chosen);preferenceStatus=ok?'현재 지수의 표시 선택만 이 기기에 저장했습니다.':'저장 실패 · 현재 화면의 선택은 유지됩니다.';status.textContent=preferenceStatus;},!groups.length);
 button('irClearPreference','저장 선택 삭제·기본 표시',()=>{if(clearInstitutionDisplayPreference(localPreferenceStorage(),ticker)){selected=null;preferenceStatus='현재 지수의 저장 설정 삭제 · 기본 표시 적용';onChange();document.getElementById('irClearPreference')?.focus();}else status.textContent='삭제 실패 · 저장 기능을 확인하세요.';});
 const status=line(section,'p',preferenceStatus);status.id='irPreferenceStatus';status.setAttribute('role','status');
 line(section,'p','표시 '+chosen.length+'/'+groups.length+'개 금융그룹 · 그래프와 발표 이력 표시만 변경 · 전체 비교 통계와 원자료 유지');
 return chosen;
}

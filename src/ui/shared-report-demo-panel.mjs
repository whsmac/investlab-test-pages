import {weeklyScreenText,compareStoredWeeklyReview,MAX_WEEKLY_REVIEW_BYTES} from '../analysis/shared-weekly-delivery-review.mjs';
import {researchModelLabel,researchIndexLabel,researchObservationPeriod} from './phase2-research-display.mjs';
import {reportDiscussionSummary} from '../analysis/shared-report-discussion-summary.mjs';
import {archivePeriods,reportArchiveView,reportVersionNeighbors,compareReportVersionSelection,compareReportVersionContext,compareReportLongScenarios,extractReportLongScenario} from '../analysis/report-archive-view.mjs';
import {alignReportPriorities,readDailyHeadlines,reportCandidates,assembleSharedReport,appendReportVersion,searchSharedReports,readSharedReport,MAX_REPORT_BYTES} from '../analysis/shared-report-demo.mjs';
import {validateResearchReference} from '../analysis/research-scenario-reference.mjs';
import {kstAlertDay} from '../analysis/phase2-alert-policy.mjs';
import {readPriorityTransfer} from '../analysis/shared-priority-transfer-review.mjs';
import {readReportOverviewReference,MAX_REPORT_OVERVIEW_BYTES} from '../analysis/shared-report-overview-reference.mjs';
import {appendReportOverview} from './shared-report-overview-panel.mjs';
import {readReportMarketContext,MAX_REPORT_CONTEXT_BYTES} from '../analysis/shared-report-market-context.mjs';
import {reportPeriod,readReportContributions,MAX_REPORT_CONTRIBUTION_BYTES,REPORT_CONTRIBUTION_LABELS} from '../analysis/shared-report-demo.mjs';
import {editReportSelection} from '../analysis/shared-report-selection.mjs';
import {attachMeetingFollowup} from './shared-meeting-followup-panel.mjs';
import {reportCopyText} from '../analysis/shared-report-copy.mjs';
import {prepareReportFollowup} from '../analysis/shared-report-followup.mjs';
import {exportReportArchive,mergeReportFiles,reportRevisionTargets,MAX_REPORT_ARCHIVE_BYTES} from '../analysis/shared-report-archive-local.mjs';
const $=id=>document.getElementById(id),el=(tag,s)=>{const e=document.createElement(tag);if(s!==undefined)e.textContent=s;return e;};
function btn(root,text,fn){const b=el('button',text);b.type='button';b.onclick=fn;root.append(b);return b;}
const stanceNames={support:'지지 근거 (수동 분류)',counter:'반대 근거 (수동 분류)',uncertain:'중립·미확인'};
function renderDailyIndex(root,{report,items,latest},market){
 const panel=el('section');panel.dataset.dailyIndex='true';panel.style.overflowWrap='anywhere';
 panel.append(el('h4',report.end+' 일간 헤드라인 · 한국시간'),el('p','보고서에서 선택한 순서입니다. 등록일과 자료 발표일을 구분합니다.'));
 const targets=root.querySelectorAll('[data-report-selected-id]');
 for(const [type,label] of [['original','당일 등록 원문'],['followup','당일 후속 자료'],['earlier','이전 등록 자료']]){
  const group=items.filter(x=>x.type===type);
  if(!group.length)continue;
  panel.append(el('h5',label+' '+group.length+'건'));
  for(const x of group){
   const link=el('a',(x.index+1)+'. '+x.title);
   const target=targets[x.index];target.id='daily-item-'+x.index;
   link.href='#'+target.id;
   link.onclick=event=>{
    event.preventDefault();target.open=true;target.querySelector('summary').focus();
    target.scrollIntoView({block:'nearest'});
   };
   const p=el('p');p.append(link,el('br'),el('small','등록 '+x.day+' · 발표 '+(x.published||'미확인')));panel.append(p);
  }
 }
 if(!items.length)panel.append(el('p','선택된 헤드라인 없음'));
 if(latest.length){
  panel.append(el('h5','보고서 내 최신 연구 참고 · 지수·기간·모델별'));
  for(const x of latest)panel.append(el('p',researchIndexLabel(x.ticker)+' · '+researchObservationPeriod(x.horizon)+' · '+(/^[A-F]$/.test(x.model)?researchModelLabel(x.model):x.model)+' · '+x.asOf+' · '+
   (x.conflict?'같은 기준일의 수치 불일치 · 요약 보류':'과거 중앙값 '+x.historicalMedianPct.toFixed(2)+'% · '+x.matchCount+'건')));
 }
 const context=el('section');context.dataset.dailyContext='true';
 context.append(el('h4','보고서 기준 주요 이벤트와 전망'));
 const jump=(label,target)=>{
  if(!target)return;
  const link=el('a',label);target.id='daily-'+(target.dataset.reportMarketContext?'events':'scenarios');
  link.href='#'+target.id;
  link.onclick=e=>{e.preventDefault();target.open=true;target.querySelector('summary').focus();target.scrollIntoView({block:'nearest'});};
  const p=el('p');p.append(link);context.append(p);
 };
 const m=market;
 if(m){
  context.append(el('p','당일 관측·확인 '+m.events.length+'건 · 이전 관측 중 당일 확인 '+m.newlyConfirmed.length+'건'));
  jump('이벤트와 예측 사례 상세',root.querySelector('[data-report-market-context]'));
  const latestByTerm=new Map();
  for(const {context:c} of m.longScenarios){
   const key=c.ticker+'|'+c.months,old=latestByTerm.get(key),time=Date.parse(c.cutoff);
   if(!old||old.time<time)latestByTerm.set(key,{time,c,tied:false});
   else if(old.time===time)old.tied=true;
  }
  for(const {c,tied} of latestByTerm.values()){
   const prefix=researchIndexLabel(c.ticker)+' · '+c.months+'개월 · '+c.cutoff+' · ';
   context.append(el('p',prefix+(tied?'동일 시각 복수 전망 · 요약 보류':'보고서 내 최신 가상 기준 전망 '+c.indexAssumptions.base.toFixed(2)+'%')));
  }
  jump('보존된 가상 전망 상세',root.querySelector('[data-report-long-scenario]'));
 }
 if(!m)context.append(el('p','이벤트 자료 미연결'));
 if(!m?.longScenarios.length)context.append(el('p','중장기 전망 자료 미연결'));
 context.style.overflowWrap='anywhere';
 root.firstElementChild.after(panel,context);
}
export function renderReportDetail(root,r,{short=false,daily=null}={}){
 root.replaceChildren(el('h3',r.label+' · '+r.start+' ~ '+r.end+' · v'+r.version),el('p','합성 연구자료 · 생성 '+r.asOf+' · 실제 발송 없음'),el('p','최신 급등·급락 전망: 자료 부족 · 실제 검증된 신호 또는 위험수준 없음이라는 뜻이 아닙니다.'));
 if(r.overview)appendReportOverview(root,r.overview,{asOf:r.asOf,end:r.end});
 let market=null;
 if(r.marketContext){const m=market=readReportMarketContext(r.marketContext,{start:r.start,end:r.end,asOf:r.asOf,consent:true});if(m.longScenarios.length){const long=el('details');long.dataset.reportLongScenario='true';long.open=true;long.append(el('summary','10번 보존 가상 전망 참조 (합성)'),el('p','보고서 기간 내 전망 '+m.longScenarios.length+'건 · 실제 전망 아님'));for(const x of m.longScenarios){const c=x.context,d=el('details');d.append(el('summary',researchIndexLabel(c.ticker)+' · '+c.id+' · '+c.baseDate+' · '+c.months+'개월'),el('p','UTC 기준 '+c.cutoff),el('p','당시 지수 가정: 낙관 '+c.indexAssumptions.optimistic.toFixed(2)+'% · 기준 '+c.indexAssumptions.base.toFixed(2)+'% · 비관 '+c.indexAssumptions.pessimistic.toFixed(2)+'%'));for(const r of x.rows)d.append(el('p','연구 '+r.researchId+' v'+r.version+' · '+(r.disposition==='used'?'활용 선언':'미활용 선언')+' · 당시 선언 근거 '+r.evidenceCount+'건'));long.append(d);}long.append(el('p','최신 연구기록 미연결 · 실제 발행·원문 미검증 · 자동 전망 수정 없음'));root.append(long);}
 const area=el('details');area.dataset.reportMarketContext='true';area.open=true;area.append(el('summary','11번 시장 이벤트 · 12번 예측성과 (합성 참고)'),el('p','이벤트 '+m.events.length+'건 · 예측 사례 '+m.cases.length+'건 · 전체 표본 및 독립 검증 미확인'));const eventLabels={decline:'급락 후보',surge:'급등 후보',weekly_below:'주봉 하향 교차',weekly_above:'주봉 상향 교차'};for(const e of m.newlyConfirmed)area.append(el('p','이전 관측 · 당일 확인 · '+researchIndexLabel(e.ticker)+' · '+eventLabels[e.kind]+' · 관측 '+e.date+' · 확인 '+e.confirmationDate+' · '+e.id));
 for(const v of m.coverage)area.append(el('p',researchIndexLabel(v.ticker)+' · '+v.mode+' · 입력 범위 '+v.from+' ~ '+v.to));for(const e of m.events)area.append(el('p',researchIndexLabel(e.ticker)+' · '+eventLabels[e.kind]+' · 관측 '+e.date+' · 확인 '+e.confirmationDate+' · '+e.id));for(const c of m.cases){const d=el('details');d.append(el('summary',researchIndexLabel(c.ticker)+' '+researchModelLabel(c.modelId)+' '+c.modelVersion+' v'+c.version+' · '+c.targetDate),el('p',(c.mode==='historical-simulation'?'사후 모의':'발행 선언 (독립 검증 전)')+' · 방향 '+(c.directionMatch?'일치':'불일치')+' · 예측 '+c.predictedReturnPct.toFixed(2)+'% / 관측 '+c.actualReturnPct.toFixed(2)+'% · 오차 '+c.errorPctPoints.toFixed(2)+'%p'),el('p','목표일 이전 3일 이내 이벤트: '+(c.nearbyEvents.map(e=>e.key+(e.confirmationAfterTarget?' (목표일 이후 확인)':'')).join(' / ')||'연결 후보 없음')+' · 시간상 관련일 뿐 원인 미확인'));area.append(d);}area.append(el('p','누락 자료가 없다는 뜻이 아니며 실제 경보·모델 반영 불가'));root.append(area);}
 if(r.contributions){
  const h=readReportContributions(r.contributions,{start:r.start,end:r.end,asOf:r.asOf,consent:true}),area=el('details');area.open=true;area.dataset.reportContribution='true';
  area.append(el('summary','13번 공동 연구가설 검토성과 (합성 참고)'),el('p','선택 가설 '+h.items.length+'건 · 기간 내 검토성과 · 독립 검증 미확인'));
  for(const x of h.items){const v=x.review,l=v.latest,d=el('details');d.append(el('summary',x.title+' · '+REPORT_CONTRIBUTION_LABELS[v.status]),el('p','기간 내 '+x.inPeriodCount+'회 / 전체 '+v.reviewCount+'회 · 최근 v'+l.version+' · '+l.asOf+' · '+researchIndexLabel(l.ticker)+' · '+(l.mode==='declared-issued'?'발행 선언':'사후 모의')+' · '+l.horizonDays+'일 · 동일 표본 '+l.n+'/'+l.plannedCount+'건'),el('p','평균 절대오차 감소 '+(l.maeImprovement===null?'미산정':l.maeImprovement.toFixed(2)+'%p')+' · 방향 적중률 변화 '+(l.directionChangePctPoints===null?'미산정':l.directionChangePctPoints.toFixed(2)+'%p')),el('p','가설 원본 ID '+x.entryId+' · 독립 검증·인과관계 미확인 · 모델·경보 반영 금지'));area.append(d);}
  root.append(area);
 }
 if(r.references.length)for(const f of r.references)root.append(el('p','가상 기존 연구 참고 · '+researchIndexLabel(f.ticker)+' · 기준 '+f.asOf+' · '+researchObservationPeriod(f.horizon)+' 후보 · 모델 '+(/^[A-F]$/.test(f.model)?researchModelLabel(f.model):f.model)+' · 중앙값 '+f.historicalMedianPct+'% · 사례 '+f.matchCount+'개'));
 root.append(el('p','시장·위험·기관전망·예측성과·예정 이벤트: 실제 원본 연결 미완료'),el('p','선택 '+r.selectedIds.length+'개 · 고유 최초 원본 '+r.rootCount+'개 (독립 증거 아님)'));
 const by=new Map(r.records.map(x=>[x.id,x]));
 if(!short){const summary=reportDiscussionSummary(r),box=el('details');box.dataset.reportStanceSummary='true';box.append(el('summary','찬반·미확인 쟁점 요약'),el('p','수동 분류 자료만 집계 · 독립 근거 수나 자동 판단 아님'));const compare=el('div');compare.className='sr-stance-compare';compare.setAttribute('aria-label','수동 분류 근거 비교');for(const g of summary.groups){const group=el('section');group.dataset.reportStanceGroup=g.stance;group.append(el('h4',stanceNames[g.stance]+' '+g.rows.length+'건'));if(!g.rows.length)group.append(el('p','선택 자료 없음'));else for(const item of g.rows){const record=by.get(item.id),entry=el('details');entry.dataset.reportCompareId=item.id;entry.append(el('summary',item.title),el('p',record.body),el('p','합성 원본 '+record.id+' · '+record.created_at));group.append(entry);}compare.append(group);}box.append(el('p','현재 전망의 검증된 찬반 근거가 아닌 사용자가 선택·분류한 합성 자료입니다.'),compare);box.append(el('p','미분류 연결 의견·AI 답변 '+summary.unclassified.length+'건: '+(summary.unclassified.map(x=>x.title).join(' / ')||'없음')),el('p','연결 의견의 찬반은 추정하지 않음 · 원문은 아래 선택 자료에서 확인'));root.append(box);}
 root.append(el('h4','선택 자료 · 토의 순서'),el('p',['support','counter','uncertain'].map(k=>stanceNames[k]+' '+r.selectedIds.filter(id=>r.stances[id]===k).length+'건').join(' / ')));
 for(const [i,id] of r.selectedIds.entries()){const row=by.get(id),d=el('details');d.dataset.reportSelectedId=id;d.append(el('summary',(i+1)+'. '+(row.title||row.body.slice(0,70))+' · '+stanceNames[r.stances[id]]),el('p',row.body),el('p','합성 원본 '+id+' · '+row.created_at+' · 작성자 '+row.author_id));for(const parent of row.parent_ids){const p=by.get(parent);d.append(el('p','연결 원본: '+(p.title||p.body.slice(0,70))+' · '+p.body));}
  if(r.includeDiscussion){const linked=new Set([id]);const discussion=[];for(const x of r.records)if(['feedback','ai_answer'].includes(x.entry_kind)&&x.parent_ids.some(p=>linked.has(p))){linked.add(x.id);discussion.push(x);}const section=el('details');section.dataset.reportDiscussion='true';section.append(el('summary','당시 의견·AI 답변 '+discussion.length+'건 · 선택 자료와 별도'));for(const x of discussion){const item=el('details');item.dataset.reportDiscussionId=x.id;item.append(el('summary',(x.entry_kind==='feedback'?'의견: ':'AI 답변 (수동 등록): ')+(x.title||x.body.slice(0,70))),el('p',x.body),el('p','원본 ID '+x.id+' · '+x.created_at+' · 작성자 '+x.author_id));section.append(item);}if(!discussion.length)section.append(el('p','보존된 연결 의견·AI 답변 없음'));d.append(section);}
  root.append(d);}
 if(r.notices.length){root.append(el('h4','가상 알림 기록'));for(const n of r.notices)root.append(el('p',n.title+' · v'+n.version+' · '+n.status));}
 if(short&&daily)renderDailyIndex(root,daily,market);
 if(!short)root.append(el('h4','핵심 토의 안건'),el('p',r.agenda||'직접 정할 안건 없음 · 추가 검토 필요'));
}
function appendLongVersionComparison(root,older,newer){
 const v=compareReportLongScenarios(older,newer,{consent:true});
 if(!v.previousPresent&&!v.currentPresent)return;
 const names={added:'추가',removed:'제외',changed:'변경',same:'동일'},impact={upward:'상향',downward:'하향',mixed:'혼재',uncertainty:'불확실성',none:'없음'};
 const area=el('details');area.dataset.reportLongVersionComparison='true';area.style.overflowWrap='anywhere';
 const summarize=c=>c?c.baseDate+' · '+c.months+'개월 · UTC '+c.cutoff+' · 낙관 '+c.indexAssumptions.optimistic.toFixed(2)+'% / 기준 '+c.indexAssumptions.base.toFixed(2)+'% / 비관 '+c.indexAssumptions.pessimistic.toFixed(2)+'%':'미연결';
 const choice=c=>c?'v'+c.version+' · '+(c.disposition==='used'?'활용 선언':'미활용 선언')+' · 영향 '+impact[c.impact]:'미연결';
 area.append(el('summary','10번 보존 가상 전망 변경 비교'),el('p','이전 v'+v.previousVersion+' ('+(v.previousPresent?'목록 보존':'미연결')+') / 현재 v'+v.currentVersion+' ('+(v.currentPresent?'목록 보존':'미연결')+')'),el('p','추가 '+v.counts.added+'건 · 제외 '+v.counts.removed+'건 · 변경 '+v.counts.changed+'건 · 동일 '+v.counts.same+'건'));
 for(const x of v.rows){const d=el('details');d.dataset.reportLongDiff=x.status;d.append(el('summary',researchIndexLabel(x.ticker)+' · '+x.id+' · '+names[x.status]),el('p','이전: '+summarize(x.previous)),el('p','현재: '+summarize(x.current)));
  if(x.previous&&x.current)d.append(el('p','전망 가정·기준시각 '+(x.contextChanged?'변경':'동일')+' · 전체 연구 스냅샷 '+(x.snapshotChanged?'내용 차이 (원본 확인 필요)':'동일')));
  for(const r of x.choices)d.append(el('p','연구 '+r.researchId+' · '+names[r.status]+' · 이전 '+choice(r.previous)+' / 현재 '+choice(r.current)+(r.reasonChanged?' · 선언 이유 내용 차이':'')));
  area.append(d);
 }
 area.append(el('p','보존본 비교만 수행 · 자료 미연결은 전망 부재를 의미하지 않음 · 원본 진위·실제 발행 미검증 · 자동 수정 없음'));root.append(area);
}
export function attachSharedReportWorkspace({getRecords,openOriginal,getPriorityTransfer=()=>null,composeDraft}){
 let archive=[],current=null,refs=[],overview=null,overviewToken=0,overviewLoading=false,overviewError=false,marketContext=null,contextToken=0,contextPending=false,contextError=false,candidates=[],selection=new Map(),token=0,contributions=null,contributionToken=0,contributionPending=false,contributionError=false;
 const kind=$('srKind'),end=$('srEnd'),start=$('srStart'),status=$('srStatus'),list=$('srCandidates'),detail=$('srDetail'),saved=$('srArchive');
 end.value=kstAlertDay(new Date().toISOString());start.value=end.value;
 const meeting=attachMeetingFollowup({printContent,clearMeetingPrint:()=>{if($('srPrintRoot')?.dataset.meeting)clearPrint();},getArchive:()=>archive,getRecords,openOriginal,openReport:(r,selectedId=null)=>{openSavedReport(r);if(selectedId!==null){const row=[...detail.querySelectorAll('[data-report-selected-id]')].find(n=>n.dataset.reportSelectedId===selectedId);if(!row)throw Error('회의 원본 표시 불가');row.open=true;for(const d of row.querySelectorAll('[data-report-discussion], [data-report-discussion-id]'))d.open=true;row.querySelector(':scope > summary')?.focus();row.scrollIntoView({block:'start'});}else detail.scrollIntoView({block:'start'});},composeDraft});
 let exportEpoch=0,archiveEpoch=0;
 function clearPrint(){document.getElementById('srPrintRoot')?.remove();document.body.classList.remove('sr-print-active');}
 window.addEventListener('afterprint',clearPrint);
 let followupEpoch=0;
 function clearFollowup(){followupEpoch++;for(const id of ['srFollowupParent','srFollowupCase']){$(id).replaceChildren();$(id).disabled=true;}$('srFollowupDraft').disabled=true;$('srFollowupStatus').textContent='';}
 function refreshFollowup(){clearFollowup();if(!current||!$('srConsent').checked||!archive.some(x=>JSON.stringify(x)===JSON.stringify(current)))return;const p=$('srFollowupParent'),s=$('srFollowupCase'),by=new Map(getRecords().map(x=>[x.id,x]));p.append(new Option('원본 연결 없음',''));for(const x of current.records.filter(x=>current.selectedIds.includes(x.id)&&JSON.stringify(by.get(x.id))===JSON.stringify(x)))p.append(new Option(x.title||x.id,x.id));s.append(new Option('보고서 후속 토의',''));if(current.marketContext){const m=readReportMarketContext(current.marketContext,{start:current.start,end:current.end,asOf:current.asOf,consent:true});for(const x of m.cases)s.append(new Option('12번 · '+researchIndexLabel(x.ticker)+' · '+researchModelLabel(x.modelId)+' · '+x.targetDate,x.key));for(const x of m.longScenarios)s.append(new Option('10번 · '+researchIndexLabel(x.context.ticker)+' · '+x.context.id+' · '+x.context.baseDate+' · '+x.context.months+'개월','long:'+x.key));}p.disabled=s.disabled=$('srFollowupDraft').disabled=false;}
 function clearExport(){exportEpoch++;clearFollowup();clearPrint();$('srCopyText').value='';$('srCopyFallback').hidden=true;$('srExportStatus').textContent='';$('srPrint').disabled=$('srCopy').disabled=true;}
 function enableExport(){clearExport();$('srPrint').disabled=$('srCopy').disabled=!$('srConsent').checked;refreshFollowup();}
 function invalidate(){current=null;clearExport();detail.replaceChildren();$('srSave').disabled=true;$('srDownload').disabled=true;}
 const controls=new Map();let scope=null;
 function changeSelection(action){try{selection=editReportSelection(selection,new Set(candidates.map(c=>c.id)),action);invalidate();renderSelected(action);}catch(e){status.textContent=e.message;renderSelected();}}
 function renderSelected(focus=null){const root=$('srSelected');root.replaceChildren();$('srSelectedCount').textContent='선택 '+selection.size+'건';for(const [id,{cb,s}] of controls){cb.checked=selection.has(id);if(selection.has(id))s.value=selection.get(id);}const rows=[...selection];for(const [i,[id,stance]] of rows.entries()){const c=candidates.find(x=>x.id===id);if(!c)continue;const row=el('article');row.className='claim';row.dataset.srSelectedId=id;row.append(el('h4',(i+1)+'. '+c.title),el('p',stanceNames[stance]));for(const [type,title,disabled] of [['up','위로 이동',i===0],['down','아래로 이동',i===rows.length-1],['exclude','제외',false]]){const b=btn(row,title,()=>changeSelection({type,id}));b.dataset.selectionAction=type;b.disabled=disabled;b.style.minHeight='44px';b.setAttribute('aria-label',c.title+' '+title);}btn(row,'원본 열기',()=>openOriginal(id));root.append(row);}if(focus&&['up','down'].includes(focus.type)){const row=[...root.children].find(x=>x.dataset.srSelectedId===focus.id);const b=row?.querySelector('[data-selection-action="'+focus.type+'"]');(b&&!b.disabled?b:row?.querySelector('button:not(:disabled)'))?.focus();}}
 function refreshCandidates(usePriority=false){invalidate();const nextScope=JSON.stringify([kind.value,end.value,kind.value==='custom'?start.value:null]);if(nextScope!==scope){selection.clear();scope=nextScope;}controls.clear();list.replaceChildren();try{const now=new Date().toISOString();candidates=reportCandidates(getRecords(),{kind:kind.value,end:end.value,start:start.value,asOf:now});let priorityNote='';if(usePriority){const raw=getPriorityTransfer();if(!raw)throw Error('주요 연구 검토 후보를 먼저 생성해 주세요');const p=readPriorityTransfer(raw,{asOf:now,consent:true});if(kstAlertDay(p.recordedAt)>end.value)throw Error('보고서 종료일 이후 연구 검토는 사용할 수 없습니다');const {ranked,unmatched}=alignReportPriorities(candidates,getRecords(),p);if(!p.freshForConsumer){priorityNote=' · 과거 위험 분석: 우선순위 적용 보류';}else{const ranks=new Map(ranked.map((x,i)=>[x.entryId,{i,reason:x.reasons.join(' / ')}]));candidates=candidates.map(c=>ranks.has(c.id)?{...c,reason:c.reason+' · 검토 후보: '+ranks.get(c.id).reason}:c).sort((a,b)=>(ranks.get(a.id)?.i??999)-(ranks.get(b.id)?.i??999));priorityNote=' · 우선 검토 후보 '+ranked.length+'건 · 원문 또는 상위 자료 불일치로 순위 보류 '+unmatched+'건 (자동 선택·근거 분류 없음)';}}selection=new Map([...selection].filter(([id])=>candidates.some(c=>c.id===id)));for(const c of candidates){const row=el('div');row.className='sr-candidate';const cb=el('input');cb.type='checkbox';const l=el('label',' '+c.title+' · '+c.reason+' · 기간 내 직접 피드백 '+c.directFeedback+'건 (연구 중요도와 별도)');l.prepend(cb);const s=el('select');s.setAttribute('aria-label',c.title+' 근거 분류');for(const [k,n] of Object.entries(stanceNames))s.append(new Option(n,k));s.value=selection.get(c.id)??'uncertain';controls.set(c.id,{cb,s});cb.onchange=()=>changeSelection({type:cb.checked?'include':'exclude',id:c.id,stance:s.value});s.onchange=()=>{if(cb.checked)changeSelection({type:'stance',id:c.id,stance:s.value});};row.append(l,s);btn(row,'원본 열기',()=>openOriginal(c.id));list.append(row);}renderSelected();status.textContent='후보 '+candidates.length+'건 · 직접 선택 (최대 50개)'+priorityNote;}catch(e){candidates=[];selection.clear();controls.clear();list.replaceChildren();renderSelected();status.textContent=e.message;}}
 function attachLongRecall(){
  detail.querySelector('[data-report-long-recall]')?.remove();
  if(!current||!$('srConsent').checked||!archive.some(x=>JSON.stringify(x)===JSON.stringify(current))||!current.marketContext?.longScenarios?.length)return;
  const r=current,area=el('details');area.dataset.reportLongRecall='true';area.style.overflowWrap='anywhere';
  const select=el('select');select.setAttribute('aria-label','보존 전망 선택');select.append(new Option('보존 전망 선택',''));
  for(const p of r.marketContext.longScenarios){const c=p.context;select.append(new Option(researchIndexLabel(c.ticker)+' · '+c.id+' · '+c.baseDate+' · '+c.months+'개월',JSON.stringify([c.ticker,c.id])));}
  const label=el('label',' 전체 연구 스냅샷(선택하지 않은 관련 연구·원문·URL 포함) 저장 확인 · 합성 로컬 검토 전용');const check=el('input');check.type='checkbox';label.prepend(check);
  const notice=el('p','');notice.setAttribute('role','status');
  const link=el('a','10번 전망 참조 재검토 열기 (새 탭)');link.href='long-risk-research.html#forecastReferences';link.target='_blank';link.rel='noopener noreferrer';
  area.append(el('summary','보존된 개별 전망을 10번에서 다시 검토'),el('p','보고서 v'+r.version+' · 선택한 전망의 전체 원본 파일을 저장한 뒤 10번에서 직접 열어 주세요. 전망·계좌 가정 자동 변경 없음.'),select,label);
  const download=btn(area,'선택 전망 원본 JSON 저장',()=>{try{
   if(current!==r||!area.isConnected)throw Error('현재 보고서 변경됨');
   const p=extractReportLongScenario(r,{archive,key:select.value,consent:$('srConsent').checked,exportConsent:check.checked});
   const url=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'})),a=el('a');a.href=url;a.download='INVESTLAB-report-'+r.id+'-v'+r.version+'-'+p.context.ticker+'-'+p.context.id+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);check.checked=false;download.disabled=true;notice.textContent='선택한 원본 저장 요청 완료 · 10번에서 수동 선택';
  }catch(e){notice.textContent=e.message;}});
  download.disabled=true;select.onchange=()=>{check.checked=false;download.disabled=true;notice.textContent='';};check.onchange=()=>{download.disabled=!check.checked||!select.value;};
  area.append(link,notice);detail.append(area);
 }
 function showWeeklyVersion(area,r){
  const panel=el('details');
  panel.id='srWeeklyVersion';
  panel.style.overflowWrap='anywhere';
  panel.append(el('summary','주간 화면 표시본과 발송 준비 파일 대조'));
  const output=el('p',''),result=el('p','');
  output.style.whiteSpace='pre-wrap';
  result.setAttribute('role','status');
  const input=el('input'),label=el('label','기존 주간 검토 JSON (선택) ');
  input.type='file';input.accept='.json,application/json';input.style.maxWidth='100%';
  label.append(input);
  let epoch=0;
  const active=()=>panel.isConnected&&$('srConsent').checked&&current?.id===r.id&&current.version===r.version;
  panel.ontoggle=()=>{
   if(!panel.open||!active()||output.textContent)return;
   try{output.textContent=weeklyScreenText(r,{asOf:new Date().toISOString(),requested:true,consent:true}).text;}
   catch(e){output.textContent=e.message;}
  };
  input.onchange=async()=>{
   const g=++epoch,file=input.files[0];result.textContent='';
   if(!file||!active())return;
   try{
    if(file.size>MAX_WEEKLY_REVIEW_BYTES)throw Error('주간 검토 파일 용량 초과');
    const raw=JSON.parse(await file.text());
    if(g!==epoch||!active())return;
    const match=await compareStoredWeeklyReview(raw,r,{asOf:new Date().toISOString(),consent:true});
    if(g!==epoch||!active())return;
    result.textContent='원본 일치 · v'+match.version+' · 검토 '+match.reviewedAt+' · 준비 기준 '+match.scheduledAt+
     ' · 실제 발송 없음 · '+match.marketReview.map(x=>researchIndexLabel(x.ticker)+' 자료 부족 사유 '+x.note).join(' / ')+' · '+match.contentHash;
   }catch(e){if(g===epoch&&active())result.textContent='대조 보류 · '+(e instanceof SyntaxError?'JSON 형식 오류':e.message);}
  };
  panel.append(el('p','선택한 버전만 대조합니다. 발송 이력이나 예약으로 등록하지 않습니다.'),label,result,output);
  area.append(panel);
 }
 function openSavedReport(r){if(!$('srConsent').checked){invalidate();status.textContent='합성 자료 이용 확인 필요';return;}current=structuredClone(r);renderReportDetail(detail,current);$('srSave').disabled=true;$('srDownload').disabled=!$('srConsent').checked;enableExport();status.textContent='보존된 버전 · 원본 덮어쓰기 없음';
 const n=reportVersionNeighbors(archive,r.id,r.version),area=el('section');area.id='srVersionHistory';area.append(el('h4','동일 보고서 수정 이력'),el('p','v'+r.version+' / '+n.total+'개 보존 버전 · 생성 '+r.asOf));
 const prev=btn(area,'이전 버전',()=>openSavedReport(n.previous)),next=btn(area,'다음 버전',()=>openSavedReport(n.next));prev.disabled=!n.previous;next.disabled=!n.next;
 if(n.previous){const c=compareReportVersionSelection(n.previous,r);area.append(el('p','이전 v'+n.previous.version+' 대비: 선택 추가 '+c.added.length+'건 · 제외 '+c.removed.length+'건 · 입장 분류 변경 '+c.stanceChanged.length+'건 · 순서 '+(c.orderChanged?'변경':'동일')+' · 안건 '+(c.agendaChanged?'변경':'동일')+' · 독립 검증 전'));const ctx=compareReportVersionContext(n.previous,r,{consent:true});const context=el('details');context.dataset.reportVersionContext='true';context.append(el('summary','당시 원본·전망·토론 변경 비교'),el('p','보존 원본 추가 '+ctx.added.length+'건 · 제외 '+ctx.removed.length+'건 · 같은 ID 내용 차이 '+ctx.changed.length+'건'),el('p','의견·AI 답변 보존: 이전 '+(ctx.previousDiscussionCaptured?'포함':'미포함')+' / 현재 '+(ctx.currentDiscussionCaptured?'포함':'미포함')));const fieldNames={references:'기존 전망 참고',overview:'시장 전망 경로',marketContext:'중장기 전망·이벤트·예측성과',contributions:'가설 검토성과',notices:'알림 기록'};for(const x of ctx.contextChanges)context.append(el('p',fieldNames[x.field]+' · '+(x.changed?'변경':'동일')+' · 이전 '+(x.previousPresent?'보존':'미연결')+' / 현재 '+(x.currentPresent?'보존':'미연결')));if(ctx.changed.length)context.append(el('p','동일 ID 내용 차이: '+ctx.changed.join(', ')+' · 원본 재확인 필요'));context.append(el('p','보존본 내용 비교 · 실제 원본 진위 및 독립 검증 전'));area.append(context);appendLongVersionComparison(area,n.previous,r);if(c.agendaChanged){const d=el('details');d.append(el('summary','이전·현재 안건 비교'),el('p','이전: '+n.previous.agenda),el('p','현재: '+r.agenda));area.append(d);}}
 if(r.kind==='weekly')showWeeklyVersion(area,r);
 detail.prepend(area);attachLongRecall();
 }
 const periodNav=el('div'),periodSelect=el('select');
 periodSelect.id='srPeriodPick';
 periodSelect.style.cssText='font-size:1rem;width:100%;min-height:44px';
 const periodLabel=el('label','조회 결과에서 기간 선택');
 periodLabel.htmlFor=periodSelect.id;
 periodNav.append(periodLabel,periodSelect);
 const older=btn(periodNav,'이전 기간',()=>movePeriod(1));
 const newer=btn(periodNav,'다음 기간',()=>movePeriod(-1));
 for(const b of [older,newer])b.style.cssText='font-size:1rem;min-height:44px';
 $('srArchiveCount').before(periodNav);
 let selectedPeriod='';
 function movePeriod(step){
  const index=periodSelect.selectedIndex;
  const target=periodSelect.options[index+step];
  if(target?.value){selectedPeriod=target.value;showArchive();}
 }
 periodSelect.onchange=()=>{selectedPeriod=periodSelect.value;showArchive();};
 function showArchive(){
  const allowed=$('srConsent').checked;
  if(!allowed)syncTargets();
  $('srArchiveExport').disabled=!archive.length||!allowed;
  saved.replaceChildren();
  periodNav.hidden=true;
  periodSelect.replaceChildren();
  for(const id of ['srFilterKind','srFrom','srTo','srQuery','srFilterVersions','srFilterOrder','srArchiveFile','srArchiveImport'])$(id).disabled=!allowed;
  const count=$('srArchiveCount');
  if(!allowed){selectedPeriod='';count.textContent='합성 자료 이용 확인 필요 · 보존 자료는 현재 탭에 유지';return;}
  let result;
  try{
   result=reportArchiveView(archive,{kind:$('srFilterKind').value,from:$('srFrom').value,to:$('srTo').value,query:$('srQuery').value,versions:$('srFilterVersions').value,order:$('srFilterOrder').value});
  }catch(e){count.textContent='조회 보류: '+e.message;return;}
  const periods=archivePeriods(result.rows);
  const active=periods.find(p=>p.key===selectedPeriod);
  if(!active)selectedPeriod='';
  periodSelect.append(new Option('조회 기간 전체',''));
  for(const p of periods){
   const when=p.start===p.end?p.end:p.start+' ~ '+p.end;
   periodSelect.append(new Option(p.label+' · '+when+' ('+p.count+'건)',p.key));
  }
  periodSelect.value=selectedPeriod;
  periodNav.hidden=!periods.length;
  const index=periodSelect.selectedIndex;
  older.disabled=index===0||index===periods.length;
  newer.disabled=index<=1;
  const rows=active?result.rows.filter(r=>r.kind===active.kind&&r.start===active.start&&r.end===active.end):result.rows;
  count.textContent='조회 '+result.matchedReports+'개 보고서 · '+result.matchedVersions+'개 버전 / 전체 '+result.totalReports+'개 보고서 · '+result.totalVersions+'개 버전'+(active?' · 선택 기간 '+rows.length+'건':'');
  for(const r of rows){
   const a=el('article');
   a.style.overflowWrap='anywhere';
   a.append(el('strong',r.label+' · '+r.start+' ~ '+r.end+' · v'+r.version),el('p','생성 '+r.asOf+' · '+r.id));
   btn(a,'당시 자료 보기',()=>openSavedReport(r));saved.append(a);
  }
  if(!rows.length)saved.append(el('p','조건에 맞는 보존 체험 보고서 없음 · 미확보 자료는 생성하지 않습니다.'));
 }

 $('srLoadCandidates').onclick=()=>refreshCandidates();
 const priorityButton=$('srPriorityCandidates');if(priorityButton)priorityButton.onclick=()=>refreshCandidates(true);
 for(const c of [kind,end,start])c.onchange=()=>{start.disabled=kind.value!=='custom';syncTargets();refreshCandidates();};start.disabled=true;
 $('srAgenda').oninput=invalidate;
 $('srRef').onchange=async()=>{invalidate();refs=[];const g=++token;try{const f=$('srRef').files[0];if(!f||f.size>8192)throw Error();const r=validateResearchReference(JSON.parse(await f.text()));if(g!==token)return;if(!r.sample)throw Error();refs=[r];status.textContent='가상 연구 참고 연결 · 실제 전망 미검증';}catch{if(g===token)status.textContent='합성 전망 참고파일만 허용';}};
 function clearOverview(){overviewToken++;overviewLoading=false;overviewError=false;overview=null;$('srOverviewFile').value='';$('srOverviewStatus').textContent='전망 경로 미연결';invalidate();}
 $('srOverviewClear').onclick=clearOverview;
 $('srOverviewFile').onchange=async()=>{const f=$('srOverviewFile').files[0];invalidate();overview=null;const g=++overviewToken;overviewLoading=true;overviewError=false;try{if(!f||f.size>MAX_REPORT_OVERVIEW_BYTES)throw Error('합성 전망 경로 파일 확인');const raw=JSON.parse(await f.text());if(g!==overviewToken)return;overview=readReportOverviewReference(raw,{asOf:new Date().toISOString(),end:end.value,consent:true}).packet;$('srOverviewStatus').textContent='08번 합성 전망 경로 연결 · 기준 '+overview.snapshot.asOf;}catch(e){if(g===overviewToken){overviewError=true;$('srOverviewStatus').textContent=e.message;}}finally{if(g===overviewToken)overviewLoading=false;}};
 function clearMarketContext(){contextToken++;contextPending=false;contextError=false;marketContext=null;for(const id of ['srEventFiles','srCaseFiles','srLongFiles'])$(id).value='';$('srContextStatus').textContent='시장 참고자료 미연결';invalidate();}
 $('srContextClear').onclick=clearMarketContext;
 for(const id of ['srEventFiles','srCaseFiles','srLongFiles'])$(id).onchange=()=>{contextToken++;marketContext=null;contextPending=false;contextError=true;invalidate();$('srContextStatus').textContent='선택 자료를 확인해 주세요';};
 $('srContextLoad').onclick=async()=>{invalidate();marketContext=null;contextError=true;const g=++contextToken;contextPending=true;try{if(!$('srConsent').checked)throw Error('합성 자료 이용 확인 필요');const events=[...$('srEventFiles').files],cases=[...$('srCaseFiles').files],longs=[...$('srLongFiles').files];if(events.length>6||cases.length>50||longs.length>12||events.length+cases.length+longs.length===0||[...events,...cases,...longs].reduce((n,f)=>n+f.size,0)>MAX_REPORT_CONTEXT_BYTES)throw Error('참고자료 개수 또는 용량 오류');const read=fs=>Promise.all(fs.map(async f=>JSON.parse(await f.text())));const raw={sample:true,events:await read(events),cases:await read(cases),...(longs.length?{longScenarios:await read(longs)}:{})};if(g!==contextToken||!$('srConsent').checked)return;const asOf=new Date().toISOString(),period=reportPeriod({kind:kind.value,end:end.value,start:start.value,asOf});const m=readReportMarketContext(raw,{...period,asOf,consent:true});marketContext=m.context;contextError=false;$('srContextStatus').textContent='합성 이벤트 '+m.events.length+'건 · 예측 사례 '+m.cases.length+'건 확인'+(m.longScenarios.length?' · 가상 전망 참조 '+m.longScenarios.length+'건':'');}catch(e){if(g===contextToken)$('srContextStatus').textContent=e.message;}finally{if(g===contextToken)contextPending=false;}};
 function clearContributions(){contributionToken++;contributionPending=false;contributionError=false;contributions=null;$('srContributionFiles').value='';$('srContributionStatus').textContent='가설 검토이력 미연결';invalidate();}
 $('srContributionClear').onclick=clearContributions;
 $('srContributionFiles').onchange=()=>{contributionToken++;contributionPending=false;contributionError=true;contributions=null;invalidate();$('srContributionStatus').textContent='선택한 검토이력을 확인해 주세요';};
 $('srContributionLoad').onclick=async()=>{
  invalidate();contributions=null;contributionError=true;const g=++contributionToken;contributionPending=true;
  try{
   const files=[...$('srContributionFiles').files];
   if(!$('srConsent').checked||files.length<1||files.length>5||files.reduce((n,f)=>n+f.size,0)>MAX_REPORT_CONTRIBUTION_BYTES)throw Error('합성 검토이력 1~5개 · 총 1.5MB 이하 및 이용 확인 필요');
   const raw=await Promise.all(files.map(async f=>JSON.parse(await f.text())));
   if(g!==contributionToken||!$('srConsent').checked)return;
   const asOf=new Date().toISOString(),period=reportPeriod({kind:kind.value,end:end.value,start:start.value,asOf});
   const v=readReportContributions(raw,{...period,asOf,consent:true,workspaceRecords:getRecords()});
   contributions=v.archives;contributionError=false;$('srContributionStatus').textContent='합성 가설 '+v.items.length+'건 연결 · 실제 검증·발송 없음';
  }catch(e){if(g===contributionToken)$('srContributionStatus').textContent='연결 보류: '+e.message;}finally{if(g===contributionToken)contributionPending=false;}
 };
 function targets(asOf){
  return reportRevisionTargets(archive,{kind:kind.value,...reportPeriod({kind:kind.value,end:end.value,start:start.value,asOf})});
 }
 function syncTargets(preferred){
  const picker=$('srTarget');
  picker.replaceChildren();
  picker.disabled=!$('srConsent').checked;
  if(picker.disabled)return;
  let rows=[];
  try{rows=targets(new Date().toISOString());}catch{/* incomplete date entry */}
  if(rows.length>1)picker.add(new Option('같은 기간의 수정 대상 선택',''));
  picker.add(new Option('별도 보고서로 생성','new'));
  for(const r of rows)picker.add(new Option('v'+r.version+' 수정 · '+(r.agenda||r.label).slice(0,36)+' · '+r.id,'id:'+r.id));
  if(preferred&&rows.some(r=>r.id===preferred))picker.value='id:'+preferred;
  else if(rows.length===1)picker.value='id:'+rows[0].id;
 }
 $('srTarget').onchange=invalidate;
 function preview(){
  invalidate();
  if(contributionPending||contributionError)throw Error('가설 검토이력 확인 또는 연결 해제 필요');if(contextPending||contextError)throw Error('시장 참고자료 확인 또는 연결 해제 필요');if(overviewLoading||overviewError)throw Error('전망 파일 확인 중이거나 오류가 있습니다. 다시 선택하거나 연결 해제해 주세요.');const asOf=new Date().toISOString();
  const target=$('srTarget').value;
  const prior=targets(asOf).find(r=>'id:'+r.id===target);
  if(!prior&&target!=='new')throw Error('보고서 원본을 선택하고 이용조건을 확인하세요.');
  current=assembleSharedReport({records:getRecords(),kind:kind.value,end:end.value,start:start.value,asOf,id:prior?.id??crypto.randomUUID(),version:(prior?.version??0)+1,selectedIds:[...selection.keys()],stances:Object.fromEntries(selection),references:refs,overview,marketContext,contributions:contributions===null?null:readReportContributions(contributions,{...reportPeriod({kind:kind.value,end:end.value,start:start.value,asOf}),asOf,consent:true,workspaceRecords:getRecords()}).archives,agenda:$('srAgenda').value,includeDiscussion:true},{consent:$('srConsent').checked});
  renderReportDetail(detail,current);
  $('srSave').disabled=false;enableExport();status.textContent='합성 초안 · 보관 전';
 }
 function save(){
  if(!current||!$('srConsent').checked||$('srSave').disabled)throw Error('보관할 초안을 확인하세요.');
  const next=appendReportVersion(archive,current);
  exportReportArchive(next,{asOf:new Date().toISOString(),consent:true});
  archive=next;
  selectedPeriod='';
  $('srSave').disabled=true;$('srDownload').disabled=false;
  showArchive();syncTargets(current.id);meeting.refresh();refreshFollowup();attachLongRecall();
  status.textContent='현재 탭에 버전 보존 · 서버 미연결 · v'+current.version+' · 목록 조회 조건에 따라 보이지 않을 수 있습니다.';
 }
 $('srBuild').onclick=()=>{try{preview();}catch(e){status.textContent=e.message;}};
 $('srSave').onclick=()=>{try{save();}catch(e){status.textContent=e.message;}};
 $('srGenerate').onclick=()=>{try{preview();save();}catch(e){status.textContent=e.message;}};
 $('srDownload').onclick=()=>{if(!current||!$('srConsent').checked)return;const u=URL.createObjectURL(new Blob([JSON.stringify(current)],{type:'application/json'}));const a=el('a');a.href=u;a.download='INVESTLAB-report-'+current.kind+'-'+current.end+'-v'+current.version+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 $('srConsent').onchange=()=>{if(!$('srConsent').checked){archiveEpoch++;token++;refs=[];$('srRef').value='';$('srArchiveFile').value='';$('srArchiveStatus').textContent='';clearOverview();clearMarketContext();clearContributions();invalidate();status.textContent='합성 자료 이용 확인 필요';}else if(current)enableExport();syncTargets();showArchive();};
 for(const id of ['srFollowupParent','srFollowupCase'])$(id).onchange=()=>{followupEpoch++;$('srFollowupStatus').textContent='';$('srFollowupDraft').disabled=false;};
 for(const id of ['srFollowupParent','srFollowupCase'])$(id).onchange=()=>{followupEpoch++;$('srFollowupStatus').textContent='';$('srFollowupDraft').disabled=!current||!$('srConsent').checked||!archive.some(x=>JSON.stringify(x)===JSON.stringify(current));};
 $('srFollowupDraft').onclick=async()=>{const g=++followupEpoch;try{if(!current||!$('srConsent').checked)throw Error('합성 자료 이용 확인');$('srFollowupDraft').disabled=true;const selected=$('srFollowupCase').value,parent=$('srFollowupParent').value;const d=await prepareReportFollowup(current,{archive,records:getRecords(),requestId:crypto.randomUUID(),asOf:new Date().toISOString(),mode:selected.startsWith('long:')?'long-scenario':selected?'performance':'discussion',caseKey:selected&&!selected.startsWith('long:')?selected:null,scenarioKey:selected.startsWith('long:')?selected.slice(5):null,parentIds:parent?[parent]:[],consent:true});if(g!==followupEpoch||!$('srConsent').checked)return;composeDraft(d);$('srFollowupStatus').textContent='공동 연구 작성란 연결 · 미리보기와 등록 확인 필요';}catch(e){if(g===followupEpoch)$('srFollowupStatus').textContent=e.message;}finally{if(g===followupEpoch)$('srFollowupDraft').disabled=false;}};
 $('srCopy').onclick=async()=>{if(!current||!$('srConsent').checked)return;const g=++exportEpoch;try{const value=reportCopyText(current,{consent:true});$('srCopyFallback').hidden=true;$('srCopyText').value='';try{if(!navigator.clipboard?.writeText)throw Error('clipboard');await navigator.clipboard.writeText(value);if(g===exportEpoch)$('srExportStatus').textContent='선택 보고서 텍스트 복사 완료 · 외부 자동 전송 없음';}catch{if(g!==exportEpoch)return;$('srCopyText').value=value;$('srCopyFallback').hidden=false;$('srCopyText').focus();$('srCopyText').select();$('srExportStatus').textContent='자동 복사 불가 · 선택된 텍스트를 직접 복사하세요';}}catch(e){if(g===exportEpoch)$('srExportStatus').textContent=e.message;}};
 function printContent(source,message,meetingSummary=false){
  try{clearPrint();const print=el('article');print.id='srPrintRoot';if(meetingSummary)print.dataset.meeting='true';const copy=source.cloneNode(true);copy.querySelector('[data-report-long-recall]')?.remove();copy.removeAttribute('id');for(const n of copy.querySelectorAll('details'))n.open=true;for(const s of copy.querySelectorAll('select')){const p=el('span',s.selectedOptions[0]?.textContent??'');s.replaceWith(p);}for(const n of copy.querySelectorAll('button,input,textarea'))n.remove();for(const n of copy.querySelectorAll('[id]'))n.removeAttribute('id');print.append(copy);document.body.append(print);document.body.classList.add('sr-print-active');message.textContent='인쇄 대화상자에서 A4 또는 PDF 저장 선택';window.print();}catch(e){clearPrint();message.textContent=e.message;}
 }
 $('srPrint').onclick=()=>{try{if(!current||!$('srConsent').checked)return;readSharedReport(current,{consent:true});printContent(detail,$('srExportStatus'));}catch(e){clearPrint();$('srExportStatus').textContent=e.message;}};
 for(const id of ['srFilterKind','srFrom','srTo','srQuery','srFilterVersions','srFilterOrder'])$(id).addEventListener(id==='srQuery'?'input':'change',()=>{selectedPeriod='';showArchive();});
 $('srArchiveFile').onchange=()=>{archiveEpoch++;$('srArchiveStatus').textContent='선택 파일 확인 후 추가하세요';};
 $('srArchiveImport').onclick=async()=>{const g=++archiveEpoch;try{const files=[...$('srArchiveFile').files];if(!$('srConsent').checked||!files.length||files.length>100||files.reduce((n,f)=>n+f.size,0)>MAX_REPORT_ARCHIVE_BYTES)throw Error('합성 자료 이용 확인 및 보관 파일 필요');const raw=await Promise.all(files.map(async f=>JSON.parse(await f.text())));if(g!==archiveEpoch||!$('srConsent').checked)return;const result=mergeReportFiles(archive,raw,{asOf:new Date().toISOString(),consent:true});archive=result.archive;invalidate();syncTargets();showArchive();meeting.refresh();$('srArchiveFile').value='';$('srArchiveStatus').textContent='추가 '+result.added+'건 · 동일 원본 유지 '+result.unchanged+'건 · 현재 탭';}catch(e){if(g===archiveEpoch)$('srArchiveStatus').textContent='복원 보류: '+e.message;}};
 $('srArchiveExport').onclick=()=>{try{const p=exportReportArchive(archive,{asOf:new Date().toISOString(),consent:$('srConsent').checked});const u=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'})),a=el('a');a.href=u;a.download='INVESTLAB-report-archive.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);$('srArchiveStatus').textContent='합성 보관 파일 저장 요청 완료';}catch(e){$('srArchiveStatus').textContent=e.message;}};
 $('srClear').onclick=reset;
 function reset(){token++;archiveEpoch++;$('srArchiveFile').value='';$('srArchiveStatus').textContent='';clearOverview();clearMarketContext();clearContributions();archive=[];$('srFilterVersions').value='all';$('srFilterOrder').value='generated';for(const id of ['srFilterKind','srFrom','srTo','srQuery'])$(id).value='';$('srConsent').checked=false;meeting.reset();refs=[];candidates=[];selection.clear();scope=null;controls.clear();renderSelected();invalidate();list.replaceChildren();$('srRef').value='';$('srAgenda').value='';$('srConsent').checked=false;status.textContent='체험 보고서 초기화';showArchive();}
 syncTargets();showArchive();meeting.refresh();return {reset,refreshMeeting:meeting.refresh};
}
export function attachDailyReportReader(){
 const input=$('dailyReportFile');if(!input)return;let token=0;const root=$('dailyReportResult'),status=$('dailyReportStatus');
 function clear(){token++;root.replaceChildren();status.textContent='실제 최신 뉴스 미연결';}
 $('dailyReportConsent').onchange=()=>{clear();if(!$('dailyReportConsent').checked)input.value='';input.disabled=!$('dailyReportConsent').checked;};
 $('dailyReportClear').onclick=()=>{clear();input.value='';$('dailyReportConsent').checked=false;input.disabled=true;};
 input.onchange=async()=>{clear();const g=token;try{const f=input.files[0];if(!f||f.size>MAX_REPORT_BYTES||!$('dailyReportConsent').checked)throw Error();const raw=JSON.parse(await f.text());if(g!==token)return;const daily=readDailyHeadlines(raw,{consent:true});const draft=el('div');renderReportDetail(draft,daily.report,{short:true,daily});root.replaceChildren(...draft.childNodes);status.textContent='선택한 일간 합성 보고서 · 실제 최신 헤드라인 아님';}catch{if(g===token)status.textContent='일간 합성 보고서 파일 규격 확인';}};
}
attachDailyReportReader();

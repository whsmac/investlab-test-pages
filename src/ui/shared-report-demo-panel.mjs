import {reportCandidates,assembleSharedReport,appendReportVersion,searchSharedReports,readSharedReport,MAX_REPORT_BYTES} from '../analysis/shared-report-demo.mjs';
import {validateResearchReference} from '../analysis/research-scenario-reference.mjs';
import {kstAlertDay} from '../analysis/phase2-alert-policy.mjs';
import {readPriorityTransfer} from '../analysis/shared-priority-transfer-review.mjs';
import {readReportOverviewReference,MAX_REPORT_OVERVIEW_BYTES} from '../analysis/shared-report-overview-reference.mjs';
import {appendReportOverview} from './shared-report-overview-panel.mjs';
const $=id=>document.getElementById(id),el=(tag,s)=>{const e=document.createElement(tag);if(s!==undefined)e.textContent=s;return e;};
function btn(root,text,fn){const b=el('button',text);b.type='button';b.onclick=fn;root.append(b);return b;}
const stanceNames={support:'지지 근거 (수동 분류)',counter:'반대 근거 (수동 분류)',uncertain:'중립·미확인'};
export function renderReportDetail(root,r,{short=false}={}){
 root.replaceChildren(el('h3',r.label+' · '+r.start+' ~ '+r.end+' · v'+r.version),el('p','합성 연구자료 · 생성 '+r.asOf+' · 실제 발송 없음'),el('p','최신 급등·급락 전망: 자료 부족 · 실제 검증된 신호 또는 위험수준 없음이라는 뜻이 아닙니다.'));
 if(r.overview)appendReportOverview(root,r.overview,{asOf:r.asOf,end:r.end});
 if(r.references.length)for(const f of r.references)root.append(el('p','가상 기존 연구 참고 · '+f.ticker+' · 기준 '+f.asOf+' · '+f.horizon+'후보 관측일 · 모델 '+f.model+' · 중앙값 '+f.historicalMedianPct+'% · 사례 '+f.matchCount+'개'));
 root.append(el('p','시장·위험·기관전망·예측성과·예정 이벤트: 실제 원본 연결 미완료'),el('p','선택 '+r.selectedIds.length+'개 · 고유 최초 원본 '+r.rootCount+'개 (독립 증거 아님)'));
 const by=new Map(r.records.map(x=>[x.id,x]));
 for(const group of ['support','counter','uncertain']){
  const ids=r.selectedIds.filter(x=>r.stances[x]===group);if(!ids.length)continue;root.append(el('h4',stanceNames[group]));
  for(const id of ids){const row=by.get(id),d=el('details');d.append(el('summary',row.title||row.body.slice(0,70)),el('p',row.body),el('p','합성 원본 '+id+' · '+row.created_at+' · 작성자 '+row.author_id));for(const parent of row.parent_ids){const p=by.get(parent);d.append(el('p','연결 원본: '+(p.title||p.body.slice(0,70))+' · '+p.body));}root.append(d);}
 }
 if(r.notices.length){root.append(el('h4','가상 알림 기록'));for(const n of r.notices)root.append(el('p',n.title+' · v'+n.version+' · '+n.status));}
 if(!short)root.append(el('h4','핵심 토의 안건'),el('p',r.agenda||'직접 정할 안건 없음 · 추가 검토 필요'));
}
export function attachSharedReportWorkspace({getRecords,openOriginal,getPriorityTransfer=()=>null}){
 let archive=[],current=null,refs=[],overview=null,overviewToken=0,overviewLoading=false,overviewError=false,candidates=[],selection=new Map(),token=0;
 const kind=$('srKind'),end=$('srEnd'),start=$('srStart'),status=$('srStatus'),list=$('srCandidates'),detail=$('srDetail'),saved=$('srArchive');
 end.value=kstAlertDay(new Date().toISOString());start.value=end.value;
 function invalidate(){current=null;detail.replaceChildren();$('srSave').disabled=true;$('srDownload').disabled=true;}
 function refreshCandidates(usePriority=false){invalidate();selection.clear();list.replaceChildren();try{const now=new Date().toISOString();candidates=reportCandidates(getRecords(),{kind:kind.value,end:end.value,start:start.value,asOf:now});let priorityNote='';if(usePriority){const raw=getPriorityTransfer();if(!raw)throw Error('주요 연구 검토 후보를 먼저 생성해 주세요');const p=readPriorityTransfer(raw,{asOf:now,consent:true});if(kstAlertDay(p.recordedAt)>end.value)throw Error('보고서 종료일 이후 연구 검토는 사용할 수 없습니다');const allowed=new Set(candidates.map(c=>c.id));const ranked=p.selection.candidates.filter(x=>allowed.has(x.entryId));if(!p.freshForConsumer){priorityNote=' · 과거 위험 분석: 우선순위 적용 보류';}else{const ranks=new Map(ranked.map((x,i)=>[x.entryId,{i,reason:x.reasons.join(' / ')}]));candidates=candidates.map(c=>ranks.has(c.id)?{...c,reason:c.reason+' · 검토 후보: '+ranks.get(c.id).reason}:c).sort((a,b)=>(ranks.get(a.id)?.i??999)-(ranks.get(b.id)?.i??999));priorityNote=' · 우선 검토 후보 '+ranked.length+'건 (자동 선택·근거 분류 없음)';}}for(const c of candidates){const row=el('div');row.className='sr-candidate';const cb=el('input');cb.type='checkbox';const l=el('label',' '+c.title+' · '+c.reason);l.prepend(cb);const s=el('select');s.setAttribute('aria-label',c.title+' 근거 분류');for(const [k,n] of Object.entries(stanceNames))s.append(new Option(n,k));s.value='uncertain';cb.onchange=()=>{if(cb.checked&&selection.size>=50){cb.checked=false;return;}if(cb.checked)selection.set(c.id,s.value);else selection.delete(c.id);invalidate();};s.onchange=()=>{if(cb.checked)selection.set(c.id,s.value);invalidate();};row.append(l,s);btn(row,'원본 열기',()=>openOriginal(c.id));list.append(row);}status.textContent='후보 '+candidates.length+'건 · 직접 선택 (최대 50개)'+priorityNote;}catch(e){status.textContent=e.message;}}
 function showArchive(){saved.replaceChildren();let results;try{results=searchSharedReports(archive,{kind:$('srFilterKind').value,from:$('srFrom').value,to:$('srTo').value,query:$('srQuery').value});}catch(e){saved.textContent=e.message;return;}for(const r of results){const a=el('article');a.append(el('strong',r.label+' · '+r.start+' ~ '+r.end+' · v'+r.version));btn(a,'당시 자료 보기',()=>{current=structuredClone(r);renderReportDetail(detail,current);$('srSave').disabled=true;$('srDownload').disabled=false;status.textContent='보존된 버전 · 원본 덮어쓰기 없음';});saved.append(a);}if(!results.length)saved.append(el('p','저장된 체험 보고서 없음'));}
 $('srLoadCandidates').onclick=()=>refreshCandidates();
 const priorityButton=$('srPriorityCandidates');if(priorityButton)priorityButton.onclick=()=>refreshCandidates(true);
 for(const c of [kind,end,start])c.onchange=()=>{start.disabled=kind.value!=='custom';refreshCandidates();};start.disabled=true;
 $('srAgenda').oninput=invalidate;
 $('srRef').onchange=async()=>{invalidate();refs=[];const g=++token;try{const f=$('srRef').files[0];if(!f||f.size>8192)throw Error();const r=validateResearchReference(JSON.parse(await f.text()));if(g!==token)return;if(!r.sample)throw Error();refs=[r];status.textContent='가상 연구 참고 연결 · 실제 전망 미검증';}catch{if(g===token)status.textContent='합성 전망 참고파일만 허용';}};
 function clearOverview(){overviewToken++;overviewLoading=false;overviewError=false;overview=null;$('srOverviewFile').value='';$('srOverviewStatus').textContent='전망 경로 미연결';invalidate();}
 $('srOverviewClear').onclick=clearOverview;
 $('srOverviewFile').onchange=async()=>{const f=$('srOverviewFile').files[0];invalidate();overview=null;const g=++overviewToken;overviewLoading=true;overviewError=false;try{if(!f||f.size>MAX_REPORT_OVERVIEW_BYTES)throw Error('합성 전망 경로 파일 확인');const raw=JSON.parse(await f.text());if(g!==overviewToken)return;overview=readReportOverviewReference(raw,{asOf:new Date().toISOString(),end:end.value,consent:true}).packet;$('srOverviewStatus').textContent='08번 합성 전망 경로 연결 · 기준 '+overview.snapshot.asOf;}catch(e){if(g===overviewToken){overviewError=true;$('srOverviewStatus').textContent=e.message;}}finally{if(g===overviewToken)overviewLoading=false;}};
 $('srBuild').onclick=()=>{try{invalidate();if(overviewLoading||overviewError)throw Error('전망 파일 확인 중이거나 오류가 있습니다. 다시 선택하거나 연결 해제해 주세요.');const asOf=new Date().toISOString();const prior=archive.filter(r=>r.kind===kind.value&&r.end===end.value&&(kind.value!=='custom'||r.start===start.value)).at(-1);current=assembleSharedReport({records:getRecords(),kind:kind.value,end:end.value,start:start.value,asOf,id:prior?.id??crypto.randomUUID(),version:(prior?.version??0)+1,selectedIds:[...selection.keys()],stances:Object.fromEntries(selection),references:refs,overview,agenda:$('srAgenda').value},{consent:$('srConsent').checked});renderReportDetail(detail,current);$('srSave').disabled=false;status.textContent='합성 초안 생성 · 저장 전 확인';}catch(e){status.textContent=e.message;}};
 $('srSave').onclick=()=>{try{archive=appendReportVersion(archive,current);$('srSave').disabled=true;$('srDownload').disabled=false;showArchive();status.textContent='현재 탭에 버전 보존 · 서버 미연결';}catch(e){status.textContent=e.message;}};
 $('srDownload').onclick=()=>{if(!current||!$('srConsent').checked)return;const u=URL.createObjectURL(new Blob([JSON.stringify(current)],{type:'application/json'}));const a=el('a');a.href=u;a.download='INVESTLAB-report-'+current.kind+'-'+current.end+'-v'+current.version+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);};
 $('srConsent').onchange=()=>{if(!$('srConsent').checked)invalidate();};
 for(const id of ['srFilterKind','srFrom','srTo','srQuery'])$(id).addEventListener(id==='srQuery'?'input':'change',showArchive);
 $('srClear').onclick=reset;
 function reset(){token++;clearOverview();archive=[];refs=[];candidates=[];selection.clear();invalidate();list.replaceChildren();$('srRef').value='';$('srAgenda').value='';$('srConsent').checked=false;status.textContent='체험 보고서 초기화';showArchive();}
 showArchive();return {reset};
}
export function attachDailyReportReader(){
 const input=$('dailyReportFile');if(!input)return;let token=0;const root=$('dailyReportResult'),status=$('dailyReportStatus');
 function clear(){token++;root.replaceChildren();status.textContent='실제 최신 뉴스 미연결';}
 $('dailyReportConsent').onchange=()=>{clear();if(!$('dailyReportConsent').checked)input.value='';input.disabled=!$('dailyReportConsent').checked;};
 $('dailyReportClear').onclick=()=>{clear();input.value='';$('dailyReportConsent').checked=false;input.disabled=true;};
 input.onchange=async()=>{clear();const g=token;try{const f=input.files[0];if(!f||f.size>MAX_REPORT_BYTES||!$('dailyReportConsent').checked)throw Error();const r=readSharedReport(JSON.parse(await f.text()),{consent:true});if(g!==token)return;if(r.kind!=='daily')throw Error();renderReportDetail(root,r,{short:true});status.textContent='선택한 일간 합성 보고서 · 실제 최신 헤드라인 아님';}catch{if(g===token)status.textContent='일간 합성 보고서 파일 규격 확인';}};
}
attachDailyReportReader();

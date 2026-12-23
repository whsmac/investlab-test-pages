import {researchIndexLabel} from './phase2-research-display.mjs';
import {forecastResearchCandidates,captureForecastReferences,reviewForecastReferences,discussionChecklist,prepareDiscussion} from '../analysis/phase2-forecast-references.mjs';
import {reviewNotebook} from '../analysis/phase2-event-notebook.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={'used':'활용 선언','not-used':'미활용 선언',upward:'상향 근거',downward:'하향 근거',mixed:'상충 근거',uncertainty:'불확실성',none:'영향 없음',same:'동일 버전','review-needed':'새 버전 · 재검토 필요','changed-prefix':'기존 내용 불일치 · 재검토 필요',missing:'기존 버전 미확보','not-compared':'비교 자료 없음'};
let scenario=null,notebook=null,packet=null,choices=[],epoch=0;
const opts=()=>({consent:$('frConsent').checked,asOf:new Date().toISOString()});
function option(s,v,t){const e=add(s,'option',t);e.value=v;}
function draft(){choices=[];$('frChoices').replaceChildren();$('frReason').value='';$('frId').value='';$('frCutoff').value='';$('frDisposition').value='used';$('frImpact').value='none';}
let candidates=[];
const availability=document.createElement('p');
availability.id='frAvailability';availability.setAttribute('role','status');
$('frResearch').closest('label').parentElement.after(availability);
function describe(s){
 return '가용 지지 '+s.supports+'건 · 반대 '+s.contradicts+'건 · 맥락 '+s.context+'건 · 가용 미확인 '+s.unknown+'건 · 분야 '+(s.domains.join(', ')||'미확인');
}
function records(){
 const s=$('frResearch'),id=s.value,version=$('frVersion').value;
 s.replaceChildren();option(s,'','연구 선택');candidates=[];availability.replaceChildren();
 if(notebook&&scenario&&opts().consent){
  const raw=$('frCutoff').value.trim(),cutoff=raw||scenario.baseDate+'T00:00:00Z';
  try{
   candidates=forecastResearchCandidates(scenario,cutoff,notebook,opts());
   for(const r of candidates)option(s,r.id,r.id+' · '+r.title);
   if(candidates.some(x=>x.id===id))s.value=id;
   add(availability,'span',(raw?'전망 기준시각':'시각 입력 전 UTC 기준일 0시')+' · '+researchIndexLabel(scenario.ticker)+' 연구 후보 '+candidates.length+'건 · 출처 독립 검증 전');
  }catch{availability.textContent='전망 기준일에 해당하는 UTC 기준시각과 연구 자료를 확인하세요.';}
 }
 versions(version);showChoices();
}
function versions(preferred){
 const s=$('frVersion');s.replaceChildren();
 const r=candidates.find(x=>x.id===$('frResearch').value);
 for(const v of r?.versions??[])option(s,String(v.version),'v'+v.version+' · '+v.recordedAt);
 if(r)s.value=r.versions.some(x=>String(x.version)===preferred)?preferred:String(r.versions.at(-1).version);
 showAvailability();
}
function showAvailability(){
 $('frEvidencePreview')?.remove();
 const v=candidates.find(x=>x.id===$('frResearch').value)?.versions.find(x=>String(x.version)===$('frVersion').value);
 if(v)add(availability,'span',' · '+describe(v.summary)+(v.summary.canUse?'':' · 근거 없음 또는 가용 미확인으로 미활용 선언만 가능')).id='frEvidencePreview';
}
$('frCutoff').addEventListener('input',records);
$('frVersion').onchange=showAvailability;
function showChoices(){const root=$('frChoices');root.replaceChildren();for(const c of choices){const valid=candidates.some(r=>r.id===c.researchId&&r.versions.some(v=>v.version===c.version));
 const p=add(root,'p',valid?c.researchId+' v'+c.version+' · '+labels[c.disposition]+' · '+labels[c.impact]+' · '+c.reason+' ':'현재 기준시각에서 확인 불가 · 보존 전 기준시각을 복원하거나 제외하세요. ');const b=add(p,'button','제외');b.type='button';b.onclick=()=>{choices=choices.filter(x=>x.researchId!==c.researchId);showChoices();};}}
let savedReview=null;
export function savedForecastReview(){return savedReview;}
function updateSavedReview(review){
 savedReview=review;
 document.dispatchEvent(new Event('investlab-forecast-review-change'));
}
function render(){$('frAgenda').replaceChildren();$('frAgendaRun').disabled=!packet;const root=$('frOutput');root.replaceChildren();$('frExport').disabled=!packet;if(!packet){updateSavedReview(null);return;}const r=reviewForecastReferences(packet,notebook,opts()),c=r.context;updateSavedReview(r);
 add(root,'p','보존된 가상 전망 '+c.id+' · '+researchIndexLabel(c.ticker)+' · '+c.baseDate+' · '+c.months+'개월 · UTC 기준 '+c.cutoff);
 add(root,'p','당시 지수 가정: 낙관 '+c.indexAssumptions.optimistic+'% · 기준 '+c.indexAssumptions.base+'% · 비관 '+c.indexAssumptions.pessimistic+'%');
 add(root,'p',r.reviewNeeded?'재검토 대상 있음 · 원래 전망 자동 수정 없음':'새 버전 여부: '+(notebook?'변경 대상 없음':'비교 자료 미연결'));
 if(r.repeatedClaims.length){const d=add(root,'details');d.open=true;d.id='frRepeatedClaims';add(d,'summary','중복 출처·동일 주장 재검토 '+r.repeatedClaims.length+'건');add(d,'p','여러 활용 연구에서 출처 URL·판·주장이 그대로 반복된 후보입니다. 같은 위험요인인지 판단 후 반영 중복을 피하십시오. 수치·가정·원래 기록 자동 변경 없음.');for(const g of r.repeatedClaims){add(d,'p',g.sourceVersion+' · '+g.sourceUrl+' · '+g.claim);for(const o of g.occurrences)add(d,'p',o.researchId+' v'+o.version+' · '+o.evidenceId+' · '+o.domainId+' · '+o.stance+' · '+labels[o.impact]);if(g.conflictingStance||g.conflictingImpact)add(d,'p','정반대·상이한 선언 포함 — 판단근거 재검토');}}
 if(notebook){const nr=r.newResearch,d=add(root,'details');d.id='frNewResearch';d.open=nr.candidates.length>0||nr.prefixConflictCount>0;add(d,'summary','신규 연구 재검토 후보 '+nr.candidates.length+'건 · 관련성 미판정 '+nr.unassessedCount+'건 · 원 이력 불일치 '+nr.prefixConflictCount+'건');add(d,'p','기존 선택 밖 동일 지수의 기준시각 이후 기록을 명시 연결 또는 선언 위험분야 일치로 검토합니다. 관련성·원문 미검증이며 전망 가정이나 수치를 자동 수정하지 않습니다.');for(const x of nr.candidates){const p=add(d,'p',x.researchId+' v'+x.version+' · '+x.eventDate+' · '+(x.newRecord?'신규 연구':'기존 미선택 연구 갱신')+' · '+[x.linked?'명시 연결':null,x.sharedDomains.length?'동일 선언 분야 '+x.sharedDomains.join(', '):null].filter(Boolean).join(' / ')+' · 새 근거 '+x.addedEvidence+'건 · 반대 근거 '+x.newCounterEvidence+'건 · 가용시각 미확인 '+x.unknownAvailability+'건 · 당시 활용 주장과 일치 '+x.reusedEvidence+'건');p.dataset.forecastNewResearch=x.researchId;}}
 for(const x of r.rows){const d=add(root,'details');d.open=true;add(d,'summary',x.researchId+' v'+x.version+' · '+labels[x.disposition]+' · '+labels[x.status]);add(d,'p',x.title+' · '+x.event.date+' · '+labels[x.impact]+' · '+x.reason);add(d,'p','당시 선택 버전 · '+describe(x.atCapture));
  if(x.savedVersion>x.version)add(d,'p','당시 미선택 v'+(x.version+1)+'~v'+x.savedVersion+' · '+describe(x.unselectedAtCutoff));
  if(x.reusedEvidence)add(d,'p','추가 근거 중 당시 활용 주장과 일치 '+x.reusedEvidence+'건 · 출처 URL·판·주장이 같은 항목은 중복 반영 주의');
  const gap=x.firstMismatchVersion?'최초 불일치 v'+x.firstMismatchVersion:x.firstMissingVersion?'최초 누락 v'+x.firstMissingVersion:'비교 자료 미연결';
  const delta=x.comparisonAvailable?'기준시각 이후 새 근거 '+x.addedEvidence+'건 · 새 반대 근거 '+x.newCounterEvidence+'건':gap+' · 새 근거 및 반대 근거 집계 보류';
  add(d,'p','당시 선언 근거 '+x.evidenceCount+'건 · '+delta+' · 비교 최신 버전 '+(x.latestVersion??'미확인'));
 }
 $('frStatus').textContent='로컬 전망 참조 검토 · 실제 전망/원문/작성시각 미인증 · 자동 반영 없음';
}
function reset(){updateSavedReview(null);++epoch;notebook=null;packet=null;$('frConsent').checked=false;$('frNotebook').value='';$('frPacket').value='';$('frNotebook').disabled=$('frPacket').disabled=true;$('frForm').disabled=true;$('frOutput').replaceChildren();$('frAgenda').replaceChildren();$('frAgendaRun').disabled=true;$('frExport').disabled=true;draft();records();$('frStatus').textContent='자료 이용조건 확인 필요';}
export function setForecastScenario(r){scenario=r&&r.rows.every(x=>Number.isFinite(x.indexReturnPct))?{ticker:r.ticker,baseDate:r.baseDate,months:r.months,indexAssumptions:Object.fromEntries(r.rows.map(x=>[x.scenario,x.indexReturnPct]))}:null;draft();records();$('frScenario').textContent=scenario?'현재 가상 시나리오 '+researchIndexLabel(scenario.ticker)+' · '+scenario.baseDate+' · '+scenario.months+'개월':'상단 가상 시나리오 계산 후 신규 참조 기록 가능';}
$('frConsent').onchange=()=>{if(!$('frConsent').checked){reset();return;}$('frForm').disabled=false;$('frNotebook').disabled=$('frPacket').disabled=false;$('frStatus').textContent='연구기록 또는 보존 전망 참조 파일 선택';};
async function load(id,kind){const f=$(id).files[0],n=++epoch;$(id).value='';try{if(!f||f.size>8000000||!opts().consent)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!opts().consent)return;if(kind==='notebook'){reviewNotebook(p,opts());notebook=p;choices=[];showChoices();records();}else{if(packet)throw Error('기존 보존 참조를 저장하고 초기화한 후 다른 파일을 열 수 있습니다.');reviewForecastReferences(p,notebook,opts());packet=p;}render();if(!packet)$('frStatus').textContent='연구기록 연결 · 판단근거 선택 가능';}catch(e){if(n===epoch)$('frStatus').textContent='열기 보류: '+e.message;}}
$('frNotebook').onchange=()=>load('frNotebook','notebook');$('frPacket').onchange=()=>load('frPacket','packet');$('frResearch').onchange=()=>versions();
$('frAdd').onclick=()=>{try{if(!notebook||!$('frResearch').value||!$('frVersion').value||!$('frReason').value.trim())throw Error('연구·버전·판단근거 선택');if(choices.length>=20||choices.some(c=>c.researchId===$('frResearch').value))throw Error('중복 또는 최대 20개 제한');const c={researchId:$('frResearch').value,version:Number($('frVersion').value),disposition:$('frDisposition').value,impact:$('frDisposition').value==='not-used'?'none':$('frImpact').value,reason:$('frReason').value.trim()};if(c.disposition==='used'&&!candidates.find(x=>x.id===c.researchId)?.versions.find(v=>v.version===c.version)?.summary.canUse)throw Error('활용 근거 없음 또는 가용시각 미확인');choices.push(c);showChoices();$('frReason').value='';}catch(e){$('frStatus').textContent='추가 보류: '+e.message;}};
$('frCapture').onclick=()=>{try{if(!scenario||!notebook)throw Error('상단 가상 시나리오 계산 및 연구기록 연결 필요');if(packet)throw Error('기존 보존 참조를 저장하고 초기화한 후 새 기록을 생성하세요.');packet=captureForecastReferences({id:$('frId').value.trim(),...scenario,cutoff:$('frCutoff').value.trim()},choices,notebook,opts());++epoch;render();}catch(e){$('frStatus').textContent='보존 보류: '+e.message;}};
$('frExport').onclick=()=>{if(!packet||!opts().consent)return;const u=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-local-forecast-references.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$('frAgendaRun').onclick=()=>{const root=$('frAgenda');root.replaceChildren();try{const a=prepareDiscussion(packet,notebook,{...opts(),period:$('frAgendaPeriod').value});add(root,'p',(a.period==='monthly'?'월간':'분기')+' 토의 준비 · '+researchIndexLabel(a.ticker)+' · '+a.baseDate+' · 로컬 검토용 (게시 전 별도 확인)');for(const x of a.items){add(root,'p',x.researchId+' v'+x.version+' · '+x.eventDate+' · '+labels[x.disposition]+' · '+labels[x.impact]+' · '+labels[x.status]+' · '+x.question);}for(const x of a.newResearch)add(root,'p',x.researchId+' v'+x.version+' · '+x.eventDate+' · 신규 연구 재검토 · '+(x.linked?'명시 연결 ':'')+x.sharedDomains.join(', ')+' · '+x.question);}catch(e){add(root,'p','토의 준비 보류: '+e.message);}};$('frAgendaPeriod').onchange=()=>{$('frAgenda').replaceChildren();};$('frClear').onclick=reset;for(const q of discussionChecklist())add($('frDiscussion'),'li',q);reset();setForecastScenario(null);

// Static local handoff target: no source file or assumptions are applied automatically.
if(location.hash==='#forecastReferences')document.querySelector('#forecastReferences > details').open=true;

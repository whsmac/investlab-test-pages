import {reviewExternalReportReferences} from '../analysis/phase2-external-report-reference.mjs';
const $=id=>document.getElementById(id),consent=$('erConsent'),file=$('erFile'),status=$('erStatus'),root=$('erResults'),section=$('externalReportLocalReview');
let epoch=0;
function add(parent,tag,text){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n}
function reset(){++epoch;consent.checked=false;file.disabled=true;file.value='';root.replaceChildren();status.textContent='자료 미연결'}
const states={'local-declaration':'로컬 선언','rights-review':'이용권한 검토 필요','availability-review':'가용시각 검토 필요','ambiguous-publication':'동시 발표 상충'};
function render(r){
 status.textContent=(r.classification==='synthetic'?'합성자료 (기능 검증용)':'사용자 제공 미검증 자료')+' · 확인된 신호 0건 · 공동 보고서 변경 없음';
 const p=r.reportRef;
 add(root,'h3',(p.kind==='daily'?'일간':'주간')+' 합성 보고서 · '+p.id+' · v'+p.version);
 add(root,'p',p.start+' ~ '+p.end+' (한국시간) · 기준 '+r.cutoff);
 add(root,'p','참조 '+r.referenceCount+'건 · 실제 공유 및 발송 없음');
 for(const x of r.references){const a=add(root,'article','');add(a,'h4',x.forecastId+' · '+x.sourceId);add(a,'p',x.seriesId+' · '+x.period+' · '+x.scenario+' · '+x.unit);add(a,'p',(x.role==='first-supplied'?'입력 최초':'입력 수정')+' · '+(x.reviewReasons.length?x.reviewReasons.map(k=>states[k]??'검토 필요').join(' · '):(states[x.status]??'검토 필요')));add(a,'p','발표일 '+x.publishedDay+' · 가용일 '+(x.availableDay??'미확인')+' · 로컬 비교 '+x.researchComparisonCount+'건');}
 add(root,'p','참조 식별정보만 표시 · 원문·전망값·실측값 미포함 · 모델 및 경보 반영 금지');
}
consent.addEventListener('change',()=>{if(!consent.checked)reset();else file.disabled=false});
$('erClear').addEventListener('click',reset);
file.addEventListener('change',async()=>{const g=++epoch,f=file.files[0];root.replaceChildren();status.textContent='자료 검토 중';try{
 if(!consent.checked||!f||!f.size||f.size>2000000)throw Error();
 const raw=JSON.parse(await f.text());if(g!==epoch||!consent.checked)return;
 render(reviewExternalReportReferences(raw,{consent:true,asOf:new Date().toISOString()}));
 }catch{if(g===epoch){root.replaceChildren();file.value='';status.textContent='자료 읽기 실패 · 보고서 버전, 기간, 이용조건 및 파일 형식 확인'}}});
for(const id of ['skClose','srClear','vaultLock'])$(id)?.addEventListener('click',reset);
section.querySelector('details').addEventListener('toggle',e=>{if(!e.target.open)reset()});
window.addEventListener('pagehide',reset);reset();

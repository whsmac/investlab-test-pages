import {emptyNotebook,reviewNotebook,appendNotebook,compareNotebookVersions,attachNotebookProcess} from '../analysis/phase2-event-notebook.mjs';
import {RISK_DOMAINS} from '../analysis/phase2-core-indicators.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={create:'신규',append:'근거/연결 추가',complete:'연구 완료 선언',reopen:'연구 재개',active:'연구 중',completed:'완료 선언',supports:'지지',contradicts:'반대',context:'맥락'};
let packet=emptyNotebook(),event=null,epoch=0,view=null;
const opts=()=>({consent:$('nbConsent').checked,asOf:new Date().toISOString()});
function option(s,v,t){const o=add(s,'option',t);o.value=v;}
function wipeDraft(){for(const id of ['nbId','nbTitle','nbReason','nbEvidenceId','nbUrl','nbSourceVersion','nbPublished','nbAvailable','nbClaim'])$(id).value='';$('nbAction').value='create';$('nbStance').value='supports';$('nbDomain').selectedIndex=0;$('nbRelated').value='';}
function refresh(){
 view=reviewNotebook(packet,opts());const old=$('nbRecord').value,sel=$('nbRecord');sel.replaceChildren();option(sel,'','연구 선택');for(const r of view.records)option(sel,r.id,r.id+' · '+r.event.date+' · '+labels[r.status]);if(view.records.some(r=>r.id===old))sel.value=old;
 $('nbSummary').textContent='연구 '+view.records.length+'건 · 연구 중 '+view.records.filter(r=>r.status==='active').length+'건 · 완료 선언 '+view.records.filter(r=>r.status==='completed').length+'건 · 변경 '+packet.entries.length+'개';
 $('nbExport').disabled=!packet.entries.length;showRecord();
}
function showRecord(){
 const r=view?.records.find(x=>x.id===$('nbRecord').value),root=$('nbOutput');root.replaceChildren();$('nbDiff').replaceChildren();const related=$('nbRelated');related.replaceChildren();option(related,'','연결 없음');for(const x of view?.records??[])if(x.id!==r?.id&&!r?.relatedIds.includes(x.id))option(related,x.id,x.id+' · '+x.event.date);
 for(const id of ['nbFrom','nbTo']){$(id).replaceChildren();$(id).disabled=!r;for(const v of r?.versions??[])option($(id),String(v.version),'v'+v.version);}
 $('nbCompare').disabled=!r;if(!r)return;$('nbTo').value=String(r.versions.length);
 add(root,'h3',r.title);add(root,'p',r.id+' · '+r.event.ticker+' · '+r.event.date+' · '+labels[r.status]+' · v'+r.versions.length+' · 근거 '+r.evidence.length+'건');
 for(const id of r.relatedIds){const b=add(root,'button','관련 연구 열기: '+id);b.type='button';b.onclick=()=>{selRecord(id);};}
 for(const v of r.versions){const d=add(root,'details');add(d,'summary','v'+v.version+' · '+labels[v.action]+' · '+v.recordedAt);add(d,'p',v.reason);if(v.relatedId)add(d,'p','연결: '+v.relatedId);if(v.processRef){const p=v.processRef;add(d,'p','심층연구 기록 v'+p.version+' · 입력 '+p.asOf+' · 근거 '+p.packet.evidence.length+'건 · 독립 검증 전');for(const [stage,s] of Object.entries(p.packet.stages))if(s.note)add(d,'p',stage+' · '+s.note);for(const e of p.packet.evidence){add(d,'p',e.id+' · '+labels[e.stance]+' · '+e.claim);add(d,'p','관측 '+e.observedDate+' · 공개 '+e.publishedAt+' · 가용 '+(e.availableAt??'미확인')+' · 버전 '+e.sourceVersion);const a=add(d,'a','심층연구 선언 출처');a.href=e.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}}for(const e of v.evidence){add(d,'p',e.id+' · '+e.domainId+' · '+labels[e.stance]+' · '+e.claim);add(d,'p','공개 '+e.publishedAt+' · 가용 '+(e.availableAt??'미확인')+' · 버전 '+e.sourceVersion);const a=add(d,'a','사용자 선언 출처');a.href=e.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}}
}
function selRecord(id){$('nbRecord').value=id;showRecord();}
function reset(){++epoch;packet=emptyNotebook();view=null;$('nbFile').value='';$('nbConsent').checked=false;$('nbFile').disabled=true;$('nbForm').disabled=true;$('nbExport').disabled=true;$('nbRecord').replaceChildren();$('nbSummary').textContent='로컬 연구기록 미연결';$('nbStatus').textContent='자료 이용조건 확인 필요';$('nbOutput').replaceChildren();$('nbDiff').replaceChildren();$('nbCompare').disabled=true;for(const id of ['nbFrom','nbTo']){$(id).replaceChildren();$(id).disabled=true;}wipeDraft();}
export function setNotebookEvent(e){event=e?{id:e.id,ticker:e.ticker,date:e.date}:null;$('nbEvent').textContent=event?event.ticker+' · '+event.date+' · '+event.id:'탐색 탭에서 사건을 먼저 선택하세요.';}
function submit(){try{
 const action=$('nbAction').value,r=view?.records.find(x=>x.id===$('nbRecord').value),create=action==='create',id=create?$('nbId').value.trim():r?.id;
 const fields=['nbEvidenceId','nbUrl','nbSourceVersion','nbPublished','nbAvailable','nbClaim'],has=fields.some(k=>$(k).value.trim()!==''),evidence=has?[{id:$('nbEvidenceId').value.trim(),domainId:$('nbDomain').value,sourceUrl:$('nbUrl').value.trim(),sourceVersion:$('nbSourceVersion').value.trim(),publishedAt:$('nbPublished').value.trim(),availableAt:$('nbAvailable').value.trim()||null,claim:$('nbClaim').value.trim(),stance:$('nbStance').value}]:[];
 if(!create&&!r)throw Error('기존 연구 선택 필요');
 const entry={researchId:id,version:create?1:r.versions.length+1,action,recordedAt:new Date().toISOString(),event:create?event:null,title:create?$('nbTitle').value.trim():null,reason:$('nbReason').value.trim(),evidence,relatedId:create?null:$('nbRelated').value||null};
 packet=appendNotebook(packet,entry,opts());++epoch;wipeDraft();refresh();selRecord(id);$('nbAction').value='append';$('nbStatus').textContent='로컬 변경 추가 · 서버 저장/작성시각 인증 없음';
 }catch(e){$('nbStatus').textContent='변경 보류: '+e.message;}}
$('nbConsent').onchange=()=>{if(!$('nbConsent').checked){reset();return;}$('nbForm').disabled=false;$('nbFile').disabled=false;refresh();$('nbStatus').textContent='로컬 연구 입력 가능';};
$('nbFile').onchange=async()=>{const f=$('nbFile').files[0],n=++epoch;$('nbFile').value='';try{if(!f||f.size>4000000||!$('nbConsent').checked)throw Error('파일 및 이용조건 확인');if(packet.entries.length)throw Error('기존 연구를 내보낸 후 초기화해야 다른 파일을 열 수 있습니다. 자동 병합 없음');const p=JSON.parse(await f.text());if(n!==epoch||!$('nbConsent').checked)return;reviewNotebook(p,opts());packet=p;wipeDraft();refresh();$('nbStatus').textContent='로컬 기록 열기 · 진위/완전성 미인증';}catch(e){if(n===epoch)$('nbStatus').textContent='열기 보류: '+e.message;}};
$('nbExport').onclick=()=>{if(!packet.entries.length||!$('nbConsent').checked)return;const u=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-local-event-notebook.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$('nbCompare').onclick=()=>{const root=$('nbDiff');root.replaceChildren();try{const r=view?.records.find(x=>x.id===$('nbRecord').value),d=compareNotebookVersions(r,Number($('nbFrom').value),Number($('nbTo').value));add(root,'p','v'+d.from+' → v'+d.to+' · '+labels[d.fromStatus]+' → '+labels[d.toStatus]+' · 추가 근거 '+d.addedEvidence.length+'건');for(const e of d.changes)add(root,'p','v'+e.version+' · '+labels[e.action]+' · '+e.reason);for(const e of d.addedEvidence)add(root,'p',labels[e.stance]+' · '+e.id+' · '+e.claim);for(const id of d.addedRelatedIds)add(root,'p','추가 연결: '+id);}catch(e){add(root,'p','비교 보류: '+e.message);}};
$('nbRecord').onchange=showRecord;$('nbApply').onclick=submit;$('nbClear').onclick=reset;for(const d of RISK_DOMAINS)option($('nbDomain'),d.id,d.id+' '+d.label);setNotebookEvent(null);reset();

export function linkProcessSnapshot(selectedEvent,processRef){
 if(!$('nbConsent').checked)throw Error('연구성과 탭에서 연구노트 자료 이용 동의를 먼저 확인하세요.');
 if(!event||!['id','ticker','date'].every(k=>event[k]===selectedEvent[k]))throw Error('선택 사건 불일치');
 // Do not clear an unfinished manual note or silently change its selected destination.
 if(['nbId','nbTitle','nbReason','nbEvidenceId','nbUrl','nbSourceVersion','nbPublished','nbAvailable','nbClaim','nbRelated'].some(id=>$(id).value.trim()!==''))throw Error('작성 중인 연구노트 변경을 먼저 처리하세요.');
 const id=$('nbRecord').value,recordedAt=new Date().toISOString();
 packet=attachNotebookProcess(packet,{researchId:id,event:selectedEvent,processRef,recordedAt},{consent:true,asOf:recordedAt});++epoch;refresh();selRecord(id);$('nbStatus').textContent='심층연구 원본 연결 · 현재 탭만 · 검증 승인 아님';return id;
}

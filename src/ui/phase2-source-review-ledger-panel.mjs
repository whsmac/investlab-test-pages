import {sourceReviewTargets,SOURCE_REVIEW_CHECKS,emptySourceReview,reviewSourceLedger,appendSourceReview} from '../analysis/phase2-source-review-ledger.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={'source-identity':'출처 진위','exact-series-definition':'계열 정의','local-research-rights':'로컬 연구 이용권한','automated-access-rights':'자동수집 권한','sharing-rights':'공유 권한','release-and-vintage':'최초 공개·과거 발표본','official-calendar-if-applicable':'공식 거래일/적용 여부','independent-backup':'별도 백업','quality-review':'품질 검토'};
const status={'not-reviewed':'미검토','pending':'보류','declared-supported':'근거 있음 선언','declared-blocked':'차단 선언','synthetic-only':'합성 시험'};
let packet=emptySourceReview(),epoch=0;
const opts=()=>({consent:$('srConsent').checked,asOf:new Date().toISOString()});
function option(p,v,label){const o=add(p,'option',label);o.value=v;}
for(const t of sourceReviewTargets())option($('srTarget'),t.id,t.label);
for(const c of SOURCE_REVIEW_CHECKS)option($('srCheck'),c,labels[c]);
function render(){const root=$('srRows');root.replaceChildren();const enabled=$('srConsent').checked;for(const id of ['srFields','srFile','srExport'])$(id).disabled=!enabled;if(!enabled){$('srSummary').textContent='이용조건 미확인 · 기록 없음';return;}
 const v=reviewSourceLedger(packet,opts()),r=v.rows.find(x=>x.id===$('srTarget').value);
 $('srSummary').textContent='검토 대상 '+v.targetCount+'개 · 기록 대상 '+v.reviewedTargets+'개 · 차단 선언 '+v.blockedTargets+'개 · 독립 인증 0개';
 if(!r)return;add(root,'p',r.label+' · '+(r.priorByteAudit?'과거 세션 바이트 재검사 · 전체 OHLC 표시 '+r.qualityFlags+'건':'원본 해시 미확인'));
 for(const c of r.checks)add(root,'p',labels[c.check]+' · '+status[c.status]+(c.decisionVersion?' · v'+c.decisionVersion:'')+(c.syntheticVersion&&c.status!=='synthetic-only'?' · 별도 합성 v'+c.syntheticVersion:'')+(c.evidenceRef?' · '+c.evidenceRef:'')+(c.note?' · '+c.note:''));
 if(r.publicRightsEvidence){const p=r.publicRightsEvidence;add(root,'h4','공식 이용조건 확인 · '+p.reviewDate);add(root,'p',(p.basis?'공식 원출처 공개자료 우선 검토 · '+p.provider:'개인 연구 이용 범위 확인 필요')+' · 자동수집/공동 서비스/실증 이용 승인 미확보');if(p.scope)add(root,'p',p.scope);for(const x of p.sources){const link=add(root,'a',x.id+' · '+x.section);link.href=x.url;link.target='_blank';link.rel='noopener noreferrer';if(p.basis)add(root,'p',x.finding);}add(root,'p','공식 페이지 확인은 원본 진위나 서면 허가의 증명이 아닙니다. 권한 요청 미발송.');}
 add(root,'p','허용 선언은 독립 인증 아님 · 자동수집/공유/모델 반영 금지');
}
function clear(){++epoch;packet=emptySourceReview();$('srFile').value='';$('srEvidence').value='';$('srNote').value='';$('srDecision').value='pending';$('srClassification').value='research-declaration';$('srStatus').textContent='메모리 기록 초기화';render();}
$('srConsent').onchange=()=>{clear();};$('srClear').onclick=clear;$('srTarget').onchange=render;
$('srAdd').onclick=()=>{try{packet=appendSourceReview(packet,{targetId:$('srTarget').value,check:$('srCheck').value,recordedAt:new Date().toISOString(),decision:$('srDecision').value,evidenceRef:$('srEvidence').value.trim()||null,note:$('srNote').value.trim()||null,classification:$('srClassification').value},opts());++epoch;$('srStatus').textContent='로컬 검토 선언 추가';render();}catch(e){$('srStatus').textContent='추가 보류: '+e.message;}};
$('srFile').onchange=async()=>{const f=$('srFile').files[0],g=++epoch;$('srFile').value='';try{if(!f||f.size>1000000||!$('srConsent').checked)throw Error('1MB 이하 파일과 이용 확인 필요');const p=JSON.parse(await f.text());if(g!==epoch||!$('srConsent').checked)return;reviewSourceLedger(p,opts());packet=p;$('srStatus').textContent='로컬 검토 기록 복원';render();}catch(e){if(g===epoch)$('srStatus').textContent='복원 보류: '+e.message;}};
$('srExport').onclick=()=>{if(!$('srConsent').checked)return;const url=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='investlab-source-review-local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
render();

import {RECOVERED_INSTITUTIONS,PRIORITY_GROUPS,PRIORITY_DISCOVERY_LINKS,ADDITIONAL_RESEARCH_CANDIDATES,summarizeRecoveredInstitutions} from '../analysis/phase2-institution-registry.mjs';
import {reviewCollectionPacket} from '../analysis/phase2-institution-collection.mjs';
const $=id=>document.getElementById(id);
const empty=()=>({format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[],jobs:[],events:[]});
const labels={'not-checked':'미점검','retry-pending':'재시도 필요','repeated-failure':'반복 실패','rights-blocked':'권리 제한','no-new-release':'신규 발표 없음 (입력 기록)','review-pending':'등록자료 검토 대기','verified':'입력 검토 완료','rejected':'검토 반려'};
const cadence={daily:'매일',weekly:'매주',monthly:'매월',quarterly:'분기',annual:'연간','on-release':'발표 시'};
let packet=empty(),epoch=0;
function line(root,tag,text){const n=document.createElement(tag);n.textContent=text;root.append(n);return n;}
function show(){
 const root=$('icResults');root.replaceChildren();
 const r=reviewCollectionPacket(packet,{consent:true,asOf:new Date().toISOString()});
 $('icStatus').textContent='등록된 출처 '+r.registeredSourceCount+'개 · 상위 그룹 '+r.registeredGroupCount+'개 · 전체 대상 명단 대조 미완료 · 자동수집 및 알림 미가동';
 line(root,'p','입력 자료 검토 완료 '+r.localReviewCompleteCount+'건 · 독립 검증 0건 · 수동 확보 요청 후보 '+r.manualRequests.length+'건');
 if(!r.manualRequests.length)line(root,'p','현재 입력 기록에 수동 확보 요청 후보 없음 (실제 수집 성공을 의미하지 않음)');
 for(const j of r.manualRequests){const a=document.createElement('article');a.className='claim';line(a,'h3',j.title);line(a,'p',j.sourceName+' · 중요 · '+j.manualRequest.requestId);line(a,'p','발표일 '+(j.publishedAt??'미확인')+' · 최근 상태기록 '+(j.lastAttemptAt??'미확인'));line(a,'p','필요 자료: '+j.needed+' · 활용 목적: '+j.purpose);line(a,'p','실패 이유: '+j.manualRequest.reason);const link=line(a,'a','원문 확인');link.href=j.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';line(a,'p','이용권한 범위에서만 수동 확보. 유료 구매 및 접근 제한 우회 금지.');root.append(a);}
 const recovered=summarizeRecoveredInstitutions(),legacy=line(root,'details','');line(legacy,'summary','기존 조사대상 복원 후보 ('+recovered.providerEntries+'개 항목)');
 line(legacy,'p','기존 '+recovered.initialEntries+'개 기관·부문 + 추가 '+recovered.additionalEntries+'개 항목 · 잠정 상위 그룹 '+recovered.provisionalGroups+'개 · 집중 대상 '+recovered.priorityGroups+'개 그룹. 블룸버그는 별도 필수 그룹입니다.');
 line(legacy,'p','최초 '+recovered.originalReportCountExpected+'개 보고서의 제목·원문 전체 미대조. 아래는 이전 대화 분류에서 복원한 후보이며 실제 자동수집 활성 목록에 합산하지 않습니다.');
 for(const s of RECOVERED_INSTITUTIONS){const item=line(legacy,'p',s.name+(s.priorityGroup?' · 집중 대상 그룹':'')+' · 이용권한 확인 전');const link=PRIORITY_DISCOVERY_LINKS.find(x=>x.providerId===s.id);if(link){const a=line(item,'a',' 공식 자료 확인');a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';}}
 line(legacy,'p','추가 연구 출처 후보: '+ADDITIONAL_RESEARCH_CANDIDATES.join(' · '));
 const d=line(root,'details','');line(d,'summary','등록 수집처 및 입력 상태 보기');
 for(const s of r.sources){line(d,'p',s.name+' · '+cadence[s.cadence]+' · '+(s.rights==='authorized'?'권리 확인 입력값 (독립 검증 전)':'자동수집 권리 미확인/제한'));}
 for(const j of r.results)line(d,'p',j.id+' · '+j.title+' · '+labels[j.state]+' · 실패 횟수 '+j.attempts+' · 버전 '+(j.versionRef??'미확인'));
}
function clear(){++epoch;packet=empty();$('icFile').value='';show();}
$('icConsent').onchange=()=>{if(!$('icConsent').checked)clear();$('icFile').disabled=!$('icConsent').checked;};
$('icClear').onclick=()=>{$('icConsent').checked=false;$('icFile').disabled=true;clear();};
$('icFile').onchange=async()=>{const token=++epoch;packet=empty();show();try{const f=$('icFile').files[0];if(!f||f.size>2000000||!$('icConsent').checked)throw Error('자료 이용권한 또는 파일 크기 확인');const raw=JSON.parse(await f.text());if(token!==epoch||!$('icConsent').checked)return;reviewCollectionPacket(raw,{consent:true,asOf:new Date().toISOString()});packet=raw;show();}catch(e){if(token===epoch)$('icStatus').textContent='등록 보류: '+e.message;}};
function tab(){ $('institutionCollectionReview').hidden=$('institutionTab').value!=='collection'; }
$('institutionTab').addEventListener('change',tab);tab();show();

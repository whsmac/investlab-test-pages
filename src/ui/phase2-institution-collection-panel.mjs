import {RECOVERED_INSTITUTIONS,PRIORITY_GROUPS,PRIORITY_DISCOVERY_LINKS,ADDITIONAL_RESEARCH_CANDIDATES,summarizeRecoveredInstitutions} from '../analysis/phase2-institution-registry.mjs';
import {reviewCollectionPacket,reviewFedStatus} from '../analysis/phase2-institution-collection.mjs';
const $=id=>document.getElementById(id);
const section=$('institutionCollectionReview'),active=()=>!section.hidden&&$('institutionTab').value==='collection';
const empty=()=>({format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[],jobs:[],events:[]});
const labels={'not-checked':'미점검 · 발표 여부 미확인','retry-pending':'재시도 필요','repeated-failure':'반복 실패','rights-blocked':'권리 제한','no-new-release':'신규 발표 미관측 (미발표 확인 아님)','explicit-nonpublication':'미발표 명시 근거 입력 · 독립 검증 전','review-pending':'등록자료 검토 대기','verified':'입력 검토 완료','rejected':'검토 반려'};
const cadence={daily:'매일',weekly:'매주',monthly:'매월',quarterly:'분기',annual:'연간','on-release':'발표 시'};
let packet=empty(),fedStatus=null,epoch=0;
function line(root,tag,text){const n=document.createElement(tag);n.textContent=text;root.append(n);return n;}
function show(){
 const root=$('icResults');root.replaceChildren();$('icFile').disabled=!active()||!$('icConsent').checked;
 const r=reviewCollectionPacket(packet,{consent:true,asOf:new Date().toISOString()});
 $('icStatus').textContent='등록된 출처 '+r.registeredSourceCount+'개 · 상위 그룹 '+r.registeredGroupCount+'개 · 전체 대상 명단 대조 미완료 · 자동수집 및 알림 미가동';
 line(root,'p','입력 자료 검토 완료 '+r.localReviewCompleteCount+'건 · 독립 검증 0건 · 수동 확보 요청 후보 '+r.manualRequests.length+'건');
 const sum=r.collectionSummary,summary=line(root,'section','');summary.id='icAcquisitionSummary';
 line(summary,'h3','자료 확보 현황 (입력 기록)');
 line(summary,'p','자동 확보 '+sum.automaticCount+'건 · 수동 확보 '+sum.manualCount+'건 · 최근 7일 신규 '+sum.recentCount+'건 · 검토 대기 '+sum.reviewPendingCount+'건');
 line(summary,'p','최근 7일: '+sum.recentFrom+' 초과 ~ '+sum.asOf+' 이하 · 반려된 버전 제외 · 실제 수집 독립 검증 전');
 const g=line(summary,'details','');line(g,'summary','기관 그룹별 최근 확보 자료');
 for(const x of sum.groups){const item=line(g,'article','');line(item,'h4',x.groupId);line(item,'p','출처 '+x.sourceCount+' · 자동 '+x.automaticCount+' · 수동 '+x.manualCount+' · 최근 7일 '+x.recentCount+' · 수동 요청 '+x.manualRequestCount);line(item,'p',x.latest?'최근 '+x.latest.title+' · '+x.latest.acquiredAt+' · '+labels[x.latest.state]:'확보 입력 기록 없음');}
 if(!r.manualRequests.length)line(root,'p','현재 입력 기록에 수동 확보 요청 후보 없음 (실제 수집 성공을 의미하지 않음)');
 for(const j of r.manualRequests){const a=document.createElement('article');a.className='claim';line(a,'h3',j.title);line(a,'p',j.sourceName+' · 중요 · '+j.manualRequest.requestId);line(a,'p','발표일 '+(j.publishedAt??'미확인')+' · 최근 상태기록 '+(j.lastAttemptAt??'미확인'));line(a,'p','필요 자료: '+j.needed+' · 활용 목적: '+j.purpose);line(a,'p','실패 이유: '+j.manualRequest.reason);const link=line(a,'a','원문 확인');link.href=j.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';line(a,'p','이용권한 범위에서만 수동 확보. 유료 구매 및 접근 제한 우회 금지. 사건 연구에 필요한 파일은 시장 이벤트 연구 → 선택 사건 → 연구노트 → 중요자료 수집실패에서 동일 상태 JSON을 선택한 뒤 참고파일로 직접 추가하세요.');root.append(a);}
 if(fedStatus){
  const fed=line(root,'details','');fed.open=true;line(fed,'summary','연준 RSS 로컬 수집 상태 (독립 검증 전)');
  line(fed,'p','상태 기준 '+fedStatus.asOf+' · 등록 경로 3개 · 전망 확보 건수에 합산하지 않음');
  const names={'fed-monetary':'통화정책','fed-speeches':'연설·증언','fed-notes':'FEDS Notes'};
  const statuses={'not-checked':'미점검','metadata-changes':'메타데이터 변경','no-metadata-change':'변경 없음','empty-feed':'빈 피드','access-blocked':'접근 차단','rate-limited':'요청 제한','http-failure':'HTTP 오류','transport-failure':'통신 오류','format-review':'형식 검토'};
  const states={'eligible':'요청 가능 (기준 시점)','cooldown':'요청 대기','manual-review-required':'운영 검토 필요'};
  for(const s of fedStatus.sources)line(fed,'p',names[s.sourceId]+' · '+statuses[s.lastStatus]+' · 관측 문서 '+s.observedDocuments+'건 (경로 내) · 최근 '+(s.lastAt??'없음')+' · '+states[s.requestState]+(s.nextEligibleAt?' · 가능 시점 '+s.nextEligibleAt:''));
  line(fed,'p','수동 확보 요청이나 검증 완료 전망이 아닌 로컬 상태 기록입니다. 실제 수집 및 권리는 별도 확인 필요.');
 }
 const recovered=summarizeRecoveredInstitutions(),legacy=line(root,'details','');line(legacy,'summary','기존 조사대상 복원 후보 ('+recovered.providerEntries+'개 항목)');
 line(legacy,'p','기존 '+recovered.initialEntries+'개 기관·부문 + 추가 '+recovered.additionalEntries+'개 항목 · 잠정 상위 그룹 '+recovered.provisionalGroups+'개 · 집중 대상 '+recovered.priorityGroups+'개 그룹. 블룸버그는 별도 필수 그룹입니다.');
 line(legacy,'p','최초 '+recovered.originalReportCountExpected+'개 보고서의 제목·원문 전체 미대조. 아래는 이전 대화 분류에서 복원한 후보이며 실제 자동수집 활성 목록에 합산하지 않습니다.');
 for(const s of RECOVERED_INSTITUTIONS){const item=line(legacy,'p',s.name+(s.priorityGroup?' · 집중 대상 그룹':'')+' · 이용권한 확인 전');const link=PRIORITY_DISCOVERY_LINKS.find(x=>x.providerId===s.id);if(link){const a=line(item,'a',' 공식 자료 확인');a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';}}
 line(legacy,'p','추가 연구 출처 후보: '+ADDITIONAL_RESEARCH_CANDIDATES.join(' · '));
 const d=line(root,'details','');line(d,'summary','등록 수집처 및 입력 상태 보기');
 for(const s of r.sources){line(d,'p',s.name+' · '+cadence[s.cadence]+' · '+(s.rights==='authorized'?'권리 확인 입력값 (독립 검증 전)':'자동수집 권리 미확인/제한'));}
 for(const j of r.results){const item=line(d,'article','');item.dataset.collectionJob=j.id;line(item,'p',j.id+' · '+j.title+' · '+labels[j.state]+' · 실패 횟수 '+j.attempts+' · 버전 '+(j.versionRef??'미확인'));if(j.nonpublicationEvidence){const e=j.nonpublicationEvidence;line(item,'p','해당 자료 미발표 명시 원문: '+e.quote+' · 확인 입력 시점 '+e.at+' · 이후 발표 여부 미확인');const link=line(item,'a','입력 근거 원문');link.href=e.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';}else if(!j.versionRef)line(item,'p','자료 미확보 · 미발표 여부 단정 불가');}
}
function clear(){++epoch;packet=empty();fedStatus=null;$('icFile').value='';show();}
function reset(){$('icConsent').checked=false;clear();}
$('icConsent').onchange=clear;
$('icClear').onclick=reset;
$('icFile').onchange=async()=>{const token=++epoch;packet=empty();fedStatus=null;show();try{const f=$('icFile').files[0];if(!active()||!f||!f.size||f.size>2000000||!$('icConsent').checked)throw Error('자료 이용권한 또는 파일 크기 확인');const bytes=await f.arrayBuffer();if(token!==epoch||!active()||!$('icConsent').checked)return;const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(raw.format==='INVESTLAB_FED_STATUS_V1'){fedStatus=reviewFedStatus(raw,{consent:true,asOf:new Date().toISOString()});}else{reviewCollectionPacket(raw,{consent:true,asOf:new Date().toISOString()});packet=raw;}show();}catch(e){if(token===epoch)$('icStatus').textContent='등록 보류: '+e.message;}finally{if(token===epoch)$('icFile').value='';}};
function tab(){section.hidden=$('institutionTab').value!=='collection';if(section.hidden)reset();else show();}
$('institutionTab').addEventListener('change',tab);
new MutationObserver(records=>{if(section.hidden||records.some(r=>r.oldValue===null))reset();}).observe(section,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
window.addEventListener('pagehide',reset);tab();

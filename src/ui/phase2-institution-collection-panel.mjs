import {PRIVATE_INSTITUTION_HYPOTHESIS_FORMAT,reviewPrivateInstitutionHypotheses} from '../analysis/phase2-private-institution-hypotheses.mjs';
import {retainedReportIdentitySummary} from '../analysis/phase2-retained-report-identity.mjs';
import {HANSUK_REPORT_MUSE} from '../analysis/phase2-hansuk-report-muse-20261225.mjs';
import {reviewMuseReportConfirmation} from '../analysis/phase2-institution-muse-confirmation.mjs';
import {HANSUK_REPORT_COMPLETE} from '../analysis/phase2-hansuk-report-complete-20261225.mjs';
import {reviewCompleteReportAcquisition} from '../analysis/phase2-institution-complete-acquisition.mjs';
import {reviewPrivatePublicationRegister} from '../analysis/phase2-institution-publication-register.mjs';
import {PRIVATE_PUBLICATION_METADATA} from '../analysis/phase2-institution-publication-metadata-20261225.mjs';
import {HANSUK_REPORT_ACQUISITION} from '../analysis/phase2-hansuk-report-acquisition-20261225.mjs';
import {reviewApprovedReportAcquisition} from '../analysis/phase2-institution-acquisition-review.mjs';
import {HANSUK_REPORT_CAPTURE} from '../analysis/phase2-hansuk-report-capture-20261225.mjs';
import {REPORT_CAPTURE_FORMAT,reviewCapturedOriginalList} from '../analysis/phase2-institution-report-capture.mjs';
import {mountManualIntake,saveIntakeButton} from './institution-manual-intake.mjs';
import {mountWatchlist} from './institution-watchlist.mjs';
import {renderMissingReports} from './important-missing-reports.mjs';
import {RECOVERED_INSTITUTIONS,PRIORITY_GROUPS,PRIORITY_DISCOVERY_LINKS,ADDITIONAL_RESEARCH_CANDIDATES,summarizeRecoveredInstitutions,ORIGINAL_REPORT_LIST_FORMAT,reviewOriginalReportList} from '../analysis/phase2-institution-registry.mjs';
import {reviewCollectionPacket,reviewFedStatus} from '../analysis/phase2-institution-collection.mjs';
const $=id=>document.getElementById(id);
const section=$('institutionCollectionReview'),active=()=>!section.hidden&&$('institutionTab').value==='collection';
const empty=()=>({format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[],jobs:[],events:[]});
const labels={'not-checked':'미점검 · 발표 여부 미확인','retry-pending':'재시도 필요','repeated-failure':'반복 실패','rights-blocked':'권리 제한','no-new-release':'신규 발표 미관측 (미발표 확인 아님)','explicit-nonpublication':'미발표 명시 근거 입력 · 독립 검증 전','review-pending':'등록자료 검토 대기','verified':'입력 검토 완료','rejected':'검토 반려'};
const cadence={daily:'매일',weekly:'매주',monthly:'매월',quarterly:'분기',annual:'연간','on-release':'발표 시'};
const watchlist=mountWatchlist(section,cadence);
let packet=empty(),fedStatus=null,originalList=null,privateHypotheses=null,epoch=0;
function line(root,tag,text){const n=document.createElement(tag);n.textContent=text;root.append(n);return n;}
function show(){
 const root=$('icResults');root.replaceChildren();$('icFile').disabled=!active()||!$('icConsent').checked;
 const r=reviewCollectionPacket(packet,{consent:true,asOf:new Date().toISOString()});
 watchlist.update(r);
 $('icStatus').textContent='등록된 출처 '+r.registeredSourceCount+'개 · 상위 그룹 '+r.registeredGroupCount+'개 · 전체 대상 명단 대조 미완료 · 자동수집 및 알림 미가동';
 line(root,'p','입력 자료 검토 완료 '+r.localReviewCompleteCount+'건 (요청 기준) · 독립 검증 0건 · 수동 확보 요청 후보 '+r.manualRequests.length+'건');
 line(root,'p','수집상태 연구 JSON 불러오기에서는 기존 개인 보존 기관 보고서의 출처·판본이 연결된 개인 가설 JSON도 확인할 수 있습니다.');
 if(privateHypotheses&&$('icConsent').checked){
  const box=line(root,'details','');box.id='icPrivateInstitutionHypotheses';box.open=true;
  line(box,'summary','개인 연구용 기관 방법론·가설 ('+privateHypotheses.documentCount+'개 원문 판본)');
  line(box,'p','검토일 '+privateHypotheses.reviewedDate+' · 기존 보존 원문의 지문과 페이지 범위 대조. 내용·이용권·최초 가용시각 독립 인증 아님. 출처 관점과 자체 검증 제안을 구분하며 반증 시험 미실행. 서버·공유·모델 전송 없음.');
  const c=reviewCapturedOriginalList(HANSUK_REPORT_CAPTURE,{consent:true});
  for(const v of privateHypotheses.records){
   const a=line(box,'article','');a.dataset.privateHypothesisNumber=v.number;
   line(a,'h3',v.number+'번 '+(c.rows.find(r=>r.number===v.number)?.providerName??'기관')+' · PDF '+v.pages.join(', ')+'쪽');
   line(a,'p','발행표기 '+(v.publicationDate??'미확인')+(v.publicationPrecision==='month'?' (월만)':'')+' · '+(v.edition==='historical-summary'?'기존 요약판':'현재 보존 판본'));
   if(v.sourceUrl){const l=line(a,'a','출처 원문 링크');l.href=v.sourceUrl;l.target='_blank';l.rel='noopener noreferrer';l.referrerPolicy='no-referrer';}
   line(a,'p','방법론 근거: '+({'explicit-process':'원문 방법 절차 언급','analytical-premise':'서술형 분석 전제','thematic-framework':'주제별 검토 구조'}[v.methodBasis])+' · '+v.methodNote);
   line(a,'p','원문 관점 요약: '+v.sourceThesis);
   line(a,'p','자체 검증 제안 (미실행): '+v.proposedTest);
   line(a,'p','반대 근거 조건 (미실행): '+v.counterEvidence);
  }
  line(box,'p','하트넷 개별 원자료 및 기타 기관의 실제 검증은 별개입니다.');
 }
 if(r.missingReports.length)renderMissingReports(line(root,'section',''),r.missingReports);
 const sum=r.collectionSummary,summary=line(root,'section','');summary.id='icAcquisitionSummary';
 if($('icConsent').checked){const d=retainedReportIdentitySummary();const n=line(summary,'p','개인 보존 자료 중복 등록 방지: 수신 기록 '+d.receipts+'건 · 서로 다른 지문 '+d.uniqueFiles+'개 · 동일 지문 수신 '+d.duplicateReceipts+'건 · 원래 목록 '+d.originalListNumbers+'개. 원문 수와 독립 평가 건수는 별개입니다.');n.dataset.retainedReportIdentity='true';}
 line(summary,'h3','자료 확보 현황 (입력 기록)');
 if($('icConsent').checked&&sum.retainedRequestCount){
  const f=r.fileIdentitySummary;
  const identity=line(summary,'p','현재 요청의 선언 지문 '+f.declaredHashes+'개 · 동일 지문 추가 요청 '+f.duplicateRequests+'건 · 지문 미확인 '+f.unidentifiedRequests+'건 · 검토 완료 선언 지문 '+f.reviewedDeclaredHashes+'개. 요청 수와 별도이며 실제 파일·권리·독립 검증은 아님.');
  identity.dataset.collectionFileIdentity='true';
  if(f.duplicateRequests){
   const d=line(summary,'details','');line(d,'summary','동일 지문 요청 재사용 대조');d.dataset.collectionDuplicateReferences='true';
   line(d,'p','기존 요청 및 이력 보존 · 동일 지문은 별개 자료·평가 근거로 합산하지 않음. 출처와 판본 확인 전 자동 연결·모델 반영 금지.');
   const byId=new Map(r.results.map(j=>[j.id,j]));
   for(const x of r.results.filter(x=>x.duplicateReference)){
    const ref=byId.get(x.duplicateReference.referenceJobId);
    line(d,'p',x.title+' (REQ-'+x.id+') → '+ref.title+' (REQ-'+ref.id+') · 동일 선언 지문 · 별개 요청 유지');
   }
  }
 }

 line(summary,'p','요청별 자동 확보 '+sum.automaticCount+'건 · 수동 확보 '+sum.manualCount+'건 · 최근 7일 신규 '+sum.recentCount+'건 · 검토 대기 '+sum.reviewPendingCount+'건');
 const recent=line(summary,'p','최근 7일 등록 '+sum.recentSubmissions+'건 중 기존 버전 재제출 '+sum.priorVersionResubmitted+'건 · 같은 요청·버전 최초 등록일로 신규 구분');
 recent.dataset.collectionRecent='true';
 const coverage=line(summary,'p','요청 정의 '+sum.requestCount+'건 · 상태 입력 '+sum.checkedRequestCount+'건 · 현재 보존 버전 '+sum.retainedRequestCount+'건 · 미점검 '+sum.stateCounts['not-checked']+'건');coverage.dataset.collectionCoverage='true';
 const audit=line(summary,'details','');line(audit,'summary','현재 요청 상태 및 누적 입력 이력');
 line(audit,'p','현재 요청마다 한 상태만 집계 · 과거 입력 이력은 현재 보존 자료 수와 별개 · 실제 수집·검증 증거 아님');
 for(const [state,n] of Object.entries(sum.stateCounts)){const e=line(audit,'p',labels[state]+' '+n+'건');e.dataset.collectionState=state;}
 const events=line(audit,'p','과거 상태 입력 '+sum.eventCount+'건 · 자동 확보 선언 '+sum.eventCounts['auto-acquired']+' · 수동 제출 '+sum.eventCounts['manual-submitted']+' · 검토 반려 '+sum.eventCounts.rejected+' · 일시 실패 '+sum.eventCounts['transient-failure']);events.dataset.collectionEvents='true';
 line(summary,'p','최근 7일: '+sum.recentFrom+' 초과 ~ '+sum.asOf+' 이하 · 반려된 버전 제외 · 실제 수집 독립 검증 전');
 renderFailures(summary,r.results);
 const monitored=sum.groups.filter(x=>x.requestCount>0);
 line(summary,'p','요청이 등록된 기관 그룹 '+monitored.length+'개 · 상태 기록이 있는 그룹 '+monitored.filter(x=>x.checkedRequestCount).length+'개 · 수동 확보 필요 그룹 '+monitored.filter(x=>x.manualRequestCount).length+'개 (입력 기준)');
 const g=line(summary,'details','');line(g,'summary','기관 그룹별 최근 확보 자료');
 const label=line(g,'label','기관 그룹 보기 '),filter=line(label,'select','');
 filter.id='icGroupFilter';
 for(const [value,title] of [['all','전체'],['missing','현재 확보 자료 없음'],['unrequested','요청 미등록'],['manual','수동 확보 필요'],['pending','등록자료 검토 대기'],['unchecked','미점검 요청 포함']]){
  const option=line(filter,'option',title);option.value=value;
 }
 const count=line(g,'p','');count.setAttribute('role','status');
 const list=line(g,'div','');
 function renderGroups(){
  list.replaceChildren();
  const groups=sum.groups.filter(x=>filter.value==='missing'?x.retainedRequestCount===0:
   filter.value==='unrequested'?x.requestCount===0:filter.value==='manual'?x.manualRequestCount:filter.value==='pending'?x.reviewPendingCount:filter.value==='unchecked'?x.stateCounts['not-checked']:true);
  count.textContent='표시 그룹 '+groups.length+'개 / 전체 '+sum.groups.length+'개';
  if(filter.value==='missing')count.textContent+=' · 현재 보존된 요청 자료가 없는 그룹입니다. 미발표를 뜻하지 않습니다.';
  for(const x of groups){
   const item=line(list,'article','');item.dataset.collectionGroup=x.groupId;
   line(item,'h4',x.groupId);
   line(item,'p',r.sources.filter(s=>s.groupId===x.groupId).map(s=>s.name).join(' · '));
   line(item,'p','출처 '+x.sourceCount+' · 자동 '+x.automaticCount+' · 수동 '+x.manualCount+' · 최근 7일 '+x.recentCount+' · 기존 버전 재제출 '+x.priorVersionResubmitted+' · 수동 요청 '+x.manualRequestCount);
   line(item,'p','요청 '+x.requestCount+' · 상태 입력 '+x.checkedRequestCount+' · 현재 보존 '+x.retainedRequestCount+' · 누적 상태 입력 '+x.eventCount+' · 미점검 '+x.stateCounts['not-checked']);
   line(item,'p',x.latest?'최근 확보 '+x.latest.title+' · '+x.latest.acquiredAt+' · '+labels[x.latest.state]:'확보 입력 기록 없음');
   if(x.lastUpdates.length){
    line(item,'p','마지막 상태 기록 '+x.lastUpdates[0].at);
    for(const u of x.lastUpdates)line(item,'p',u.title+' · '+u.id+' · '+labels[u.state]);
   }else line(item,'p','상태 기록 없음');
   if(x.requestCount)line(item,'p',Object.entries(x.stateCounts).filter(([,n])=>n).map(([k,n])=>labels[k]+' '+n+'건').join(' · '));
  }
 }
 filter.addEventListener('change',renderGroups);renderGroups();
 const currentPacket=packet;
 if(r.results.some(x=>x.origin==='manual'&&x.state==='review-pending'&&x.versionRef?.startsWith('sha256:')))saveIntakeButton(root,packet);
 mountManualIntake(root,packet,r.manualRequests,()=>active()&&$('icConsent').checked&&packet===currentPacket,next=>{
  packet=next;show();$('icIntakeSave')?.focus();
 });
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
 line(legacy,'p','최초 '+recovered.originalReportCountExpected+'개 목록은 Hansuk 제공 전사본으로 확인 가능. 전체 URL·원문은 별도 미검증. 아래 복원 후보는 자동수집 활성 목록에 합산하지 않습니다.');
 for(const s of RECOVERED_INSTITUTIONS){const item=line(legacy,'p',s.name+(s.priorityGroup?' · 집중 대상 그룹':'')+' · 이용권한 확인 전');const link=PRIORITY_DISCOVERY_LINKS.find(x=>x.providerId===s.id);if(link){const a=line(item,'a',' 공식 자료 확인');a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';}}
 line(legacy,'p','추가 연구 출처 후보: '+ADDITIONAL_RESEARCH_CANDIDATES.join(' · '));
 const orig=line(root,'details','');orig.id='icOriginalReportList';line(orig,'summary','원본 26개 보고서 목록 로컬 대조');
 line(orig,'p','아래 수집상태 연구 JSON 불러오기에서 이용권한이 허용된 기존 목록 JSON을 선택하세요. 번호·기관·제목·URL은 입력값이며 원문 검증, 실제 확보, 자동수집으로 집계하지 않습니다.');
 const capturedButton=line(orig,'button','Hansuk 제공 26개 목록 확인');capturedButton.id='icCapturedReportList';capturedButton.type='button';capturedButton.disabled=!active()||!$('icConsent').checked;capturedButton.onclick=()=>{if(!active()||!$('icConsent').checked)return;++epoch;originalList=reviewCapturedOriginalList(HANSUK_REPORT_CAPTURE,{consent:true});show();$('icOriginalReportList').querySelector('summary').focus();};
 const schema=line(orig,'details','');line(schema,'summary','목록 파일 형식');const sample=line(schema,'pre',JSON.stringify({format:ORIGINAL_REPORT_LIST_FORMAT,listRef:'기존 목록의 출처/파일 식별',reports:[{number:1,providerId:null,providerName:'기관명',title:'보고서 제목',sourceUrl:null}]},null,2));sample.style.whiteSpace='pre-wrap';sample.style.overflowWrap='anywhere';
 if(originalList){orig.open=true;const x=originalList;
  const acquisition=x.captured&&x.listRef===HANSUK_REPORT_CAPTURE.listRef&&x.rows.every((r,i)=>{const original=HANSUK_REPORT_CAPTURE.reports[i];return r.number===original.number&&r.title===original.title&&r.providerName===original.providerName&&r.visibleUrlPrefix===original.visibleUrlPrefix&&r.providerId===original.providerId;})?reviewApprovedReportAcquisition(HANSUK_REPORT_ACQUISITION,HANSUK_REPORT_CAPTURE,{consent:true}):null;
  const complete=acquisition?reviewCompleteReportAcquisition(HANSUK_REPORT_COMPLETE,HANSUK_REPORT_ACQUISITION,HANSUK_REPORT_CAPTURE,{consent:true}):null;
  const muse=complete?reviewMuseReportConfirmation(HANSUK_REPORT_MUSE,HANSUK_REPORT_COMPLETE,HANSUK_REPORT_CAPTURE,{consent:true}):null;
  const publication=muse?reviewPrivatePublicationRegister(PRIVATE_PUBLICATION_METADATA,HANSUK_REPORT_COMPLETE,muse,{consent:true}):null;
  const acqLabels={'retained-private':'개인 원문 보존','rights-limited':'원문 수신·권리 제한','access-failed':'확보 실패','page-only':'공식 웹판만 확인','restricted-not-attempted':'제한·시도 안 함','original-unconfirmed':'원문 미확인'};

  line(orig,'p','입력 '+x.declaredRows+'/'+x.expected+'건 · URL '+x.declaredLinks+'건 · 복원 후보 연결 '+x.declaredMappedRows+'건 · 잠정 그룹 '+x.provisionalGroups+'개 · 원문 검증 '+x.originalReportsMatched+'건');
  line(orig,'p','목록 출처: '+x.listRef);
  if(x.captured){line(orig,'p','X 게시 표시 '+x.postedDisplay+' · 사용자 전사 · 실제 캡처 파일 미대조');line(orig,'p','26개 번호·기관·제목 및 표시 접두부 '+x.visiblePrefixes+'건 · 전체 URL 확인 '+x.fullUrlVerifiedCount+'건 · 별첨 '+x.attachmentCount+'건 · X 원래 링크/파일 동일성 미확인');line(orig,'p','기존 분류 '+x.mappedProviderCount+'개 연결 · 제공 기관 표기 '+x.distinctSuppliedLabels+'종 · 잠정 상위 그룹 '+x.provisionalGroups+'개 · 분류 미연결 '+x.unmappedPositions.join(', ')+'번 · 권리 미확인');}
  line(orig,'p','누락 번호: '+(x.missingPositions.join(', ')||'없음')+' · URL 미입력: '+(x.missingLinkPositions.join(', ')||'없음')+' · 기관 미연결: '+(x.unmappedPositions.join(', ')||'없음'));
  if(acquisition){const c=acquisition.counts;line(orig,'p','초기 08:23 승인 이력 (후속 보존 전) · 공식 대상 주소 '+acquisition.officialUrls+'/26 · X 원본 전체 링크 독립 확인 0건 (403). 실제 접근 '+acquisition.attemptedCount+'건 · 원문 수신 '+acquisition.originalResponses+'건 · 개인 보존 '+c['retained-private']+'건 / 파일 '+acquisition.privateFiles+'개. 권리 제한 수신 '+c['rights-limited']+'건 · 제한 미시도 '+c['restricted-not-attempted']+'건 · 확보 실패 '+c['access-failed']+'건 · 웹판만 '+c['page-only']+'건 · 원문 미확인 '+c['original-unconfirmed']+'건.');}
  if(complete)line(orig,'p','Hansuk 후속 보존 결과 · 요청 목록 '+complete.mainCount+'/26 · 별첨 '+complete.attachmentCount+' · 원문 파일 '+complete.files.length+'개 개인 보존 · PDF '+complete.pdfCount+' · 공식 웹 원문 '+complete.webCount+'. X 실제 전체 href 동일성·대상별 독립 이용권은 미확인. 별도 골드만삭스 전체 연구 원문 HTTP 503, 공식 요약 확보.');
  if(muse)line(orig,'p','Muse 전달 PDF '+muse.files.length+'개 개인 보존 확인 · 동일 '+muse.matchedCount+'개 · ING 46쪽 전체본/3쪽 요약 별도 · 전체 요청 '+muse.currentMainCount+'/26 · 별첨 '+muse.currentAttachmentCount+' · 보존 판본 '+muse.uniqueDocumentFiles+'개 · 기관 그룹 '+muse.groupCount+'개 · 집중 '+muse.priorities.length+'개(원 목록 6개, 추가 2개). 실제 X 링크·권리·최초 가용시각 미확인.');
  if(publication)line(orig,'p','보존 판본 '+publication.rows.length+'개 발행표기: 웹/문서 일자 '+publication.days+'건 · PDF 표지 월 '+publication.months+'건 · 미확인 '+publication.unknown+'건. 독립 해시 대조 '+publication.independentMatches+'건 · 기존 공식 수신 '+publication.archiveOnly+'건 · Muse 단독 제공 '+publication.museOnly+'건. 실측 최초 가용시각 0건, 이용권 별도 확인.');
  line(orig,'p','URL 중복 검토: '+(x.repeatedLinks.map(g=>g.join('/')).join(', ')||'없음')+' · 기관/제목 중복 검토: '+(x.repeatedTitles.map(g=>g.join('/')).join(', ')||'없음'));
  for(const row of x.rows){if(row.sectionLabel)line(orig,'h4',row.sectionLabel);const item=line(orig,'article','');item.dataset.originalReport=String(row.number);item.style.overflowWrap='anywhere';line(item,'p',row.number+'. '+row.title+' · '+row.providerName+' · '+(row.provisionalGroupId??'기관 연결 미확인')+(row.duplicateReview?' · 중복 검토':''));line(item,'p',row.sourceUrl??(x.captured?'전체 URL 미확인':'URL 미입력'));if(row.visibleUrlPrefix)line(item,'p','X 표시 접두부: '+row.visibleUrlPrefix);for(const a of row.attachments??[]){line(item,'p','별첨: '+a.title+' · X 원래 전체 URL 미확인');line(item,'p','X 표시 접두부: '+a.visibleUrlPrefix);}
   if(acquisition){const a=acquisition.rows.find(r=>r.number===row.number).acquisition;const status=line(item,'p','초기 확보 이력: '+acqLabels[a.status]+' · '+a.rightsNote);status.dataset.reportAcquisition=a.status;line(item,'p',a.officialUrl?'공식 대상 주소: '+a.officialUrl:'원문 미확인 · 후보 허브 (원문 아님): '+a.unconfirmedHub);if(a.document)line(item,'p','응답 종류 '+a.document.kind+' · '+(a.document.pages===null?'웹 원문':a.document.pages+'쪽')+' · 원문 SHA-256 '+a.document.sha256);for(const f of a.followups)line(item,'p',f.label+' · '+f.note);for(const f of complete.files.filter(f=>f.number===row.number)){const current=line(item,'p',(f.number===13?'기존 개인 보존 요약 · ':'현재 개인 보존 · ')+(f.part==='attachment'?'별첨':'목록 원문')+' · '+(f.kind==='pdf'?f.pages+'쪽 PDF':'공식 웹 원문')+' · HTTP 200 · '+f.rightsNotice);current.dataset.reportComplete=f.part;line(item,'p','공식 원문 URL: '+f.url+' · SHA-256 '+f.sha256);}for(const f of muse.files.filter(f=>f.number===row.number)){const p=line(item,'p','Muse 제공 · '+(f.number===13?'우선 본편 · ':f.part==='attachment'?'별첨 · ':'본편 · ')+f.pages+'쪽 PDF · '+(f.priorShaMatches?'기존 해시 동일':'기존 3쪽 요약과 별도 판본 · 제공 PDF 표지 '+muse.ingFullReport.coverDate+' · 정확 다운로드 URL 미확인')+' · 개인 Library 보존 · SHA-256 '+f.sha256);p.dataset.museAttachment=f.part;}const group=muse.groups.find(g=>g.number===row.number);if(group)line(item,'p','후속 기관 그룹 대조: '+group.groupId);if(row.number===2)line(item,'p','Muse 이번 PDF 미확보 · 공식 요약 웹 원문 기존 보존 · 별도 전체 연구 원문 미확보');if(row.number===5)line(item,'p','Muse 이번 직접 PDF HTTP 403 · 다른 공식 경로 기존 68쪽 PDF 보존 유지');for(const e of publication.rows.filter(e=>e.number===row.number)){
    const label=e.version==='historical-summary'?'기존 요약판':e.part==='attachment'?'별첨':'본편/웹판';
    const note=e.precision==='day'?(e.kind==='pdf'?'PDF 문서 일자 ':'웹 발행일 표기 ')+e.date:e.precision==='month'?'PDF 표지 월 '+e.date+' · 정확 발행일 미확인':'발행일 미확인';
    const verification={'independent-byte-match':'독립 수신 해시 일치','official-archive':'기존 공식 수신 · 독립 해시 대조 미확인','Muse-supplied-original':'Muse 제공 · 독립 해시 대조 미확인'}[e.receipt];
    const non=e.nonPublication?(' · '+{'opinion-as-of-month':'의견 기준 월','market-data-as-of-day':'시장자료 기준일','statistical-cutoff-month':'통계 마감 월'}[e.nonPublication.basis]+' '+e.nonPublication.date+' (발행일 아님)'):'';
    const p=line(item,'p',label+' · '+note+(e.page?' · PDF '+e.page+'쪽':'')+(e.publisherTimestamp?' · 제공 게시 시각 '+e.publisherTimestamp:'')+(e.modifiedTimestamp?' · 제공 수정 시각 '+e.modifiedTimestamp:'')+(e.basis==='html-visible-timezone-inconsistent'?' · 시각 표기 불일치, 일자만':'')+(e.firstUseDate?' · 최초 사용일 표기 '+e.firstUseDate+' (공개시각 아님)':'')+non+' · '+verification+(e.sourceUrl===null?' · 정확 다운로드 URL 미확인':'')+' · 실측 최초 가용시각 미확인');
    p.dataset.publicationEvidence=e.part;p.dataset.publicationPrecision=e.precision;p.dataset.publicationVersion=e.version;p.dataset.publicationReceipt=e.receipt;
   }}
  }
 }else line(orig,'p','원본 목록 입력 없음 · 원문 검증 0건');
 const d=line(root,'details','');line(d,'summary','등록 수집처 및 입력 상태 보기');
 for(const s of r.sources){line(d,'p',s.name+' · '+cadence[s.cadence]+' · '+(s.rights==='authorized'?'권리 확인 입력값 (독립 검증 전)':'자동수집 권리 미확인/제한'));}
 for(const j of r.results){const item=line(d,'article','');item.dataset.collectionJob=j.id;line(item,'p',j.id+' · '+j.title+' · '+labels[j.state]+' · 현재 연속 실패 횟수 '+j.attempts+' · 누적 일시 오류 '+j.eventCounts['transient-failure']+'회 · 버전 '+(j.versionRef??'미확인'));if(j.resubmissions)line(item,'p','현재 버전 최초 등록 '+j.firstSubmittedAt+' · 재제출 '+j.resubmissions+'회');if(j.nonpublicationEvidence){const e=j.nonpublicationEvidence;line(item,'p','해당 자료 미발표 명시 원문: '+e.quote+' · 확인 입력 시점 '+e.at+' · 이후 발표 여부 미확인');const link=line(item,'a','입력 근거 원문');link.href=e.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';}else if(!j.versionRef)line(item,'p','자료 미확보 · 미발표 여부 단정 불가');}
}
function clear(){++epoch;packet=empty();fedStatus=null;originalList=null;privateHypotheses=null;$('icFile').value='';show();}
function reset(){watchlist.reset();$('icMissingOutlooks')?.remove();$('icConsent').checked=false;clear();}
$('icConsent').onchange=()=>{if(!$('icConsent').checked)$('icMissingOutlooks')?.remove();clear();};
$('icClear').onclick=()=>{$('icMissingOutlooks')?.remove();$('icConsent').checked=false;clear();};
$('icFile').onchange=async()=>{const token=++epoch;packet=empty();fedStatus=null;originalList=null;privateHypotheses=null;show();try{const f=$('icFile').files[0];if(!active()||!f||!f.size||f.size>2000000||!$('icConsent').checked)throw Error('자료 이용권한 또는 파일 크기 확인');const bytes=await f.arrayBuffer();if(token!==epoch||!active()||!$('icConsent').checked)return;const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));if(raw.format===PRIVATE_INSTITUTION_HYPOTHESIS_FORMAT){privateHypotheses=reviewPrivateInstitutionHypotheses(raw,{consent:true});}else if(raw.format===ORIGINAL_REPORT_LIST_FORMAT){originalList=reviewOriginalReportList(raw,{consent:true});}else if(raw.format===REPORT_CAPTURE_FORMAT){originalList=reviewCapturedOriginalList(raw,{consent:true});}else if(raw.format==='INVESTLAB_FED_STATUS_V1'){fedStatus=reviewFedStatus(raw,{consent:true,asOf:new Date().toISOString()});}else{reviewCollectionPacket(raw,{consent:true,asOf:new Date().toISOString()});packet=raw;}show();}catch(e){if(token===epoch)$('icStatus').textContent='등록 보류: '+e.message;}finally{if(token===epoch)$('icFile').value='';}};
function tab(){section.hidden=$('institutionTab').value!=='collection';if(section.hidden)reset();else show();}
$('institutionTab').addEventListener('change',tab);
new MutationObserver(records=>{if(section.hidden||records.some(r=>r.oldValue===null))reset();}).observe(section,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
window.addEventListener('pagehide',reset);tab();


function renderFailures(root,jobs){
 const records=jobs.flatMap(job=>job.failureHistory.map(run=>({job,run})));
 if(!records.length)return;
 records.sort((a,b)=>Date.parse(b.run.lastFailure)-Date.parse(a.run.lastFailure));
 const panel=line(root,'details','');
 panel.id='icFailureHistory';
 const count=outcome=>records.filter(x=>x.run.outcome===outcome).length;
 line(panel,'summary','일시 오류 이력 '+records.length+'건 · 미해결 '+count(null)+'건');
 line(panel,'p','같은 요청의 연속 오류를 한 건으로 묶었습니다. 이후 자동 확보 '+count('auto-acquired')+'건 · 수동 제출 '+count('manual-submitted')+'건 · 권리 차단 '+count('rights-blocked')+'건 · 신규 없음 '+count('no-new-release')+'건 · 미발표 명시 '+count('explicit-nonpublication')+'건');
 line(panel,'p','입력 기록만 대조합니다. 자료 확보 이후 검토 결과는 현재 요청 상태에서 확인하세요. 재시도나 알림을 실행하지 않습니다.');
 const filter=line(line(panel,'label','오류 이력 보기 '),'select','');
 for(const [value,title] of [['all','전체'],['open','미해결'],['multiple','두 번 이상 실패'],['manual','수동 제출로 종료'],['automatic','자동 확보로 종료']])filter.add(new Option(title,value));
 const result=line(panel,'div','');
 const names={'auto-acquired':'자동 확보','manual-submitted':'수동 제출'};
 function render(){
  const rows=records.filter(({run:r})=>filter.value==='open'?!r.outcome:
   filter.value==='multiple'?r.failures>=2:filter.value==='manual'?r.outcome==='manual-submitted':
   filter.value==='automatic'?r.outcome==='auto-acquired':true);
  result.replaceChildren();
  line(result,'p','표시 대상 '+rows.length+'건');
  let i=0;
  const list=line(result,'div',''),more=line(result,'button','이력 더 보기');
  more.type='button';
  more.onclick=()=>{
   const end=Math.min(i+15,rows.length);
   for(;i<end;i++){
    const {job,run}=rows[i],item=line(list,'article','');
    line(item,'h4',job.sourceName+' · '+job.title+' · '+job.id);
    line(item,'p','연속 실패 '+run.failures+'회 · 최초 '+run.start+' · 마지막 '+run.lastFailure);
    line(item,'p',run.outcome?(names[run.outcome]??labels[run.outcome])+' · '+run.endedAt+(run.versionRef?' · 버전 '+run.versionRef:''):
      '미해결 · '+labels[job.state]+(job.manualRequest?' · 수동 확보 요청 후보':''));
   }
   more.hidden=i>=rows.length;
  };
  more.onclick();
 }
 filter.onchange=render;
 render();
}

function openRequestedCollection(){
 if(location.hash!=='#institutionCollectionReview')return;
 const select=$('institutionTab');
 if(select.value!=='collection'){
  select.value='collection';
  select.dispatchEvent(new Event('change',{bubbles:true}));
 }
 const details=$('icConsent').closest('details');
 if(details)details.open=true;
 details?.scrollIntoView({block:'start'});
}
window.addEventListener('hashchange',openRequestedCollection);
if(document.readyState==='complete')openRequestedCollection();
else window.addEventListener('load',openRequestedCollection,{once:true});

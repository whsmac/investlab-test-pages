import {retainedReportIdentity} from './phase2-retained-report-identity.mjs';
import {reviewCollectionPacket} from './phase2-institution-collection.mjs';
import {inspectEvidenceBytes,REVIEW_FILE_MAX} from './shared-evidence-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';

// The original stays on the user's device. Only a local reference is added.
// No entry can verify itself, grant rights or confirm a shared submission.
export async function stageManualSource(packet,jobId,file,{consent=false,asOf}={}){
 const review=reviewCollectionPacket(packet,{consent,asOf});
 const job=review.manualRequests.find(j=>j.id===jobId);
 if(!job||job.state==='rights-blocked'||job.publishedAt&&instant(job.publishedAt)>instant(asOf))
  throw Error('현재 요청의 이용권한·발표일·등록 상태를 확인하세요.');
 if(packet.events.some(e=>e.jobId===jobId&&instant(e.at)>=instant(asOf)))
  throw Error('같은 시각 또는 이후 상태 기록이 있어 추가를 보류합니다.');
 if(!file||!Number.isSafeInteger(file.size)||file.size<1||file.size>REVIEW_FILE_MAX)
  throw Error('10MB 이하의 PDF 또는 사진을 선택하세요.');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes.length!==file.size)throw Error('파일 크기가 달라졌습니다.');
 const evidence=await inspectEvidenceBytes(bytes,file.type);
 const versionRef='sha256:'+evidence.sha256;
 const prior=packet.events.find(e=>instant(e.at)<=instant(asOf)&&['auto-acquired','manual-submitted'].includes(e.kind)&&
  [versionRef,evidence.sha256].includes(e.versionRef?.toLowerCase()));
 if(prior)throw Error('같은 파일 지문이 이미 있습니다. 기존 요청 REQ-'+prior.jobId+'의 검토 결과를 확인하세요.');
 const retained=retainedReportIdentity(evidence.sha256);
 if(retained)throw Error('개인 보존 기관 보고서 '+retained.number+'번 '+(retained.part==='attachment'?'별첨':retained.edition==='historical-summary'?'기존 요약판':'본편')+'과 동일 지문입니다. 기존 판본을 재사용하고 신규 등록·평가는 보류하세요.');
 const next=structuredClone(packet);
 next.events.push({id:crypto.randomUUID(),jobId,kind:'manual-submitted',versionRef,at:asOf,
  reason:'개인 기기 파일 지문 등록 · '+evidence.mime+' · '+evidence.size+' bytes · 원문 미전송·미검증'});
 if(new TextEncoder().encode(JSON.stringify(next)).length>2000000)throw Error('갱신 결과가 수집 상태 파일 한도(2MB)를 초과합니다.');
 const result=reviewCollectionPacket(next,{consent,asOf}).results.find(j=>j.id===jobId);
 if(result?.state!=='review-pending'||result.versionRef!==versionRef)throw Error('수동 등록 결과를 확인하세요.');
 return next;
}

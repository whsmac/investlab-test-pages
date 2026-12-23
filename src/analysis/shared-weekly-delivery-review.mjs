// D9-E1: prepare a local, content-bound weekly review artifact. No recipient or mail transport.
import {readSharedReport} from './shared-report-demo.mjs';
import {reportCopyText} from './shared-report-copy.mjs';
import {reviewScheduledEvents} from './shared-scheduled-event-review.mjs';
import {weeklyReservationDecision,kstWeekKey,weeklyScreenReviewDecision} from './common-alert-review.mjs';
import {kstAlertDay} from './phase2-alert-policy.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {fingerprint} from './briefing-review-archive.mjs';
export const WEEKLY_REVIEW_FORMAT='INVESTLAB_WEEKLY_DELIVERY_LOCAL_V1';
export const MAX_WEEKLY_REVIEW_BYTES=3000000;
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const fields=['ticker','status','note'];
export async function prepareWeeklyReview({report,scheduledAt,reviewedAt,marketReview,scheduledEvents=null},{asOf,consent=false}={}){
 req(consent===true&&[scheduledAt,reviewedAt,asOf].every(x=>instant(x)!==null)&&instant(scheduledAt)<=instant(reviewedAt)&&instant(reviewedAt)<=instant(asOf)&&kstWeekKey(scheduledAt)===kstWeekKey(reviewedAt)&&kstWeekKey(reviewedAt)===kstWeekKey(asOf),'주간 검토 시점 또는 이용조건 오류');
 const r=readSharedReport(report,{consent:true});
 const yesterday=new Date(Date.parse(kstAlertDay(reviewedAt))-86400000).toISOString().slice(0,10);
 req(r.kind==='weekly'&&instant(r.asOf)>=instant(scheduledAt)&&instant(r.asOf)<=instant(reviewedAt)&&r.end>=yesterday&&r.end<=kstAlertDay(reviewedAt)&&r.latestMarketReview==='insufficient','발송 시점의 최신 주간 보고서 필요');
 req(Array.isArray(marketReview)&&marketReview.length===2&&new Set(marketReview.map(x=>x?.ticker)).size===2&&marketReview.every(x=>exact(x,fields)&&['NDX','SPX'].includes(x.ticker)&&x.status==='insufficient'&&typeof x.note==='string'&&x.note.trim().length>0&&x.note.length<=1000),'두 지수의 최신 급등락 자료 부족 확인 및 사유 필요');
 const review=marketReview.map(x=>({...x,note:x.note.trim()})).sort((a,b)=>a.ticker.localeCompare(b.ticker));
 const calendar=scheduledEvents===null?null:reviewScheduledEvents(scheduledEvents,{asOf:reviewedAt,consent:true,days:7}).snapshot;
 const body={format:WEEKLY_REVIEW_FORMAT,report:r,scheduledAt,reviewedAt,marketReview:review,scheduledEvents:calendar};
 const envelope={...body,contentHash:await fingerprint(body),reviewOnly:true,actualDelivery:false};
 req(new TextEncoder().encode(JSON.stringify(envelope)).length<=MAX_WEEKLY_REVIEW_BYTES,'주간 검토 파일 용량 초과');
 return envelope;
}
export async function readWeeklyReview(p,{asOf,consent=false}={}){
 req(exact(p,['format','report','scheduledAt','reviewedAt','marketReview','scheduledEvents','contentHash','reviewOnly','actualDelivery'])&&p.format===WEEKLY_REVIEW_FORMAT&&p.reviewOnly===true&&p.actualDelivery===false,'주간 검토 파일 규격 오류');
 const rebuilt=await prepareWeeklyReview(p,{asOf,consent});
 req(JSON.stringify(rebuilt)===JSON.stringify(p),'주간 검토 원본 또는 해시 불일치');
 return rebuilt;
}
export async function weeklyReviewText(p,opt){
 const r=await readWeeklyReview(p,opt),lines=['[발송 준비 검토용 · 실제 이메일 미발송]',reportCopyText(r.report,{consent:true}),'','발송 기준시각 '+r.scheduledAt,'최신 전망 검토 '+r.reviewedAt];
 for(const x of r.marketReview)lines.push((x.ticker==='NDX'?'나스닥100 (NDX)':'S&P500 (SPX)')+' · 급등·급락 자료 부족: '+x.note);
 if(r.scheduledEvents){const c=reviewScheduledEvents(r.scheduledEvents,{asOf:r.reviewedAt,consent:true,days:7});lines.push('예정 일정 검토 후보 '+c.start+' ~ '+c.end+' · 출처 미검증');for(const x of c.rows)lines.push(x.title+' · '+x.scheduledDate+' KST · '+(x.scheduledAt??'시각 미확인')+' · '+x.sourceUrl);}
 else lines.push('예정 일정 자료 미연결');
 lines.push('미연결 자료는 안전 또는 이벤트 부재를 뜻하지 않음','원본 해시 '+r.contentHash);
 return lines.join('\n');
}
export async function reviewWeeklyReservation(p,{asOf,consent=false,userId,optedIn=false,previous=null}={}){
 const r=await readWeeklyReview(p,{asOf,consent});
 // Local prototype only: require fresh explicit review, and bind retries to same prepared content.
 req(instant(asOf)-instant(r.reviewedAt)<=86400000,'최신 전망 재검토 필요');
 if(previous)req(previous.contentHash===r.contentHash&&previous.scheduledAt===r.scheduledAt,'예약 원본 또는 일정 충돌');
 const v=weeklyReservationDecision({userId,now:asOf,scheduledAt:r.scheduledAt,optedIn,report:r.report,previous});
 return {...v,actualDelivery:false,record:v.reserve?{...v.record,contentHash:r.contentHash,scheduledAt:r.scheduledAt}:null};
}


// On-demand alternative to email preparation. Validated local report only; no schedule or recipient.
export function weeklyScreenText(raw,{asOf,consent=false,requested=false}={}){
 req(consent===true,'화면 자료 이용조건 확인 필요');
 const report=readSharedReport(raw,{consent:true});
 const decision=weeklyScreenReviewDecision({now:asOf,report,requested});
 req(decision.display,'화면 검토 보류: '+decision.reason);
 return {text:[decision.stale?'[과거 주간 연구자료 · 최신 자료 아님]':'[주간 연구자료 · 화면만 표시]','합성 검토 자료 · 실제 이메일 미발송 · 자동 알림 없음',reportCopyText(report,{consent:true})].join('\n'),...decision,synthetic:true};
}

// Historical read only. Validate the original at review time without reopening
// the reservation window or treating a preparation file as a delivery receipt.
export async function compareStoredWeeklyReview(raw,selected,{asOf,consent=false}={}){
 const now=instant(asOf),then=instant(raw?.reviewedAt);
 req(consent===true&&now!==null&&then!==null&&then<=now,'주간 검토 시점 및 이용조건 확인');
 const report=readSharedReport(selected,{consent});
 req(report.kind==='weekly','주간 보고서 선택 필요');
 const prepared=await readWeeklyReview(raw,{asOf:raw.reviewedAt,consent});
 req(prepared.report.id===report.id&&prepared.report.version===report.version,'보고서 원본 또는 버전 불일치');
 req(JSON.stringify(prepared.report)===JSON.stringify(report),'같은 버전의 보고서 내용 충돌');
 return {id:report.id,version:report.version,reviewedAt:prepared.reviewedAt,
  scheduledAt:prepared.scheduledAt,contentHash:prepared.contentHash,
  marketReview:prepared.marketReview,actualDelivery:false,reserve:false,sendEmail:false};
}

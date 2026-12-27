// D07 collection evidence only. Same common recurring event ledger, not actual authentication/contents.
import {FED_BRIEF_RECEIPTS} from './phase15-fed-briefing-receipts.mjs';
import {RECURRING_EVENTS} from './phase15-recurring-events.mjs';
import {BOARD_FEEDS} from './phase15-fed-briefing.mjs';
import {validDay} from './phase15-model.mjs';
export const BOARD_BRIEF_GROUP='board-brief';
const utc=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(s)&&validDay(s.slice(0,10))&&Number(s.slice(11,13))<24&&Number(s.slice(14,16))<60&&Number(s.slice(17,19))<60&&Number.isFinite(Date.parse(s));
const kst=s=>new Date(Date.parse(s)+9*3600000).toISOString().slice(0,10);
const t=s=>Date.parse(s);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const policy=/^https:\/\/www\.federalreserve\.gov\/newsevents\/pressreleases\/monetary\d{8}[a-z]\.htm$/;
const speech=/^https:\/\/www\.federalreserve\.gov\/newsevents\/speech\/[a-z]+\d{8}[a-z]\.htm$/;
const minutes=/^https:\/\/www\.federalreserve\.gov\/monetarypolicy\/fomcminutes\d{8}\.htm$/;
const receiptFeed=r=>r.category==='policy-speech'&&speech.test(r.url)&&r.releaseUrl===r.url?'speech':r.category==='fomc-minutes'&&minutes.test(r.url)&&policy.test(r.releaseUrl)||['policy-statement','policy-release'].includes(r.category)&&policy.test(r.url)&&r.releaseUrl===r.url?'policy':null;
const statusText={success:'수집 성공','no-new-eligible':'신규 대상 없음 확인',failed:'수집 실패',delayed:'수집 지연','definition-changed':'정의 확인 보류',unverified:'수집 성공 근거 미확인',conflict:'수집 기록 충돌'};
const reasons={'official-release-exact-readback':'신규 공식 요약 exact 보관/재조회','official-feed-reviewed-no-new-eligible':'공식 목록 검토 · 신규 적격 원문 없음','official-source-unavailable':'공식 원천 접근 실패','official-release-delayed':'공식 발표 지연','definition-changed':'정의 또는 권리 확인 보류','readback-failed':'보관판 재조회 실패','receipt-missing':'보관 근거 확인 필요','missing-data':'원천 누락','official-release-unconfirmed':'공식 발표 미확인'};
const reasonText=x=>Object.hasOwn(reasons,x)?reasons[x]:'기록된 사유 상세 미확인';
export function boardBriefCollectionView({knownAt,events=RECURRING_EVENTS,receipts=FED_BRIEF_RECEIPTS}={}){
 if(!utc(knownAt))return null;
 const verified=receipts.filter(r=>r&&receiptFeed(r)&&utc(r.publishedAt)&&utc(r.collectedAt)&&t(r.publishedAt)<=t(r.collectedAt)&&t(r.collectedAt)<=t(knownAt)&&hex(r.version)&&r.key==='phase15_fed_brief_'+r.publishedAt.slice(0,10).replaceAll('-','')+'_'+r.version.slice(0,16));
 const lastSuccessAt=verified.map(r=>r.collectedAt).sort((a,b)=>t(b)-t(a))[0]||null;
 const candidates=events.filter(e=>e?.group===BOARD_BRIEF_GROUP&&e.itemId==='fed_briefing'&&Object.hasOwn(BOARD_FEEDS,e.feed)&&e.sourceUrl===BOARD_FEEDS[e.feed]&&['success','no-new-eligible','failed','delayed','definition-changed'].includes(e.status)&&validDay(e.checkedOn)&&e.checkedOn<=kst(knownAt)&&(e.at===null||utc(e.at)&&t(e.at)<=t(knownAt)&&kst(e.at)===e.checkedOn));
 if(!candidates.length)return lastSuccessAt?{collectionStatus:'수집 성공',lastSuccessAt,lastEventAt:null,reasonCode:null,checkedOn:null,detail:'선택 공식 요약 '+verified.length+'건 exact 저장/재조회 근거 (정기 실행·전체 자료 수용 아님)'}:null;
 const latestDay=candidates.map(e=>e.checkedOn).sort().at(-1);
 const perFeed=Object.keys(BOARD_FEEDS).map(feed=>{
  const rows=candidates.filter(e=>e.feed===feed&&e.checkedOn===latestDay).map(e=>{
   let status=e.status;
   // Only an explicit completed source-list review with no pending candidates can show no-new.
   const reviewed=Number.isSafeInteger(e.reviewedCount)&&e.reviewedCount>0&&e.eligiblePending===0;
   const versions=e.receiptVersions;
   if(status==='success'&&(!reviewed||!e.at||e.reason!=='official-release-exact-readback'||!Array.isArray(versions)||!versions.length||new Set(versions).size!==versions.length||!versions.every(v=>hex(v)&&verified.some(r=>r.version===v&&receiptFeed(r)===feed&&kst(r.collectedAt)===e.checkedOn&&t(r.collectedAt)<=t(e.at)))))status='unverified';
   if(status==='no-new-eligible'&&(!reviewed||!e.at||e.reason!=='official-feed-reviewed-no-new-eligible'||versions!==undefined&&(!Array.isArray(versions)||versions.length!==0)))status='unverified';
   return {status,at:e.at,reason:status==='unverified'?'보관 또는 검토 근거 확인 필요':reasonText(e.reason),identity:JSON.stringify([e.status,e.reason,reviewed,e.reviewedCount,e.eligiblePending,Array.isArray(versions)?[...versions].sort():null])};
  });
  if(!rows.length)return null;
  const dated=rows.filter(x=>x.at).sort((a,b)=>t(b.at)-t(a.at)),latest=dated[0]||rows[0];
  const ties=rows.filter(x=>!x.at||x.at&&latest.at&&t(x.at)===t(latest.at));
  if(ties.some(x=>x.identity!==latest.identity))return {status:'conflict',at:null,reason:'동일일 이벤트 순서·상태 충돌'};
  return latest;
 });
 const present=perFeed.filter(Boolean),issue=['conflict','definition-changed','failed','delayed','unverified'].map(s=>present.find(x=>x.status===s)).find(Boolean);
 const latest=[...present].sort((a,b)=>(t(b.at)||0)-(t(a.at)||0))[0],chosen=issue||latest;
 return {collectionStatus:issue?statusText[issue.status]:present.length<2?'일부 수집 확인':present.every(e=>e.status==='no-new-eligible')?statusText['no-new-eligible']:statusText.success,
  lastSuccessAt,lastEventAt:chosen.at,reasonCode:null,checkedOn:latestDay,detail:latestDay+' 공식 RSS '+present.length+'/2 경로 확인 · '+chosen.reason+' · 전체 자료 수용 아님'};
}

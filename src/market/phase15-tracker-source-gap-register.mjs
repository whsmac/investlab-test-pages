// Current source-method gap register (archived evidence, not market observations).
// No claim that an unlocated free quote is universally unavailable or requires purchase.
import {dailyReviewWorklist,dailyReviewHistory} from './phase15-daily-review.mjs';
import {TRACKER_SOURCE_ROUTES} from './phase15-tracker-source-routes.mjs';
import {trackerDefinitionFollowups} from './phase15-tracker-followup.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory,publicResearchHistoryDayStatus} from './phase15-public-research-history.mjs';
import {parsePublicResearchNotes} from './phase15-public-research-notes.mjs';
const row=(availability,required,reason)=>Object.freeze({availability,required,reason});
const gaps=Object.freeze({
 sp500_forward_pe:row('license-limited','동일 NTM 상세 장기 원표 및 제품형 데이터','공개 표시 및 FSR 대안은 사용 가능, 상세 원표·제품용 데이터 별도 조건'),
 nasdaq100_forward_pe:row('basis-unverified','동일 NTM 산식·판본','공개 표시 및 저장 API 이력의 산식/기준일 트래커 원본 미대조'),
 sox_forward_pe:row('license-limited','동일 SOX NTM 상세 장기 원표 및 제품형 데이터','공개 표시값 및 중앙값/추정판과 지수 원표 정의 다름; 별도 원표 조건'),
 cdx_ig:row('free-exact-unconfirmed','IG47V1 북미 5Y 동일 시각 원호가','공개 DTCC 중앙값/청산가격과 딜러 원호가 다름. 무료 원호가 미확인; 유료 필수 여부 불확정'),
 cdx_hy:row('free-exact-unconfirmed','HY47V2 북미 5Y 동일 시각 원호가','가격 pt와 등가 스프레드 bp 분리. 무료 원호가 미확인; 유료 필수 여부 불확정'),
 nasdaq100_growth_margin:row('free-exact-unconfirmed','Nasdaq-100 CY2027 순이익률 전망','같은 지수/기간/순이익·매출 정의의 공개 전망 미확인. EPS/TTM 대체 불가'),
 hbm_price:row('free-exact-unconfirmed','동일 HBM 규격·계약일·단위 실제 계약가격','모델/혼합 ASP·LTA 보도와 실제 계약가 별도. 공개 연속 원장 미확인'),
 algo_buying:row('basis-unverified','동일 Goldman Sachs CTA 모델 일별 추정 원표','공개 조건부 1주·1개월 전망은 실제 순매수 또는 같은 일별 추정 원표 아님'),
 retail_buying:row('basis-unverified','동일 개인 현물 순매수 추정','공개 주간/기간 보도 및 분기 Z.1과 동일 일별 모집단 불일치'),
 pension_buying:row('basis-unverified','동일 연기금 실제 또는 예상 매수','공개 연말/월말 추정·실적 정의 다름; 분기 대안 별도'),
 institutional_buying:row('basis-unverified','동일 기관 현물 순매수 추정','글로벌 리밸런싱 전망·펀드 유입·CFTC 파생 포지션 별도'),
 margin_debt:row('basis-unverified','FINRA 월말 차변잔고 동일 트래커 원행','공식 무료 월말 표 기존 확보; 분기 Z.1과 구분. 원본 미대조'),
 dram_price:row('basis-unverified','동일 DRAM 규격 및 현물/계약 단위','제품별 공개 현물 호가 및 PPI 대안은 동일 트래커 원행 아님'),
 nand_price:row('basis-unverified','동일 NAND 규격 및 현물/계약 단위','제품별 공개 현물 호가 및 PPI 대안은 동일 트래커 원행 아님'),
 inventory:row('paid-detail-observed','서버 DRAM/eSSD 공급사별 정량 재고','TrendForce 12/16 상세 DRAM 표 기존 조회 결제 요구; 공개 정성/회사 회계 재고/리드타임은 별도. eSSD 동일 재고량 공개 미확인')
});
const labels=Object.freeze({'license-limited':'상세 원표/제품 이용조건 별도','basis-unverified':'공개/보관 참고판과 동일 기준 미대조','free-exact-unconfirmed':'동일 정의 무료 수치 미확인','paid-detail-observed':'특정 상세 유료 자료 확인 · 구매 안 함'});
const prior=Object.fromEntries(trackerDefinitionFollowups(dailyReviewWorklist().map(x=>({id:x.id,outcome:'not-checked'}))).map(x=>[x.id,x]));
const cta=Object.freeze({source:'https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16',asOf:'2026-12-21',kind:'전망 추정',publishedOn:'2026-12-22'});
export function trackerSourceGap(id){
 const g=gaps[id];if(!Object.hasOwn(gaps,id))return null;
 const r=TRACKER_SOURCE_ROUTES[id],p=prior[id];
 const reference=r?{asOf:/^\d{4}-\d{2}(?:-\d{2})?$/.test(r.asOf)?r.asOf:null,referenceNote:/^\d{4}-\d{2}(?:-\d{2})?$/.test(r.asOf)?null:r.asOf,kind:r.kind,links:r.routes.map(s=>({source:s.source,url:s.url,method:s.method,access:s.access}))}:id==='algo_buying'?{asOf:cta.asOf,kind:cta.kind,publishedOn:cta.publishedOn,links:[{url:cta.source,method:'기존 조건부 전망 보도'}]}:
 p?{asOf:p.referenceMonth??p.referenceSession?.slice(0,10)??null,sessionAt:p.referenceSession??null,kind:['margin_debt','dram_price','nand_price'].includes(id)?'보고':'추정',links:[{url:p.source,method:p.followup}],archiveCheckedOn:p.archiveCheckedOn??null}:null;
 return {id,...g,reference};
}
export function trackerSourceGapLabel(id){
 const g=trackerSourceGap(id);if(!g)return null;
 return labels[g.availability]+' · '+g.required+' · '+g.reason+' · 기존 조사 기록, 새 조회 아님';
}
export function buildTrackerSourceGapRegister({knownAt,publicResearch=null,publicHistory=null}={}){
 if(typeof knownAt!=='string'||!Number.isFinite(Date.parse(knownAt))||new Date(knownAt).toISOString()!==knownAt)throw Error('invalid-source-gap-register');
 const checkedOn=new Date(Date.parse(knownAt)+9*3600000).toISOString().slice(0,10);
 if(checkedOn<'2026-12-30')throw Error('source-gap-register-before-baseline');
 if(publicHistory!==null){
  const note=publicResearch===null?null:parsePublicResearchNotes(publicResearch,Date.parse(knownAt));
  if(note&&note.checkedOn!==checkedOn)throw Error('source-gap-register-note-day');
  const cumulative=note?mergePublicResearchHistory([publicHistory,note],{knownAt}):parsePublicResearchHistory(publicHistory,Date.parse(knownAt)),base=buildTrackerSourceGapRegister({knownAt});
  const summarize=r=>({...r,publicHistoryStatus:publicResearchHistoryDayStatus(cumulative,r.id,checkedOn)});
  return {...base,format:'P15_TRACKER_SOURCE_GAP_REGISTER_2',publicHistory:cumulative,items:base.items.map(summarize),sections:base.sections.map(summarize)};
 }
 const notes=publicResearch?parsePublicResearchNotes(publicResearch,Date.parse(knownAt)):null;
 if(notes&&notes.checkedOn!==checkedOn)throw Error('source-gap-register-note-day');
 const latest=dailyReviewHistory({knownAt})[0],work=dailyReviewWorklist();
 const items=work.map(w=>{
  const previous=latest?.items.get(w.id),gap=trackerSourceGap(w.id);
  return {id:w.id,label:w.label,mode:w.mode,route:w.route,gap,...(w.id==='vix'?{approvedReference:{source:'Yahoo Finance',url:TRACKER_SOURCE_ROUTES.vix.routes[0].url,asOf:TRACKER_SOURCE_ROUTES.vix.asOf,kind:TRACKER_SOURCE_ROUTES.vix.kind}}:{}),previousRecorded:previous?{checkedOn:previous.checkedOn,outcome:previous.outcome,observedOn:previous.observedOn,sourceUrl:previous.sourceUrl}:null,
   sourceNotes:notes?.items.filter(r=>r.id===w.id)??[]};
 });
 return {format:'P15_TRACKER_SOURCE_GAP_REGISTER_1',checkedOn,preparedAt:knownAt,reviewBaselineOn:'2026-12-30',tracked:items.length,explicitGapCount:items.filter(x=>x.gap).length,
  latestActualRun:latest?.completedAt??null,items,sections:[{id:'inventory',gap:trackerSourceGap('inventory'),sourceNotes:notes?.items.filter(r=>r.id==='inventory')??[]}],
  collectionExecuted:false,stored:false,formalOutcome:null};
}

import {RECURRING_RECEIPTS} from '../market/phase15-recurring-receipts.mjs';
import {TRACKER_FACT_RECEIPTS} from '../market/phase15-tracker-fact-receipts.mjs';
import {OFFICIAL_GAP_KEYS} from '../market/phase15-official-gap-keys.mjs';
import {dailyReviewHistory} from '../market/phase15-daily-review.mjs';
import {CURATED_REPORT_RECEIPTS} from '../market/phase15-curated-report-receipts.mjs';
import {ACCOUNT_DAY_RECEIPTS,validAccountReceipt} from '../market/phase15-account-receipts.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {closeBoundaryDay} from './observation-status.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {el,fold} from './ui.mjs';

// A receipt proves when this edition was collected, not when the value
// first became public. Only expose timestamps for the exact reviewed row.
function receiptTiming(record,item,completedAt){
 if(!record||record.last!==item.observedOn||record.url!==item.sourceUrl||
    !(Date.parse(record.collectedAt)<=Date.parse(completedAt)))return '';
 const release=validDay(record.publishedOn)?record.publishedOn+' 발표':'발표일 미기록';
 return '보관본 수집 '+record.collectedAt+' · '+release;
}

// Apply the cutoff to each receipt separately, including a second source
// for the same indicator with an earlier observation and a later collection.
function receiptDates(record,item,completedAt,asOf){
 const timing=receiptTiming(record,item,completedAt);
 const month=/^\d{4}-\d{2}$/.test(item.observedOn)&&validDay(item.observedOn+'-01');
 const dated=month||validDay(item.observedOn);
 const later=dated&&item.observedOn>(month?asOf.slice(0,7):asOf);
 // A same-day receipt does not establish availability at the market close.
 const collectedLater=!!timing&&dated&&!later&&new Date(record.collectedAt).toISOString().slice(0,10)>asOf;
 const afterClose=!!timing&&dated&&!later&&!collectedLater&&closeBoundaryDay(record.collectedAt)>asOf;
 return {timing,later,collectedLater,afterClose};
}

// Only the representative receipts validated by the 1.5 daily ledger.
// Repeated reviews of the same receipt are not additional observations.
const manifest=new Map([...ACCOUNT_DAY_RECEIPTS,...CURATED_REPORT_RECEIPTS,...RECURRING_RECEIPTS,
 ...OFFICIAL_GAP_KEYS,...TRACKER_FACT_RECEIPTS].map(r=>[r.id+'|'+r.key,r]));
const labels={
 cdx_hy:'등가 스프레드 환산 추정',cdx_ig:'거래 중앙값 보고',
 nasdaq100_futures:'보고 · 공식 정산 미확인',hy_spread:'추정 · 전달 자료',vix:'종가 보도 · 보고',
 algo_buying:'시나리오 추정',sp500_growth_margin:'성장률 전망 추정',
 hbm_price:'보도 환산 추정',gpu_price:'매물 호가 표본 보고',
 margin_debt:'Z.1 잔액 추정',retail_buying:'Z.1 수급 추정',pension_buying:'Z.1 수급 추정',
 institutional_buying:'Z.1 수급 추정',dram_price:'생산자물가지수 보고',nand_price:'생산자물가지수 보고'
};
function receiptKind(r,record){
 if(r.outcome!=='new-observation')return r.outcome==='existing-reused'?'기존 자료 재사용':'점검 기록';
 return record?.kind??labels[r.id]??(r.id.endsWith('_forward_pe')?'선행 배수 추정':'관측·보고');
}
// Join secondary public receipts only to their own completed review.
// Never promote a supplemental receipt into the representative series.
function secondaryReceipts(history,asOf){
 const groups=new Map(),seen=new Set();
 const records=ACCOUNT_DAY_RECEIPTS.filter(validAccountReceipt);
 for(const run of history){
  const batch=records.filter(c=>Date.parse(c.collectedAt)<=Date.parse(run.completedAt)&&
   new Date(Date.parse(c.collectedAt)+9*3600000).toISOString().slice(0,10)===run.checkedOn);
  for(const primary of batch){
   const r=run.items.get(primary.id);
   if(r?.outcome!=='new-observation'||r.receiptKey!==primary.key||
      r.observedOn!==primary.last||r.sourceUrl!==primary.url)continue;
   for(const c of batch){
    if(c.id!==primary.id||c.end!==primary.end||c.last===primary.last||seen.has(c.key))continue;
    seen.add(c.key);
    if(!groups.has(c.id))groups.set(c.id,{extra:[],archived:[]});
    const group=groups.get(c.id);
    const list=run===history[0]?group.extra:group.archived;
    list.push({date:c.last,url:c.url,kind:c.kind,checkedOn:run.checkedOn,
     ...receiptDates(c,{observedOn:c.last,sourceUrl:c.url},run.completedAt,asOf)});
   }
  }
 }
 return groups;
}
function reviewTrail(history,id,asOf,{extra=[],archived=[]}={}){
 const seen=new Set(),editions=[];
 for(const run of history){
  const r=run.items.get(id);
  if(r?.outcome!=='new-observation'||seen.has(r.receiptKey))continue;
  const record=manifest.get(id+'|'+r.receiptKey);
  const dates=receiptDates(record,r,run.completedAt,asOf);
  if(!dates.timing)continue;
  seen.add(r.receiptKey);
  editions.push({date:r.observedOn,kind:receiptKind(r,record),url:r.sourceUrl,...dates});
 }
 // Review order and observation order can differ after a backfill.
 editions.sort((a,b)=>b.date.localeCompare(a.date));
 // Only the date is shared. Public receipts cannot establish equal closes.
 const sameDay=editions.filter(point=>[...extra,...archived].some(other=>
  other.date===point.date&&other.url!==point.url));
 return {extra,archived,sameDay,editions:editions.length,latest:editions[0],
  byClose:editions.find(x=>!x.later&&!x.collectedLater&&!x.afterClose)};
}

// Receipt-only join. Never infer a market value or eligibility from a receipt.
export function intakeStatus(asOf,now=new Date()){
 if(!validDay(asOf))return null;
 const history=dailyReviewHistory({knownAt:now.toISOString()});
 const view=history[0];
 if(!view||view.items.size!==47||trackerDefinitions.some(d=>!view.items.has(d.id)))return null;
 const secondary=secondaryReceipts(history,asOf);
 const rows=trackerDefinitions.map(({id,label})=>{
  const r=view.items.get(id);
  const fresh=r.outcome==='new-observation';
  const {extra,...trail}=reviewTrail(history,id,asOf,secondary.get(id));
  const record=fresh&&manifest.get(id+'|'+r.receiptKey);
  const kind=receiptKind(r,record);
  const {timing,later,collectedLater,afterClose}=receiptDates(record,r,view.completedAt,asOf);
  return {id,label,extra,trail,timing,collectedLater,afterClose,outcome:r.outcome,status:r.label,kind,date:r.observedOn,url:r.sourceUrl,later};
 });
 return {checkedOn:view.checkedOn,completedAt:view.completedAt,asOf,rows,
  fresh:rows.filter(r=>r.outcome==='new-observation').length,
  collectedLater:rows.filter(r=>r.collectedLater).length,
  later:rows.filter(r=>r.outcome==='new-observation'&&r.later).length};
}

export function receiptStatus(r){
 if(r.afterClose)return '기준일 뉴욕 정규장 마감 후 수집 · 최초 발표 시각과 별도';
 if(r.later)return '전망 기준일 이후 관측 · 소급 제외';
 return r.collectedLater?'관측일은 기준일 이내 · 보관본은 기준일 이후 수집':'';
}

export function intakePanel(parent,asOf,coverage,ready){
 const audit=intakeStatus(asOf);
 if(!audit)return;
 const panel=fold(parent,'제안 v178 · 1.5 정기 점검과 47개 공개 모델 입력 대조');
 el(panel,'p',audit.checkedOn+' KST 점검 · 신규·보강 '+audit.fresh+'개 중 게시 종가 기준일('+asOf+') 이후 '+audit.later+'개');
 if(audit.collectedLater)el(panel,'small','관측일은 기준일 이내이나 보관본은 이후 수집한 자료 '+audit.collectedLater+'개 · 수집 시각은 최초 발표 시각과 구분합니다.');
 el(panel,'small','점검 결과와 선택한 공개 모델의 입력 기준일을 따로 표시합니다. 보관 자료가 더 최신이어도 과거 종가에 소급하지 않습니다. 점검 실패는 확보 불가 판정이 아닙니다.');
 const count=audit.rows.reduce((n,r)=>n+r.extra.length,0);
 if(count){
  const docs=fold(panel,'제안 v182 · 같은 날 확인한 추가 자료 '+count+'건');
  el(docs,'small','같은 지표의 다른 기준일 자료입니다. 신규 지표 수와 모델 신호에 중복으로 더하지 않습니다.');
  for(const row of audit.rows)for(const r of row.extra){
   const a=el(docs,'a',row.label+' · '+r.date+' · '+r.kind+' · '+new URL(r.url).hostname+(receiptStatus(r)?' · '+receiptStatus(r):''));
   a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
  }
 }
 const used=new Map(coverage.used.map(r=>[r.id,r]));
 const groups=new Map();
 for(const r of audit.rows){
  if(!groups.has(r.status))groups.set(r.status,[]);
  groups.get(r.status).push(r);
 }
 for(const [status,rows] of groups){
  const group=fold(panel,status+' · '+rows.length+'개');
  for(const r of rows){
   const item=used.get(r.id);
   el(group,'p',r.label+' · '+(r.date??'관측일 미확인')+' · '+r.kind+(receiptStatus(r)?' · '+receiptStatus(r):''));
   if(r.timing)el(group,'small',r.timing);
   if(r.url?.startsWith('https://')){
    const a=el(group,'a',new URL(r.url).hostname+' 원천');
    a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
   }
   const {latest,byClose}=r.trail;
   const past=r.outcome==='new-observation'?byClose:latest;
   if(past&&(r.outcome!=='new-observation'||past!==latest)){
    const caption=r.outcome==='new-observation'?'기준 종가까지 수집한 기록':'이전 점검 관측';
    const a=el(group,'a',caption+' · '+past.date+' · '+past.kind+' · '+new URL(past.url).hostname);
    a.href=past.url;a.target='_blank';a.rel='noopener noreferrer';
    el(group,'small',[past.timing,receiptStatus(past),'현재값으로 대체하지 않음'].filter(Boolean).join(' · '));
   }
   el(group,'small',!ready?'공개 경로 보류':item?'공개 입력 · '+(item.date??'이력 비교')+' · '+item.source+' · '+(item.estimated?'추정':'보고'):'공개 수치 미사용');
  }
 }
}

// Owner-validated inputs only. Return public labels and match flags, never values.
export function restoredIntake(audit,items,releases){
 if(!audit?.fresh)return null;
 const rows=audit.rows.filter(r=>r.outcome==='new-observation').map(r=>{
  const archive=items?.get(r.id)?.rows??[];
  const direct=archive.some(x=>x.date===r.date&&x.sourceUrl===r.url&&
   (r.id!=='cdx_ig'||x.kind==='보고')&&(r.id!=='cdx_hy'||x.kind==='추정'));
  const daily=!r.id.startsWith('cdx_')&&releases.some(x=>x.id===r.id&&x.asOf===r.date&&x.url===r.url&&x.state==='observation');
  return {label:r.label,date:r.date,kind:r.kind,matched:direct||daily,later:r.later,collectedLater:r.collectedLater,afterClose:r.afterClose};
 });
 return {rows,matched:rows.filter(r=>r.matched).length};
}

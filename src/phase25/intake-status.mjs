import {dailyReviewView} from '../market/phase15-daily-review.mjs';
import {CURATED_REPORT_RECEIPTS} from '../market/phase15-curated-report-receipts.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {el,fold} from './ui.mjs';

// Receipt-only join. Never infer a market value or eligibility from a receipt.
export function intakeStatus(asOf,now=new Date()){
 if(!validDay(asOf))return null;
 const view=dailyReviewView({knownAt:now.toISOString()});
 if(view.items.size!==47||trackerDefinitions.some(d=>!view.items.has(d.id)))return null;
 const rows=trackerDefinitions.map(({id,label})=>{
  const r=view.items.get(id);
  const fresh=r.outcome==='new-observation';
  const receipt=CURATED_REPORT_RECEIPTS.find(c=>c.id===id&&c.key===r.receiptKey);
  const kind=receipt?.series==='IRATES_DTCC_CDX_NA_HY_5Y_EQUIVALENT_SPREAD_BP'?'등가 스프레드 환산 추정':
   receipt?.series==='IRATES_DTCC_CDX_NA_IG_5Y_TRADED_MEDIAN_BP'?'거래 중앙값 보고':
   fresh&&(r.mode==='recurring'||['nasdaq100_futures','nasdaq','sox','cnn_fear_greed'].includes(id))?'관측·보고':r.outcome==='existing-reused'?'기존 자료 재사용':'점검 기록';
  const later=validDay(r.observedOn)&&r.observedOn>asOf;
  return {id,label,outcome:r.outcome,status:r.label,kind,date:r.observedOn,url:r.sourceUrl,later};
 });
 return {checkedOn:view.checkedOn,completedAt:view.completedAt,asOf,rows,
  fresh:rows.filter(r=>r.outcome==='new-observation').length,
  later:rows.filter(r=>r.outcome==='new-observation'&&r.later).length};
}

export function intakePanel(parent,asOf,coverage,ready){
 const audit=intakeStatus(asOf);
 if(!audit)return;
 const panel=fold(parent,'제안 v178 · 1.5 정기 점검과 47개 공개 모델 입력 대조');
 el(panel,'p',audit.checkedOn+' KST 점검 · 신규·보강 '+audit.fresh+'개 중 게시 종가 기준일('+asOf+') 이후 '+audit.later+'개');
 el(panel,'small','점검 결과와 선택한 공개 모델의 입력 기준일을 따로 표시합니다. 보관 자료가 더 최신이어도 과거 종가에 소급하지 않습니다. 점검 실패는 확보 불가 판정이 아닙니다.');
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
   el(group,'p',r.label+' · '+(r.date??'관측일 미확인')+' · '+r.kind+(r.later?' · 게시 기준일 이후':''));
   if(r.url?.startsWith('https://')){
    const a=el(group,'a',new URL(r.url).hostname+' 원천');
    a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
   }
   el(group,'small',!ready?'공개 경로 보류':item?'공개 입력 · '+(item.date??'이력 비교')+' · '+item.source+' · '+(item.estimated?'추정':'보고'):'공개 수치 미사용');
  }
 }
}

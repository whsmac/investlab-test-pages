import {dashboardReports} from '../src/phase25/dashboard-valuation.mjs';
import {gpuOfferPair} from '../src/phase25/chip-references.mjs';
import cryptoMood from '../src/phase25/reviewed-crypto.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
// Compare only the published 1.5 edition. No account restoration or collection.
export function compareReference(d,asOf,modules){
 const {id,reference:r}=d;
 const {dashboard,follow,gap,spot,chip,etf,xtb,sessions}=modules;
 const fail=()=>{throw Error(id+' 1.5 참고값·출처·기준 확인 필요')};
 if(!r||d.used)fail();
 const check=(row,status='참고값 일치')=>{
  if(!row.date||!row.source||!row.url||!row.kind||row.value==null)fail();
  return {...row,status:row.date.slice(0,10)>asOf?'전망 기준일 이후 · '+status:status};
 };
 const match=(q,display,kind=q.kind)=>{
  if(q.date!==r.date||q.source!==r.source||q.url!==r.url||display!==r.display||kind!==r.kind)fail();
  return check(q);
 };
 if(chip){
  const {latest:p,unit,source,kind,points}=chip;
  const row={date:p.date,value:p.value,url:p.url,unit,source,kind};
  if(id==='hbm_price'){
   const range=follow.HBM_GB_REPORTS.at(-1);
   const stack=d.changeAudit.supplement?.b;
   if(range.date!==r.date||range.url!==r.url||range.source!==r.source||
      r.display!==range.low+'~'+range.high+' USD/Gb'||r.kind!=='보고/추정'||
      !stack||stack.date!==p.date||stack.value!==p.value||stack.url!==p.url||unit!=='USD/스택')fail();
   return check(row,'스택당 보도 추정과 Gb당 범위 별도 대조');
  }
  if(id==='gpu_price'){
   const late=gpuOfferPair.published>asOf;
   if(late&&(!d.comparison.hold||r.published!==gpuOfferPair.published||d.changeAudit.amount!=null))fail();
   const pair=late?{after:gpuOfferPair.value,before:gpuOfferPair.prior,old:gpuOfferPair.priorDate}:d.changeAudit;
   if(p.date!==r.date||p.value!==pair.after||pair.before!==points.at(-2)?.value||
      pair.old!==points.at(-2)?.date||r.source!==source||r.kind!=='호가 추정'||
      r.url.split('?')[0]!==p.url||r.display!=='H100 PCIe 80GB · '+p.value.toLocaleString('en-US')+' USD/card')fail();
   if(!r.url.startsWith('https://')||unit!=='USD/카드')fail();
   return check(row,late?'호가 일치 · 기준일 이후 보도 · 변화량 제외':'호가 일치 · 체결가 제외');
  }
  if(id==='dram_price'&&sessions.some(s=>s.asOf===r.date)){
   const s=sessions.find(s=>s.asOf===r.date);
   if(s.url!==r.url||s.value!==parseFloat(r.display)||s.kind!==r.kind||s.source!==r.source||
      !points.some(point=>point.date===s.date&&point.value===s.value))fail();
   return check(row,'동일 규격 세션 대조 · 게시 시점 구분');
  }
  const sku=id==='dram_price'?'DDR5 16Gb (2Gx8) 4800/5600':'512Gb TLC wafer';
  const session=spot.groups.find(g=>g.id===id&&g.asOf===r.date&&g.rows.some(x=>x[0]===sku));
  const value=session?.rows.find(x=>x[0]===sku)?.[1];
  const day=points.find(x=>x.date===r.date.slice(0,10));
  if(!day||day.value!==value||r.display!==value+' '+spot.unit||r.kind!==spot.kind||
     r.url!==spot.url||r.source!==spot.source||!r.note.includes(sku))fail();
  if(p.date>asOf&&!r.comparisons.some(c=>c.url===p.url&&c.detail.includes(p.date)&&c.detail.includes(p.value+' '+unit)))fail();
  return check(row,'동일 규격 세션 대조 · 게시 시점 구분');
 }
 if(id==='btc_etf'){
  if(r.date!==etf.checkedOn||r.url!==etf.sourceUrl||!r.conflict||!d.comparison.hold||
     !r.note.includes(etf.nonblankRows+'일 중 '+etf.differentDisplayedTotals+'일 합계 차이'))fail();
  return check({date:etf.checkedOn,source:r.source,url:etf.sourceUrl,kind:'대조 기록',value:etf.differentDisplayedTotals,
   unit:'일 합계 불일치'},'출처 충돌 확인 · 순유입액 제외');
 }
 if(id==='cnn_fear_greed'){
  const {current,points}=modules.cnn;
  const last=points.at(-1),prior=points.at(-2);
  const reported=follow.CNN_CLOSE_CORROBORATION;
  // Match by observation date. The publication date can be a later session.
  const history=follow.CNN_BENZINGA_HISTORY;
  const closes=new Map();
  for(const c of r.comparisons){
   const date=c.detail.match(/^(\d{4}-\d{2}-\d{2}) 마감 /)?.[1];
   if(!date||!c.url.includes('benzinga.com/'))continue;
   if(closes.has(date))fail();
   closes.set(date,c);
  }
  if(closes.size!==history.points.length)fail();
  for(const p of history.points){
   const c=closes.get(p.date);
   if(c?.url!==p.url||!c.detail.startsWith(p.date+' 마감 '+p.value+'점 · ')||
      !c.detail.includes(' · '+p.published+' 보도 · '+history.kind+' · '))fail();
  }
  const secondary=follow.SENTIMENT_PUBLIC[id];
  const quotes=r.comparisons.filter(c=>c.url===secondary.url&&c.date===secondary.date);
  if(quotes.length!==1||quotes[0].source!==secondary.source||
     !quotes[0].detail.startsWith(secondary.date+' '+secondary.value+'점 · '+secondary.kind+' · 1주 전 '+secondary.week+'점'))fail();
  if(!r.conflict||!d.comparison.hold||r.changeLabel||r.source!==current.source||
     r.date!==current.date||r.display!==current.value+' 점'||r.kind!=='보고/트래커 화면 · 종가 미확정'||
     !r.url.endsWith('/src/ui/phase15-tracker-layout.mjs#L302')||last.date!==current.date||last.value!==current.value||
     prior.date!==reported.asOf||prior.value!==current.prior||last.breakBefore||
     !r.note.includes('전일 마감 '+current.prior+'점 · 1주 전 '+current.week+'점 · 1개월 전 '+current.month+'점 · 1년 전 '+current.year+'점'))fail();
  return check({date:current.date,value:current.value,source:current.source,url:r.url,unit:'점',kind:r.kind},
   '트래커 화면 일치 · 공식 종가 미확정');
 }
 const mood=follow.SENTIMENT_PUBLIC[id];
 if(id==='fear_greed'){
  // Reconcile the API and page pairs independently. The cross-check page
  // confirms the later pair, not the publication instant of either series.
  const pairs=[
   [cryptoMood.priorCommittedThrough,cryptoMood.priorProviderReported,cryptoMood.asOf,cryptoMood.value,
    cryptoMood.url,cryptoMood.url,cryptoMood.checkedOn],
   [mood.priorDate,mood.prior,mood.date,mood.value,mood.url,mood.crosscheck,mood.checkedOn]
  ];
  for(const [start,before,end,after,sourceUrl,link,checked] of pairs){
   const entries=r.comparisons.filter(c=>c.url===link);
   if(![start,end,checked].every(validDay)||start>=end||end>checked||entries.length!==1||
      !entries[0].detail.includes(start+' '+before+'점 → '+end+' '+after+'점 보고')||
      entries[0].detail.includes('전망 기준일 이후 확인')!==(checked>asOf)||
      entries[0].detail.includes('전망 기준일 이후 공개'))fail();
   for(const [date,value] of [[start,before],[end,after]]){
    const points=mood.points.filter(p=>p.date===date);
    if(points.length!==1||points[0].sourceUrl!==sourceUrl||points[0].value!==value)fail();
   }
  }
 }
 if(mood)return match({...mood,unit:'점'},mood.value+' 점',mood.kind.replace('마감 미확정','종가 미확정'));
 if(id==='institutional_buying'){
  const q=gap.ICI_DOMESTIC;
  if(q.published!==r.published)fail();
  return match({...q,...q.points.at(-1),unit:'십억 USD',kind:'추정'},q.points.at(-1).value+' 십억 USD');
 }
 if(id==='pension_buying'&&asOf>=follow.PENSION_REVISION_REFERENCE.published){
  const q=follow.PENSION_REVISION_REFERENCE;
  if(q.published!==r.published)fail();
  return match({...q,unit:'십억 USD'},q.value+' 십억 USD');
 }
 const field={algo_buying:'ctaWeek',retail_buying:'retail',pension_buying:'pension'}[id];
 if(field){
  const q=gap.GS_FLOW;
  const model=id==='algo_buying'?follow.CTA_CORROBORATED_REFERENCE:follow.PENSION_MID_REVISION;
  const date=id==='retail_buying'||model.modelDateSource.published>asOf?q.date:model.modelAsOf??model.date;
  if(r.published!==q.date)fail();
  return match({source:q.source,url:q.url,date,value:q[field],unit:'십억 USD',kind:'추정'},q[field]+' 십억 USD');
 }
 const q=dashboard.dashboardReference({id},'1Y');
 if(!q)fail();
 if(id==='nasdaq100_forward_pe'){
  const n=dashboardReports('NDX',asOf,follow).at(-1);
  if(!n)fail();
  if(r.kind!=='보고/선행 추정'||r.date!==n.date||r.published!==n.published||r.url!==n.url||r.display!==n.value+' 배'||
     r.comparisonUrl!==q.url||!r.note.includes(q.source+' '+xtb.publishedOn+' 보고/추정 '+q.value+'배'))fail();
  return check({...q,date:xtb.publishedOn+' 보도'},'Nasdaq 평가일과 XTB 보도일 별도 대조');
 }
 const inflation=/^(cpi|ppi|pce)_/.test(id);
 const monthly=inflation||id==='m2';
 const date=monthly?q.asOf.slice(0,7):q.asOf??q.note.match(/^\d{4}-\d{2}-\d{2} (발표|보도)/)?.[0];
 const value=q.display??(inflation?q.value.toFixed(1):q.value);
 return match({...q,date,value,unit:q.display?'':q.unit},q.display??value+' '+q.unit,
  id==='sp500_forward_pe'?'보고/선행 추정':q.kind);
}

// Clearing prices are a separate series, never substitute them for market
// spreads, traded prices or model inputs. Compare only identical contracts.
export function settlementReview({id,reference},asOf,gap){
 if(id!=='cdx_ig'&&id!=='cdx_hy')return Array(9).fill('');
 const ig=id==='cdx_ig';
 const a=gap.CDX_LCH_REFERENCE,b=ig?gap.CDX_LCH_IG_FOLLOWUP:gap.CDX_LCH_HY_FOLLOWUP;
 const before=ig?a.ig:a.hy;
 const contract='S'+a.series+' V'+a.version+' '+a.tenor+' · '+a.maturity+' 만기';
 if(!['series','version','tenor','maturity'].every(k=>a[k]!=null&&a[k]===b[k])||
    ![before,b.value].every(v=>Number.isFinite(v)&&v>0)||a.date>=b.date||
    a.published<a.date||b.published<b.date||a.published>b.published||
    ![a.date,b.date,a.published,b.published,asOf].every(validDay))
  throw Error(id+' 청산가격 규격·날짜 확인 필요');
 for(const [p,value] of [[a,before],[b,b.value]]){
  const prefix=p.date+' 평가 · '+p.published+(p.publishedAt?' '+p.publishedAt:'')+
   ' 공개 · '+contract+' · 정산가격 '+value+' · '+p.kind+' · ';
  if(!reference.comparisons.some(c=>c.source===p.source&&c.url===p.url&&c.detail.startsWith(prefix)))
   throw Error(id+' 청산가격 출처·수치 확인 필요');
 }
 return [contract,a.date+' 평가 · '+a.published+' 공개',before,b.date+' 평가 · '+b.published+' '+b.publishedAt+' 공개',
  b.value,Number((b.value-before).toFixed(6)),a.source+' · '+a.kind+' · '+a.url,b.source+' · '+b.kind+' · '+b.url,
  (b.published>asOf?'전망 기준일 이후 공개 · ':'')+b.note+' · 시장 호가와 별도 · 모델 제외'];
}

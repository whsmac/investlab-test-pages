import {PUBLIC_GAP_REFS} from './phase15-public-gap-followup.mjs';
// Display-only projections of pre-existing public evidence. No reads, writes,
// private archive publication, source substitution or formal acceptance.
import {FINRA_REFERENCE as F} from './phase15-finra-reference.mjs';
import {FNG_PUBLIC as G} from './phase15-fng-public-reference.mjs';
import {CDX_PUBLIC_DAILY as C,cdxPublicDaily,CDX_LATEST_PUBLIC as L,cdxLatestPublic} from './phase15-cdx-public-daily.mjs';
import {CLOSE_CROSSCHECK as E} from './phase15-close-crosscheck.mjs';
import {H41_BASIS_REFERENCE as H} from './phase15-h41-basis-reference.mjs';
import {NASDAQ_DEC17_PE_REPORTS} from './phase15-nasdaq-dec17-pe-report.mjs';
import {NDX_XTB_REPORT} from './phase15-ndx-valuation-report.mjs';
import {WTS_SOX_REPORT} from './phase15-sox-wts-public-reference.mjs';
import {periodView} from './phase15-model.mjs';

export function dashboardReference(item,period){
 const id=item.id;
 const quote=(value,unit,asOf,source,url,note,kind='보고')=>({value,unit,asOf,source,url,note,kind});
 if(id==='margin_debt'){
  const rows=[...F.rows].reverse().map(([month,value])=>({date:month+'-01',value}));
  const def={...item,kind:'balance',unit:F.unit,cadence:'월간',datePrecision:'month'};
  const periodResult=periodView(def,rows,period);
  const points=periodResult.points.length>=2?periodResult.points:rows.slice(-6);
  return {...quote(F.rows[0][1],F.unit,F.rows[0][0],F.source,F.url,'공식 월말 차변잔고 · 조회 '+F.checkedOn+' · Z.1 분기 대안과 별도'),
   points,periodNote:periodResult.points.length>=2?'선택 기간 월별 관측':'최근 6개월 참고 · 선택 기간 변화 아님',
   change:(F.rows[0][1]/F.rows[1][1]-1)*100,changeBasis:'전월 대비'};
 }
 if((id==='dow'||id==='nasdaq')&&!item.rows?.some(r=>r.date>='2026-12-29')){
  const value=id==='dow'?50455.94:24936.33,prior=id==='dow'?50481.92:25090.63;
  const url='https://apnews.com/article/a258be904578b15928e8122c9aebd531';
  return {...quote(value,'pt','2026-12-29','Associated Press · 마감 보도',url,'공개 마감 보도 · 공식 일별 원표와 별도 · 12/28 원문 https://apnews.com/article/1ddfc7c05f6a6ae4723282764044f2be'),points:[{date:'2026-12-28',value:prior,sourceUrl:'https://apnews.com/article/1ddfc7c05f6a6ae4723282764044f2be'},{date:'2026-12-29',value,sourceUrl:url}],change:(value/prior-1)*100,changeBasis:'직전 거래일 대비',periodNote:'공개 마감 2점 · 선택 기간 수익률 아님'};
 }
 // Never supplant a restored exact value with an older public report.
 if(item.rows?.length)return null;
 if(PUBLIC_GAP_REFS[id])return PUBLIC_GAP_REFS[id];
 if(id==='nasdaq100')return quote(27755.77,'pt','2026-12-29','Nasdaq Global Indexes · 일별 확정 표','https://beta.indexes.nasdaq.com/Index/History/NDX','일별 Index Performance 표의 12/29 종가 · 기존 공개 Overview 표시 27,747.73과 구분 · 12/30 장중값 미사용');
 if(id==='sox'){const old=E.rows.find(r=>r.id==='sox'),value=9634.80;return {...quote(value,'pt','2026-12-29','Nasdaq Global Indexes · 공식 전일 종가','https://indexes.nasdaq.com/index/overview/SOX','12/30 장중 표시의 전일 종가 · Yahoo 12/29 마감값 일치 · 이전 FRED/Nasdaq 종가 대조'),points:[{date:E.date,value:old.fredClose,sourceUrl:old.fredUrl},{date:'2026-12-29',value}],change:(value/old.fredClose-1)*100,changeBasis:'직전 거래일 대비',periodNote:'확인 종가 2점 · 선택 기간 수익률 아님'};}
 if(id==='sp500_growth_margin')return {...quote(16.4,'%','CY2027','FactSet Earnings Insight','https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf?mod=article_inline','2026-12-18 발표 · CY2027 순이익률 전망 · 매출 성장률 전망 9.9% · 실적 아님','추정/전망'),display:'순이익률 16.4%',asOf:null};
 if(id==='nasdaq100_growth_margin')return {...quote(40.5,'%',null,'Longbridge','https://longbridge.com/en/news/308283438','2026-12-04 보도 · CY2027 EPS 성장 컨센서스 · 지수 순이익률 전망은 미확보 · EPS 성장률을 순이익률로 대체하지 않음','추정/전망'),display:'EPS 성장률 40.5%'};
 if(id==='fear_greed')return {...quote(G.value,'점',G.asOf,G.source,G.url,G.classification+' · 공개 보관판 · 조회 '+G.checkedOn),change:G.value-G.priorProviderReported,changeUnit:'점',changeBasis:'직전 보관일 대비',points:[{date:G.priorCommittedThrough,value:G.priorProviderReported},{date:G.asOf,value:G.value}],periodNote:'확인된 두 날짜 참고 · 선택 기간 수익률 아님'};
 const c=cdxLatestPublic(id),previous=cdxPublicDaily(id);
 if(c){
  // Reuse the existing 12/24 rounded published level, not the private archive.
  // HY price points must never be connected to the equivalent spread.
  const prior=id==='cdx_ig'?56.1:105.98;
  return {...quote(c.value,c.unit,L.asOf,L.source,L.url,c.definition+(c.equivalentSpread!=null?' · 환산 추정 '+c.equivalentSpread+'bp (정수 표시)':'')+' · '+L.note+' · 동일 트래커 시리즈 미대조',c.kind),
   points:[{date:'2026-12-24',value:prior},{date:C.asOf,value:previous.value},{date:L.asOf,value:c.value}],periodNote:'공개 완료 세션 세 점 · 공식 지수 호가 아님',change:c.value-previous.value,changeBasis:'직전 보고 관측 대비',changeUnit:c.unit};
 }
 const close=E.rows.find(r=>r.id===id);
 if(close)return quote(close.fredClose,'pt',E.date,'FRED / Nasdaq',close.fredUrl,'일별 종가 대조 · 보관판 · 조회 '+E.checkedOn);
 if(H.rows[id])return quote(H.rows[id].wednesday,'USD 백만',H.observation,'Federal Reserve H.4.1',H.sourceUrl,'수요일 시점 잔액 · 발표 '+H.publication+' · 주간 평균과 별도');
 if(id==='nasdaq100_forward_pe'){
  const r=NDX_XTB_REPORT;
  return {...quote(r.points.at(-1).value,'배',null,r.publisher,r.source,r.definition+' · 보도 '+r.publishedOn+' · 관측 시각 미확인',r.kind),points:r.points.filter(x=>x.asOf).map(x=>({date:x.asOf,value:x.value})),periodNote:'날짜가 확인된 보도 비교점만 표시 · 연속 이력 아님',discrete:true};
 }
 const pe=NASDAQ_DEC17_PE_REPORTS.find(r=>r.id===id);
 if(pe)return quote(pe.value,pe.unit,pe.asOf,pe.source,pe.url,'보도 '+pe.publishedOn+' · 전망 기간/산식 및 정확한 평가일 미확인',pe.kind);
 if(id==='sox_forward_pe'){
  const r=WTS_SOX_REPORT,x=r.rows.at(-1);
  return {...quote(null,r.unit,x.asOf,r.source,r.url,'보도 '+r.publishedOn+' · 정확한 단일 배수 및 산정 기준 미확인',r.kind),display:x.display};
 }
 return null;
}

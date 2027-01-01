// A retrospective comparison of reported rates. Match the SOFR effective
// day, never its publication day or the latest Treasury quote by position.
import {DGS2_ROWS,PUBLIC_RATE_ROWS} from '../market/phase15-index-public-history.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {historyReviewDay,policyMove} from './public-history-reference.mjs';
import {nyFedReceipt,scalarSources} from './scalar-reference.mjs';

function single(rows,date){
 const hits=rows?.filter(r=>r.date===date);
 return hits?.length===1?hits[0]:undefined;
}
const isBp=n=>Number.isFinite(n)&&Math.abs(n*100-Math.round(n*100))<1e-8;
const bp=n=>Math.round(n*100);
const signed=n=>(n>0?'+':'')+n+'bp';

export function rateContext(asOf,sofr,treasury,policy,bands=PUBLIC_RATE_ROWS,short=DGS2_ROWS){
 const day=sofr?.asOf;
 if(!validDay(asOf)||!validDay(day)||day>=asOf||!validDay(treasury?.asOf)||
    treasury.asOf>asOf||treasury.asOf<day||!validDay(policy?.asOf)||policy.asOf>day||
    ![sofr,treasury,policy].every(r=>r.kind==='보고'&&!r.conflict)||
    sofr.unit!=='%'||treasury.unit!=='%')return;
 const receipt=nyFedReceipt('sofr',day,asOf);
 const observed=single(scalarSources.get('sofr').rows,day);
 const two=single(short,day)?.value;
 const band=single(bands,day);
 const move=policyMove(policy,asOf,bands);
 if(!receipt||!move||!band||band.estimated!==false||observed?.estimated!==false||
    band.sourceUrl!==move.b.sourceUrl||band.upperUrl!==move.b.upperUrl||
    ![sofr.value,two,band.value?.lower,band.value?.upper].every(isBp)||
    observed.sourceUrl!==scalarSources.get('sofr').url||observed.value!==sofr.value||single(sofr.points,day)?.value!==sofr.value||
    single(treasury.points,day)?.value!==two||band.value.lower!==move.b.value.lower||
    band.value.upper!==move.b.value.upper)return;
 const upper=bp(band.value.upper);
 const detail=day+' 공통 관측일 · 연방기금금리 목표 범위 '+policy.display+
  ' · 상한 대비 SOFR '+sofr.value.toFixed(2)+'% ('+signed(bp(sofr.value)-upper)+
  ') / 미국 2년물 '+two.toFixed(2)+'% ('+signed(bp(two)-upper)+
  ') · 2년물 − SOFR '+signed(bp(two)-bp(sofr.value))+
  ' (보고값으로 계산) · 관측 시각과 만기 다름 · SOFR은 다음 영업일 공표 · '+receipt.note+
  ' · '+historyReviewDay+' 보관본 대조'+(historyReviewDay>asOf?' (전망 기준일 이후 확인)':'')+' · 모델 입력 제외';
 return [
  {source:'뉴욕연준 SOFR · FRED',url:observed.sourceUrl,comparisonSource:'연준 H.15 · 미국 2년물',
   comparisonUrl:'https://fred.stlouisfed.org/data/DGS2',detail},
  {source:'FRED · 목표 하한',url:band.sourceUrl,comparisonSource:'목표 상한',comparisonUrl:band.upperUrl,
   detail:day+' 일별 효력 범위 보고 · '+policy.asOf+' 효력 발생 시점과 상·하한 일치 · 별도 관측으로 합산하지 않음'}
 ];
}

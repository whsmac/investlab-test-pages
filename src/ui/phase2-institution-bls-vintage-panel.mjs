import {reviewBlsUnemploymentVintage,compareBlsForecastVintage} from '../analysis/phase2-bls-unemployment-vintage.mjs';
import {historicalSepUnemployment,SEP_UNEMPLOYMENT_OUTCOME_ROWS} from '../analysis/phase2-sep-unemployment-history.mjs';
import {historicalWeoUnemployment,WEO_BLS_2024_ROWS} from '../analysis/phase2-weo-unemployment-history.mjs';
const add=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n;};
const link=(p,label,url)=>{if(!url)return;const a=add(p,'a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';};
const fmt=n=>n===null?'미확보':(n/10).toFixed(1)+'%';
const error=n=>n===null?'평가 보류':(n>0?'+':'')+(n/10).toFixed(1)+'%p';
export function renderInstitutionBlsVintages(parent,asOf){
 const box=add(parent,'section');box.id='institutionBlsVintageCrosscheck';
 add(box,'h3','기관 전망과 실제 BLS 실업률 판본 교차검증');
 add(box,'p','월별 보관 발표 헤드라인과 다음 1월 동일 공식 발표판(수정표 및 당월 헤드라인)을 비교합니다. 월별 단순 평균을 전망 정밀도 0.1% 단위로 비교하며 공식 별도 연간/분기 통계값이 아닙니다. SEP Q4와 IMF WEO 연간 기준은 별도이며 합산하지 않습니다.');
 add(box,'p','보수적 발표일 다음 UTC일 06:00 기준으로 표시. 실제 최초 공개 시각과 원문 바이트·독립 성과 미검증. 고정 발행 전망/시장 기여도/모델 입력으로 사용하지 않습니다.');
 const sep=historicalSepUnemployment(asOf),weo=historicalWeoUnemployment(asOf);
 const items=[
  {year:2024,period:'Q4',institution:'연준 SEP',forecasts:sep.targets[0].forecasts,headlines:SEP_UNEMPLOYMENT_OUTCOME_ROWS},
  {year:2025,period:'Q4',institution:'연준 SEP',forecasts:sep.targets[1].forecasts,headlines:SEP_UNEMPLOYMENT_OUTCOME_ROWS},
  {year:2024,period:'calendar-year',institution:'IMF WEO',forecasts:weo.targets[0].forecasts,headlines:WEO_BLS_2024_ROWS}
 ];
 for(const item of items){
  const v=reviewBlsUnemploymentVintage(item.year,item.period,item.headlines,{asOf});
  const panel=add(box,'details');panel.dataset.blsCrosscheck=item.institution==='연준 SEP'?'SEP-'+item.year:'WEO-'+item.year;
  add(panel,'summary',item.institution+' '+item.year+'년 '+(item.period==='Q4'?'Q4':'연간')+' · '+(v.status==='complete-retrospective'?'동일 관측기간 실제 대조':v.status==='incomplete-period'?'관측 공백 · 집계 보류':'후속 발표판 대기'));
  if(!v.editionDate)continue;
  const edition=add(panel,'p','동일 보관 발표판: ');link(edition,v.editionDate+' BLS 원문',v.editionUrl);
  if(v.editionMean&&v.headlineMean){
   add(panel,'p','월별 헤드라인 평균 '+v.headlineMean.percent.toFixed(3)+'% → 해당 발표판 월별 평균 '+v.editionMean.percent.toFixed(3)+'% · 각 '+fmt(v.headlineMean.tenths)+' / '+fmt(v.editionMean.tenths)+' (전망 정밀도) · 값 변경 월 '+v.changedMonths+'개');
  }else add(panel,'p','공식 미발표 또는 관측 미확보 포함 · 기간 평균 및 전망 오차 평가 보류 (일부 월 대체 금지)');
  for(const r of v.rows){
   const p=add(panel,'p',r.month+' · ');
   p.dataset.blsVintageMonth=r.month;
   if(r.headlineUrl)link(p,'헤드라인 '+fmt(r.headlineValue)+' ('+r.headlineDate+')',r.headlineUrl);
   else add(p,'span','헤드라인 미발표/미확보');
   add(p,'span',' → ');
   link(p,fmt(r.value)+' ('+v.editionDate+' '+(r.basis==='same-edition-headline'?'같은 발표의 당월 헤드라인':r.basis==='revised-table'?'수정표':'관측 없음')+')',v.editionUrl);
   add(p,'span',' · 차이 '+(r.changeTenths===null?'비교 불가':error(r.changeTenths)));
  }
  for(const f of item.forecasts){
   const value=item.institution==='연준 SEP'?f.median:f.value,c=compareBlsForecastVintage(v,value);
   const p=add(panel,'p',f.date+' · '+fmt(value)+' · 월별 헤드라인 대비 '+error(c.headlineErrorTenths)+' · 동일 발표판 대비 '+error(c.editionErrorTenths));
   p.dataset.blsVintageForecast=f.date;link(p,' · 기관 원문',f.url);
  }
  if(item.institution==='IMF WEO'){
   const actual=weo.targets[0].historical;
   if(actual){const p=add(panel,'p','IMF 후속 과거값 '+fmt(actual.value)+' · BLS 동일 발표판 단순 평균 정밀도 '+(v.editionMean?(v.editionMean.tenths===actual.value?'일치':'불일치'):'비교 보류'));link(p,' · '+actual.date+' IMF 원문',actual.url);}
  }
 }
}

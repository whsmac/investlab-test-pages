// Display changes only between observations of the same public series.
// A gap stays disconnected on the chart, even if both endpoints are known.
import {CDX_PUBLIC_DAILY,CDX_LATEST_PUBLIC} from '../market/phase15-cdx-public-daily.mjs';
import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {operationBasis} from './rate-editions.mjs';
import {pairedReports} from './paired-reports.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Each AP or Daily Silicon edition has its own article URL.
const apArticle=/^https:\/\/apnews\.com\/article\/[a-f0-9]{32}$/;
const articleSeries=new Map([
 ['dow',apArticle],['nasdaq',apArticle],
 ['sox',/^https:\/\/www\.vlsi\.kr\/en\/daily-silicon-20\d\d-\d\d-\d\d-en\/$/]
]);
const specs=new Map([
 ...Array.from(articleSeries.keys(),id=>[id,['pt','pt',1]]),
 ['sofr',['%','bp',100]],['us2y',['%','bp',100]],
 ['on_rrp',['USD 백만','USD 백만',1]],['srf',['USD 백만','USD 백만',1]],
 ['cdx_ig',['bp','bp',1]],['cdx_hy',['가격 포인트','가격 포인트',1]]
]);

function creditReport(id,p,unit,asOf){
 const report=[CDX_PUBLIC_DAILY,CDX_LATEST_PUBLIC].find(r=>r.asOf===p.date);
 const row=report?.rows.find(r=>r.id===id);
 if(!row||row.value!==p.value||row.unit!==unit||p.source!==report.source||p.url!==report.url)return;
 const checked=report.checkedOn;
 const spread=id==='cdx_hy'&&row.spreadUnit==='bp'&&Number.isFinite(row.equivalentSpread)?
  row.equivalentSpread:undefined;
 const detail=[p.date+' '+row.definition+' 보고',checked+' 확인',checked>asOf&&'전망 기준일 이후 확인',
  spread!=null&&'등가 스프레드 '+spread+' bp ('+row.spreadKind+') · 가격 증감과 별도',
  '공식 종가 미확인 · 모델 제외'].filter(Boolean).join(' · ');
 return {checked,spread,detail,url:report.url,source:report.source};
}

export function dailyComparisons(id,plot,asOf){
 const spec=specs.get(id);
 if(!spec||!plot?.samples||!validDay(asOf))return plot;
 const [unit,changeUnit,multiplier]=spec;
 if(!plot.lines[unit])return plot;
 // Same-day reconciliation within 1.5 is not independent corroboration.
 const ref=PUBLIC_GAP_REFS[id];
 if(!articleSeries.has(id)&&ref?.unit===unit&&ref.kind==='보고'){
  const scope=operationBasis[id];
  for(const {first,second,difference} of pairedReports(plot.samples,ref.points,asOf)){
   const result=scope?scope+' · 동일 기준 비교 제외':difference?'보고값 불일치':'보고값 일치';
   first.crossCheck={source:ref.source,url:ref.url,value:second.value,difference:scope?undefined:difference,
    detail:first.date+' 1.5 요약표 보고 '+second.value+' '+unit+' · '+result+' · 추가 입력 제외'};
  }
 }
 const dates=new Set(),duplicates=new Set();
 for(const p of plot.samples){
  if(dates.has(p.date))duplicates.add(p.date);
  dates.add(p.date);
 }
 const valid=p=>validDay(p.date)&&p.date<=asOf&&!duplicates.has(p.date)&&Number.isFinite(p.value);
 for(const [i,p] of plot.samples.entries()){
  if(!valid(p))continue;
  if(id.startsWith('cdx_'))p.credit=creditReport(id,p,unit,asOf);
  const prior=plot.samples[i-1];
  if(!prior||!valid(prior)||prior.date>=p.date)continue;
  const articles=articleSeries.get(id);
  const sameSeries=articles?articles.test(prior.url)&&articles.test(p.url):prior.url===p.url;
  if(prior.source!==p.source||!sameSeries){
   if(articles)p.comparisonHold='직전 관측과 동일 보도 계열 미확인 · 증감 비교 보류';
   continue;
  }
  const delta=Number(((p.value-prior.value)*multiplier).toFixed(3));
  const gap=!!plot.breaks[i];
  const detail=prior.date+' 관측값 '+prior.value.toLocaleString('ko-KR')+' '+unit+' 대비 '+
   (delta>0?'+':'')+delta.toLocaleString('ko-KR')+' '+changeUnit+' (계산)'+
   (gap?' · 관측 간격 있음 · 전일 대비 아님':'');
  p.daily={prior:prior.date,value:prior.value,delta,unit:changeUnit,gap,detail};
 }
 return plot;
}

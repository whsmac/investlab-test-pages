// Display changes only between observations of the same public series.
// A gap stays disconnected on the chart, even if both endpoints are known.
import {CDX_PUBLIC_DAILY,CDX_LATEST_PUBLIC} from '../market/phase15-cdx-public-daily.mjs';
import {PUBLIC_GAP_REFS} from '../market/phase15-public-gap-followup.mjs';
import {operationBasis} from './rate-editions.mjs';
import {pairedReports} from './paired-reports.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Match article families, since each issue has a different URL.
const apArticle=/^https:\/\/apnews\.com\/article\/[a-f0-9]{32}$/;
const articleSeries=new Map([
 ['cnn_fear_greed',/^https:\/\/www\.benzinga\.com\/(markets|trading-ideas)\//],
 ['nand_price',/^https:\/\/www\.trendforce\.com\/news\//],
 ['dow',apArticle],['nasdaq',apArticle],
 ['sox',/^https:\/\/www\.vlsi\.kr\/en\/daily-silicon-20\d\d-\d\d-\d\d-en\/$/]
]);
const weekly=new Set(['institutional_buying','nand_price']);
const waferSources=new Set(['TrendForce','TrendForce / DRAMeXchange']);
const specs=new Map([
 ...['dow','nasdaq','sox'].map(id=>[id,['pt','pt',1]]),
 ['btc',['USD/BTC','USD/BTC',1]],['fear_greed',['포인트','포인트',1]],
 ['cnn_fear_greed',['점','점',1]],['institutional_buying',['십억 USD','십억 USD',1]],
 ['dram_price',['USD/칩','USD/칩',1]],
 ['nand_price',['USD/wafer','USD/wafer',1]],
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
 return {checked,spread,spreadKind:spread!=null?row.spreadKind:undefined,detail,url:report.url,source:report.source};
}

// A return to the same provider can support a separate interval, never
// an adjacent change or a connecting line across the intervening provider.
function sameSourceInterval(id,rows,i,valid,unit){
 const p=rows[i];
 if(id==='sox'){
  if(p.url!=='https://indexes.nasdaq.com/Index/History/SOX')return;
 }else if(id!=='dram_price')return;
 const a=rows.slice(0,i-1).findLast(q=>q.url===p.url&&q.source===p.source&&q.session===p.session);
 if(!a||!valid(a)||a.date>=rows[i-1].date)return;
 const delta=Number((p.value-a.value).toFixed(3));
 const amount=(delta>0?'+':'')+delta.toLocaleString('ko-KR')+' '+unit;
 const basis=id==='sox'?'Nasdaq SOX 보고 종가':'DDR5 보고 호가 · 체결가 아님'+(!p.session?' · 세션 미확인':'');
 const detail=basis+' · '+a.date+' '+a.value.toLocaleString('ko-KR')+' '+unit+' 대비 '+amount+' (계산) · 직전 관측 대비 아님';
 p.sameSource={prior:a.date,value:a.value,delta,unit,amount,detail,url:a.url};
}

export function dailyComparisons(id,plot,asOf){
 const spec=specs.get(id);
 if(!spec||!plot?.samples||!validDay(asOf))return plot;
 const [unit,changeUnit,multiplier]=spec;
 if(!plot.lines[unit])return plot;
 // Same-day reconciliation within 1.5 is not independent corroboration.
 const ref=PUBLIC_GAP_REFS[id];
 if(['sofr','us2y','srf','on_rrp','cdx_ig','cdx_hy'].includes(id)&&ref?.unit===unit&&ref.kind==='보고'){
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
  if(id==='cnn_fear_greed'&&(p.crossCheck?.difference||prior?.crossCheck?.difference)){
   const conflict=p.crossCheck?.difference?p:prior;
   p.closeConflict={previous:conflict===prior,checked:conflict.crossCheck.checked};
  }
  if(!prior||!valid(prior)||prior.date>=p.date)continue;
  if(p.closeConflict){
   p.comparisonHold='출처별 마감값 불일치 · 증감 비교 보류';
   continue;
  }
  const articles=articleSeries.get(id);
  const sameSeries=articles?articles.test(prior.url)&&articles.test(p.url):prior.url===p.url;
  const sameSource=id==='nand_price'?waferSources.has(prior.source)&&waferSources.has(p.source):
   prior.source===p.source;
  if(id==='dram_price'&&(!sameSource||!sameSeries||p.session!==prior.session)){
   sameSourceInterval(id,plot.samples,i,valid,unit);
   p.quoteHold=!sameSource||!sameSeries?'호가 출처 다름':'호가 시각 다름';
   p.comparisonHold='출처 또는 호가 시각이 달라 증감 비교 보류';
   continue;
  }
  if(!sameSource||!sameSeries){
   if(id==='sox')sameSourceInterval(id,plot.samples,i,valid,unit);
   if(articles)p.comparisonHold='직전 관측과 동일 보도 계열 미확인 · 증감 비교 보류';
   continue;
  }
  const delta=Number(((p.value-prior.value)*multiplier).toFixed(3));
  const gap=!!plot.breaks[i];
  const gapNote=gap?(weekly.has(id)?'전주 대비 아님':'전일 대비 아님'):'';
  const detail=prior.date+(id==='institutional_buying'?' 추정값 ':' 관측값 ')+prior.value.toLocaleString('ko-KR')+' '+unit+' 대비 '+
   (delta>0?'+':'')+delta.toLocaleString('ko-KR')+' '+changeUnit+' (계산)'+
   (gap?' · 관측 간격 있음 · '+gapNote:'')+
   (id==='dram_price'?' · 호가 표본 차이'+(!p.session?' · 세션 미확인':'')+' · 체결가 아님':'');
  p.daily={prior:prior.date,url:prior.url,value:prior.value,delta,unit:changeUnit,gap,gapNote,detail};
 }
 return plot;
}

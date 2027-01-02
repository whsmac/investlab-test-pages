import {inputSummary} from './public-inputs.mjs';
import {stabilityText} from './year-stability.mjs';
import {pairedStress,pairedText} from './paired-stress.mjs';
import {watchModel} from './model-window.mjs';
import {caseReview,caseShares} from './case-review.mjs';
import {crossPanel} from './cross-panel.mjs';
import {analyzeHistoricalPatterns} from '../analysis/historical-patterns.mjs';
import {proposal,forecast} from '../analysis/phase25-market-forecast.mjs';
import {linkIndex,el,fold,select,indices,plot,fmt} from './ui.mjs';

function monthBoundary(day,months){
 const end=new Date(day),month=end.getUTCMonth()-months,year=end.getUTCFullYear();
 const last=new Date(Date.UTC(year,month+1,0)).getUTCDate();
 return new Date(Date.UTC(year,month,Math.min(last,end.getUTCDate()))).toISOString().slice(0,10);
}
export function research(rows,months,horizon=proposal.horizon){
 if(![1,2,3].includes(months))throw Error('최대 3개월');
 const asOf=rows.at(-1).date;
 const start=monthBoundary(asOf,months);
 const window=rows.filter(r=>r.date>start).length;
 if(window<5)return [];
 return analyzeHistoricalPatterns(rows,{asOf,window,horizon,priceBasis:'index_close'})
  .matches.filter(m=>m.start>monthBoundary(m.end,months));
}
export function movingAverage(rows,end,count){
 if(end+1<count)return null;
 let total=0;
 for(let i=end;i>end-count;i--){
  const r=rows[i];
  if(i>end-count+1&&(r.breakBefore||Date.parse(r.date)-Date.parse(rows[i-1].date)>7*86400000))return null;
  total+=r.close;
 }
 return total/count;
}
export function render(root,market){
 if(!market)return;
 const ticker=select(root,'지수',indices);
 linkIndex(ticker);
 const period=select(root,'패턴 비교기간',{1:'1개월',2:'2개월',3:'3개월',model:'모델 기준 · 20거래일'});
 const area=el(root,'section');area.className='pattern-grid';
 function refresh(){
  area.replaceChildren();
  const rows=market.indices.get(ticker.value),last=rows.at(-1);
  const exact=period.value==='model';
  const result=forecast(rows,market.model,market.items,exact,market.horizon);
  const {estimates:future,coverage,cases}=result;
  const summary=inputSummary(market,result);
  const matches=exact?cases:research(rows,+period.value,market.horizon);
  if(!matches.length)return el(area,'p','해당 기간의 유사 구간이 없습니다.');
  const graph=el(area,'div');graph.className='pattern-chart';
  const choice=select(area,'사례 기준일',Object.fromEntries(matches.map(m=>[m.end,m.end])));
  const shares=exact&&future.length?caseShares(matches,coverage?.weights??(result.model==='median'?matches.map(()=>1):null)):null;
  const caseKey=['phase25.case',ticker.value,period.value,market.model,market.horizon].join('.');
  const savedCase=sessionStorage.getItem(caseKey);
  if(matches.some(m=>m.end===savedCase))choice.value=savedCase;
  const detail=el(area,'div');detail.className='pattern-case';

  function draw(){
   graph.replaceChildren();detail.replaceChildren();
   const m=matches.find(v=>v.end===choice.value),n=m.historyPathPct.length;
   const current=rows.slice(-n).map(r=>100*r.close/last.close);
   const past=[...m.historyPathPct,...m.futurePathPct].map(v=>100+v);
   const paths={'현재':current,'과거 사례와 이후 실제':past};
   if(coverage?.hold)el(detail,'p',coverage.hold);
   if(future.length)paths['모델 추정']=[...Array(n-1),100,...future.map(v=>100*v.close/last.close)];
   // Link by trading-session offset only when the historical anchor aligns.
   let selectCase;
   const selectPattern=plot(graph,paths,past.map((_,i)=>(i-n+1)+'거래일'),[[n-1,'기준 100']],{reference:n-1,onRead:i=>selectCase?.(i),
    readingNote:i=>i===n-1?last.date+' / '+m.end:undefined});
   el(graph,'p','패턴 '+n+'거래일 · 이후 '+market.horizon+'거래일  |  사례 '+matches.length+'건 · 선택 사례 '+fmt(m.forwardReturnPct)+'%');
   const basis=fold(graph,last.date+' · 사례 출처와 모델 기준');
   el(basis,'small','Yahoo Finance · '+last.date+' 종가 기준 · 사례는 보고값');
   if(summary)el(basis,'small','모델 전망 · '+proposal.window+'거래일 기준 · '+summary);
   if(exact&&future.length){
    if(shares?.has(m.end))
     el(detail,'small','모델 사례 '+matches.length+'개 중 이 구간의 비교 가중치 '+fmt(shares.get(m.end).percent)+'% · 적중 확률이 아닙니다.');
   }
   const end=rows.findIndex(r=>r.date===m.outcomeEnd);
   const first=rows.findIndex(r=>r.date===m.start),sample=rows.slice(first,end+1);
   el(detail,'h2',m.start+' ~ '+m.outcomeEnd);
   const avg=k=>sample.map((_,i)=>movingAverage(rows,first+i,k));
   const aligned=sample.length===past.length&&sample[n-1]?.date===m.end;
   const selectSample=plot(detail,{'실제 종가':sample.map(r=>r.close),'5일 이동평균':avg(5),'20일 이동평균':avg(20)},sample.map(r=>r.date),[[n-1,'사례 기준']],
    aligned?{reference:n-1,onRead:selectPattern}:{});
   if(aligned)selectCase=selectSample;
   el(fold(detail,'사례 상세'),'p','이후 '+market.horizon+'거래일 최대 하락폭 '+fmt(m.maxDrawdownPct)+'% · 수익률 '+fmt(m.forwardReturnPct)+'%');
  }
  choice.onchange=()=>{sessionStorage.setItem(caseKey,choice.value);draw();};
  draw();
  if(exact&&future.length&&coverage?.agreement){
   const review=caseReview(cases,coverage.weights);
   if(review){
    const box=fold(area,'제안 v89 · 유사 사례 하나씩 제외한 결과');
    el(box,'small',last.date+' 기준 · Yahoo Finance 보고 종가 · 가중치 상위 세 사례 비중 '+fmt(100*review.topThree)+'%');
    el(box,'p',review.count+'개 중 하나씩 빼고 나머지 가중치를 유지해 방향 합의를 반영한 중앙 수익률을 비교합니다. 시장·발표일 조정 전 계산이며 실제 전망 범위가 아닙니다.');
    for(const h of review.horizons)el(box,'p','+'+h.session+'거래일 · 전체 '+fmt(h.original)+'% · 하나 제외 '+fmt(h.low)+'% ~ '+fmt(h.high)+'% · 방향 반전 '+h.reversals+'회');
   }
  }
  const paired=exact&&future.length&&pairedStress(market.indices,ticker.value,cases,coverage);
  if(paired){
   const box=fold(area,'제안 v106 · 두 지수 동반 하락 사례');
   for(const line of pairedText(paired))el(box,'p',line);
  }
  if(coverage?.cross)crossPanel(area,coverage.cross);
  if(coverage?.stability){
   const detail=fold(area,'제안 · 연도별 방향 안정성');
   for(const line of stabilityText(coverage.stability))el(detail,'p',line);
  }
  if(coverage?.distribution){
   const detail=fold(area,'제안 · 모델의 20거래일 유사 구간 가중 수익률 분포');
   el(detail,'small',rows.at(-1).date+' 기준 · Yahoo Finance 보고 종가로 계산한 과거 사례입니다. 전망 조정 전 수익률이며 예측 신뢰구간이 아닙니다.');
   for(const d of coverage.distribution)el(detail,'p',d.session+'거래일 후 · 하위 25% 경계 '+fmt(d.low)+'% · 중앙값 '+fmt(d.middle)+'% · 상위 25% 경계 '+fmt(d.high)+'%');
  }
 }
 const periodKey='phase25.patternPeriod';
 const saved=sessionStorage.getItem(periodKey);
 period.value='model';
 if([...period.options].some(option=>option.value===saved))period.value=saved;
 market.onSelection=ticker.onchange=refresh;
 period.onchange=()=>{sessionStorage.setItem(periodKey,period.value);refresh();};
 refresh();
 watchModel(market.model,refresh);
}

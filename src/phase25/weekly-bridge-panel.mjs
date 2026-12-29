import {el,fold,fmt} from './ui.mjs';
import {models} from '../analysis/phase25-market-forecast.mjs';
import {BTC_NOTICE,BTC_RIGHTS} from '../market/phase15-coinmetrics-policy.mjs';

export function bridgePanel(parent,study,weekly,extensions=[]){
 const box=fold(parent,'제안 v151 · 47개 지표의 주간 조건 비교');
 el(box,'p',models[study.model]+' · Yahoo Finance 보고 종가 '+study.date+' 기준');
 el(box,'p','공개 입력 '+study.used+'개 · 주간 방향 '+study.observed+'개 · 양방향 가정 '+study.residual.length+'개');
 el(box,'small','공개 추정 경로에서 출발해 각 축의 반대 방향 비율로 변동폭을 최대 25% 줄입니다. 별도 개인 신호와 이전 판본의 가정을 가져오지 않습니다. 본인 조회에만 사용하며 저장·발행하지 않습니다.');
 const sources=fold(box,'1.5 출처와 가정');
 el(sources,'p',weekly.first+' ~ '+weekly.through+' · 보관 보고 자료 중 공통 '+study.n+'주 · 추가 누락 '+study.excluded+'주 제외');
 el(sources,'small','뉴욕연준 역레포·레포 낙찰액과 SOFR 하락, 연준 H.4.1 총자산·국채 보유 증가, 미 재무부 2년물 금리 하락, Coin Metrics BTC 상승을 상승 요인으로 가정합니다. 반대는 하락 요인, 보합은 중립입니다.');
 el(sources,'small','수요일 관측일 기준입니다. 낙찰액은 시험 포함 대안 자료이며 잔액·정례 사용액과 구분합니다. BTC는 UTC 기준입니다. '+BTC_NOTICE);
 el(sources,'a','BTC 자료 이용 조건').href=BTC_RIGHTS;
 el(sources,'p','상승·하락을 각각 가정하는 지표');
 el(sources,'small',study.residual.map(d=>d.label).join(' · '));
 el(box,'small','주마다 '+study.variants.toLocaleString('ko-KR')+'가지 가정을 두 지수에 동일하게 적용합니다. 중앙값은 추정치를 작은 값부터 정렬해 누적 빈도가 50%에 도달하는 값입니다. 조합 수는 확률이 아닙니다.');
 for(const sample of extensions)extensionPanel(box,sample);
 for(const row of study.sets){
  const view=fold(box,row.policy===null?'제안 v152 · 전체 '+row.weeks+'주': '제안 v153 · 목표금리 효력일 기록 '+(row.policy?'있음':'없음')+' · '+row.weeks+'주');
  if(row.policy!==null)el(view,'small','해당 주까지 28일간 부분 복원된 효력일 기록으로 구분합니다. 기록이 없어도 동결로 간주하지 않습니다.');
  el(view,'p','총 '+row.total.toLocaleString('ko-KR')+'개 조합 · 최저 / 중앙 / 최고');
  const widths=fold(view,'제안 v155 · 추정 범위의 폭을 넓히는 요인');
  el(widths,'small','같은 주간 조합에서 가정을 바꿀 때의 폭과 가정을 고정하고 주간 조합을 바꿀 때의 폭을 각각 계산합니다. 두 폭을 더하면 전체 최저·최고 차이가 됩니다.');
  for(const h of row.horizons){
   el(widths,'p','+'+h.session+'거래일 · 양방향 가정 / 주간 조합');
   for(const [key,label,unit] of [['ndx','나스닥100','pt'],['spx','S&P 500','pt'],['gap','수익률 차이','%p']]){
    const w=h.widths[key];
    el(widths,'small',label+' · '+w.assumptions.toFixed(4)+' / '+w.weekly.toFixed(4)+unit);
   }
   if(row.policy===null){
    const impact=fold(widths,'+'+h.session+'거래일 · 지표 하나의 가정을 바꿀 때');
    el(impact,'small','다른 조건을 고정하고 하락 요인을 상승 요인으로 바꾼 차이입니다. 영향이 같은 지표는 한 줄에 모았습니다.');
    for(const r of h.impact){
     el(impact,'p',r.labels.join(' · '));
     el(impact,'small','나스닥100 +'+r.ndx.toFixed(3)+'pt · S&P 500 +'+r.spx.toFixed(3)+'pt · 수익률 차이 '+r.gap.toFixed(4)+'%p');
    }
   }
   el(view,'p','+'+h.session+'거래일 추정');
   for(const [label,r] of [['나스닥100',h.ndx],['S&P 500',h.spx]])
    el(view,'small',label+' · '+[r.low,r.median,r.high].map(fmt).join(' / '));
   el(view,'small','두 지수 수익률 차이(NDX − SPX) · '+[h.gap.low,h.gap.median,h.gap.high].map(n=>n.toFixed(4)).join(' / ')+'%p');
   el(view,'small','우위 조합 · 나스닥100 '+fmt(h.ndxWins)+' · S&P 500 '+fmt(h.spxWins)+' · 동률 '+fmt(h.ties));
  }
 }
}

function extensionPanel(box,{study,baseline,first,through,omitted,sources,months,priceSources,money,policySource,peUrl}){
 const version=peUrl?162:policySource?161:money?159:priceSources.length?158:157;
 const view=fold(box,'제안 v'+version+' · 보관 방향 '+study.observed+'개 · 공통 '+study.n+'주');
 el(view,'p',first+' ~ '+through+' · '+omitted+'주 제외 · 공개 입력 '+study.used+'개 · 양방향 가정 '+study.residual.length+'개');
 el(view,'small','기존 7개에 하이일드 OAS 축소, NQ=F 종가 상승, 시작 수요일 다음 거래일부터 종료 수요일까지 미국 현물 BTC ETF 순유입 합계가 양수인 경우를 상승 요인으로 더합니다. 선물은 월물 교체 방식과 공식 정산가가 확인되지 않은 대안입니다.');
 for(const r of sources)el(view,'a',r.edition+' 보고 · '+r.source).href=r.url;
 el(view,'small','ETF 공란·0·누락 또는 Farside 대조에서 차이가 난 구간이 포함된 주는 제외합니다.');
 if(priceSources.length){
  el(view,'p','종료 수요일 기준 '+months+'개월 · 보고 · '+priceSources.join(' / ')+(money?' / 연준 H.6':''));
  el(view,'small','CPI·PPI·PCE 전체와 근원 각각의 계절조정 전월비 둔화'+(money?', M2 전월 대비 증가':'')+'를 상승 요인으로 가정합니다. 같은 달의 주에는 같은 월 자료를 적용합니다. 사후 비교이며 당시 공개 여부나 예측 성과를 뜻하지 않습니다.');
 }
 if(policySource){
  el(view,'p','연준 목표금리 · '+policySource+' 보고 · GPU Poet / eBay H100 PCIe 80GB 월 호가 추정');
  el(view,'small','주간 상·하한 동반 인하와 종료 월 GPU 호가 상승을 상승 요인으로 가정합니다. 일별 대조가 완료된 기간에만 동결을 중립으로 처리합니다. GPU 호가는 체결가와 구분하며 미마감 월은 제외합니다.');
 }
 if(peUrl){
  el(view,'a','연준 FSR · LSEG IBES S&P 500 선행 P/E 추정').href=peUrl;
  el(view,'small','같은 보고서의 전월 대비 배수 하락을 상승 요인으로 가정합니다. 월별 추정치이며 일별 트래커 원표와 산식 일치는 미확인입니다.');
 }
 el(view,'small','남은 가정 · '+study.residual.map(d=>d.label).join(' · '));
 const all=study.sets[0];
 el(view,'p',all.total.toLocaleString('ko-KR')+'개 조합 · 같은 주의 기존 7개 → 확장 후 중앙값');
 for(const [i,h] of all.horizons.entries()){
  el(view,'p','+'+h.session+'거래일 추정 · 괄호 안은 확장 후 최저 ~ 최고');
  for(const [key,label] of [['ndx','나스닥100'],['spx','S&P 500'],['gap','수익률 차이(%p)']]){
   const f=key==='gap'?v=>v.toFixed(4):fmt;
   el(view,'small',label+' · '+f(baseline[i][key].median)+' → '+f(h[key].median)+' ('+f(h[key].low)+' ~ '+f(h[key].high)+')');
  }
 }
}

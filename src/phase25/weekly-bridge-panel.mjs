import {NQ_YAHOO_SOURCE} from '../market/phase15-nq-yahoo-local-history.mjs';
import {BTC_ETF_HISTORY_DOC} from '../market/phase15-btc-etf-local-history.mjs';
import {el,fold,fmt} from './ui.mjs';
import {models} from '../analysis/phase25-market-forecast.mjs';
import {BTC_NOTICE,BTC_RIGHTS} from '../market/phase15-coinmetrics-policy.mjs';

export function bridgePanel(parent,study,weekly,extensions=[],pool){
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
 if(pool)poolPanel(box,pool,study.used);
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

function poolPanel(box,pool,used){
 const view=fold(box,'제안 v165 · 주별로 확보된 자료 활용 · '+pool.n+'주');
 el(view,'p','공개 입력 '+used+'개를 유지하고 매주 확인된 보관 방향만 추가합니다. 나머지 지표는 상승·하락 두 경우를 모두 계산합니다.');
 el(view,'small','가정 조합이 많은 주와 적은 주에 같은 비중을 둡니다. 같은 달의 월별 자료는 반복됩니다. 발표 후 확인한 자료를 포함한 사후 비교이며 예측 적중률이나 신뢰구간이 아닙니다.');
 const details=fold(view,'각 지표를 반영한 주와 출처');
 for(const [k,n] of pool.counts)el(details,'small','보관 방향 '+k+'개 · 양방향 가정 '+(47-used-k)+'개 · '+n+'주');
 el(details,'p','기본 7개 외 추가 방향');
 for(const r of pool.coverage)el(details,'small',r.label+' · '+r.n+'주');
 for(const r of pool.sources)el(details,'a',r.edition+' 보고 · '+r.source).href=r.url;
 el(details,'small','금리 상·하한 동반 인하, OAS 축소, 선물 종가 상승, 주간 ETF 순유입을 상승 요인으로 가정합니다. ETF 누락·0·Farside 차이 구간은 해당 지표만 제외합니다.');
 el(details,'small','종료 월 기준 BLS·BEA 물가 전월비 둔화, 연준 H.6 M2 증가, GPU Poet / eBay 종료 월 호가 추정 상승과 선행 배수 추정 하락을 상승 요인으로 가정합니다. 월별 연속 원표와 두 시점 비교를 구분합니다.');
 const has=id=>pool.coverage.some(r=>r.id===id);
 if(has('sp500_forward_pe'))el(details,'a','S&P 500 · 연준 FSR / LSEG IBES 월별 추정').href=pool.peUrl;
 if(has('nasdaq100_forward_pe'))for(const r of pool.ndx)el(details,'a',r.source+' · '+r.text).href=r.url;
 if(has('sox_forward_pe'))el(details,'a','SOX · '+pool.sox.source+' · '+pool.sox.text).href=pool.sox.url;
 el(view,'p','추정 분포 · 하위 10% 지점 / 중앙값 / 하위 90% 지점');
 for(const h of pool.horizons){
  el(view,'p','+'+h.session+'거래일');
  for(const [key,name] of [['ndx','나스닥100'],['spx','S&P 500'],['gap','수익률 차이(%p)']])
   el(view,'small',name+' · '+h[key].map(x=>key==='gap'?x.toFixed(4):fmt(x)).join(' / '));
 }
 macroPanel(view,pool.macro);
 if(pool.credit)creditPanel(view,pool.credit);
 if(pool.flows)flowPanel(view,pool.flows);
 if(pool.futures)futuresPanel(view,pool.futures);
 if(pool.relative)relativePanel(view,pool.relative);
 if(pool.daily)dailyPanel(view,pool.daily,false);
 if(pool.expanded)dailyPanel(view,pool.expanded,true);
 if(pool.combined)combinedPanel(view,pool.combined);
 if(pool.balance)balancePanel(view,pool.balance);
 if(pool.basis)basisPanel(view,pool.basis);
 if(pool.purchasing)purchasingPanel(view,pool.purchasing);
 if(pool.roleEffects)rolePanel(view,pool);
 if(pool.contributions){
  const {entries,totals}=pool.contributions;
  const panel=fold(view,'제안 v176 · 47개 지표별 반영 내역');
  el(panel,'small','공개 입력은 출발 지수 추정에 포함됩니다. 여기에 보관 방향과 미확인 가정이 더한 평균 변화를 표시합니다. 중앙값과 구분하며 적중률을 뜻하지 않습니다.');
  const show=values=>values.map(x=>x.toFixed(3)).join(' / ');
  for(const {symbol,values} of totals){
   el(panel,'p',symbol+' · +1 / 5 / 10거래일 (pt)');
   el(panel,'small','공개 추정 '+show(values.map(r=>r.start)));
   el(panel,'small','보관 방향과 가정 적용 평균 '+show(values.map(r=>r.mean)));
  }
  const list=fold(panel,'공개 입력 '+used+'개');
  el(list,'p',entries.filter(r=>r.public).map(r=>r.label).join(' · '));
  el(panel,'small','상승·하락은 주간 비교에서 가정한 영향 방향입니다. 보합은 중립이며 미확인 주는 상승·하락을 절반씩 반영합니다.');
  for(const r of entries.filter(r=>!r.public)){
   const detail=fold(panel,r.label+' · 방향 확인 '+(pool.n-r.unknown)+'주');
   el(detail,'p','상승 '+r.up+' · 하락 '+r.down+' · 보합 '+r.flat+' · 미확인 '+r.unknown+'주');
   for(const [j,t] of totals.entries())el(detail,'small',t.symbol+' 평균 변화 (pt) '+show(r.effects[j]));
  }
 }
 for(const c of pool.contrasts){
  const panel=fold(view,c.key==='hbm_price'?'제안 v174 · HBM 혼합 ASP 가정 제외':'제안 v175 · 원자료 대조 대기 지표 제외');
  el(panel,'p','동일 '+c.n+'주 · 공개 경로에서 보정 제외 '+c.removed.length+'개');
  el(panel,'small',c.removed.join(' · '));
  if(c.archive.length)el(panel,'p','보관 방향을 양방향 가정으로 돌린 지표 · '+c.archive.join(' · '));
  if(c.unresolved.length)el(panel,'p','이미 양방향 가정인 지표 · '+c.unresolved.join(' · '));
  el(panel,'small','기존 공개 모델에서 해당 보정을 빼고 계산한 경로를 사용합니다. 공개 보정에서 제외한 지표는 개인 자료로 다시 채우지 않습니다. 별도 CTA 전망은 적용하지 않습니다.');
  for(const [i,h] of c.horizons.entries()){
   el(panel,'p','+'+h.session+'거래일 추정 중앙값 · 기존 → 제외 후');
   for(const [k,name] of [['ndx','나스닥100'],['spx','S&P 500'],['gap','수익률 차이(%p)']]){
    const f=k==='gap'?x=>x.toFixed(4):fmt;
    el(panel,'small',name+' · '+f(pool.horizons[i][k][1])+' → '+f(h[k][1]));
   }
  }
 }
 if(pool.timing){
  const {n,coverage,current,lagged}=pool.timing;
  const pair=fold(view,'제안 v169 · 월 자료를 두 달 늦춘 비교 · '+n+'주');
  el(pair,'small','종료 월과 두 달 전의 방향이 모두 있는 지표만 바꿉니다. 같은 주, 같은 지표 수와 가정으로 비교합니다. 두 시점만 알려진 NDX·SOX 배수는 양쪽에서 가정으로 남깁니다. 실제 발표일이나 당시 판본을 복원한 결과는 아닙니다.');
  const detail=fold(pair,'제안 v170 · 지표별 방향이 달라진 주');
  el(detail,'small','상승·보합·하락 사이의 변화입니다. 같은 달 자료가 여러 주에 반복됩니다.');
  for(const r of coverage)el(detail,'p',r.label+' · '+r.weeks+'주 중 '+r.changed+'주');
  for(const [i,h] of current.entries()){
   el(pair,'p','+'+h.session+'거래일 추정 중앙값 · 종료 월 → 두 달 전');
   for(const [k,name] of [['ndx','나스닥100'],['spx','S&P 500'],['gap','수익률 차이(%p)']]){
    const f=k==='gap'?x=>x.toFixed(4):fmt;
    el(pair,'small',name+' · '+f(h[k][1])+' → '+f(lagged[i][k][1]));
   }
  }
 }
 if(pool.withoutPE){
  const {affected,horizons}=pool.withoutPE;
  const pe=fold(view,'제안 v172 · 보관 선행 P/E를 제외한 비교');
  el(pe,'small','전체 '+pool.n+'주 중 '+affected+'주에서 S&P 500·나스닥100·SOX 선행 P/E의 보관 방향을 양방향 가정으로 바꿨습니다. 공개 입력과 각 지표의 비중은 그대로 유지합니다.');
  for(const [i,h] of horizons.entries()){
   el(pe,'p','+'+h.session+'거래일 · 보관 방향 사용 → 제외');
   for(const [k,name] of [['ndx','나스닥100'],['spx','S&P 500'],['gap','수익률 차이(%p)']]){
    const f=k==='gap'?x=>x.toFixed(4):fmt;
    const a=pool.horizons[i][k],b=h[k];
    el(pe,'small',name+' 중앙값 '+f(a[1])+' → '+f(b[1])+' · 10~90% 폭 '+f(a[2]-a[0])+' → '+f(b[2]-b[0]));
   }
  }
 }
 for(const study of pool.ctaStudies??[]){
  const panel=fold(view,(study.horizon==='1w'?'제안 v179 · CTA 1주':'제안 v180 · CTA 1개월')+' 조건별 비교 · '+study.n+'주');
  el(panel,'small','Goldman Sachs 미국 주식 CTA 조건부 전망 추정입니다. 보도일이 속한 주의 세 조건을 별도로 적용합니다. 원메모일·실제 거래일 미확인. 보도별 충격 폭이 달라 금액은 합산하지 않습니다.');
  const evidence=fold(panel,'보도일과 가정 · 원문');
  for(const e of study.sources){
   el(evidence,'a',e.source+' · '+e.date+' 보도').href=e.url;
   el(evidence,'small',e.condition+(e.votes.length===1?' · 세 조건 비교 제외':''));
  }
  el(panel,'p','같은 주의 평균 지수 추정 · 양방향 가정 / 횡보 / 상승 / 하락 조건');
  for(const [i,h] of study.arms[0].entries()){
   el(panel,'p','+'+h.session+'거래일');
   for(const [key,name] of [['ndx','나스닥100'],['spx','S&P 500']])
    el(panel,'small',name+' · '+study.arms.map(a=>fmt(a[i][key])).join(' / '));
  }
 }
 if(pool.ctaImpact){
  const panel=fold(view,'제안 v181 · CTA 전망 기간이 일치할 때의 영향');
  el(panel,'small','같은 보도의 1주·1개월 전망 추정 방향이 일치하면 한 표만 적용합니다. 서로 다르거나 근거가 없으면 양방향 가정을 유지합니다. 실제 거래 실적은 미확인입니다.');
  for(const e of pool.ctaImpact.pairs){
   el(panel,'a',e.source+' · '+e.date+' 보도').href=e.url;
   el(panel,'small','횡보 / 상승 / 하락 · '+e.votes.map(v=>v===null?'불일치':v>0?'매수':v<0?'매도':'중립').join(' / '));
  }
  const labels={flat:'횡보',up:'상승',down:'하락',weeklyFlat:'별도 비교 · 1주 횡보 전망만 사용'};
  el(panel,'p','전체 '+pool.n+'주 평균 지수 변화 추정 · +1 / +5 / +10거래일 (포인트)');
  for(const arm of pool.ctaImpact.arms){
   el(panel,'p',labels[arm.name]+' · '+arm.n+'주 반영');
   for(const [key,label] of [['ndx','나스닥100'],['spx','S&P 500']])
    el(panel,'small',label+' · '+arm.horizons.map(h=>h[key].toFixed(4)).join(' / '));
  }
 }
 if(!pool.scenario)return;
 const {cta,horizons}=pool.scenario;
 const scenario=fold(view,'제안 v166 · 12월 28일 기준 CTA 전망 영향');
 el(scenario,'a',cta.source+' · '+cta.date+' 보도 · '+cta.classification).href=cta.url;
 el(scenario,'small',cta.description+'입니다. 12월 28일 기준 경로의 CTA 가정만 '+(cta.sign>0?'매수':'매도')+'로 고정합니다. 과거 주별 매매 실적으로 사용하지 않습니다.');
 for(const [i,h] of horizons.entries()){
  el(scenario,'p','+'+h.session+'거래일 중앙값 · 양방향 → 조건부 전망');
  for(const [k,name] of [['ndx','나스닥100'],['spx','S&P 500']])
   el(scenario,'small',name+' · '+fmt(pool.horizons[i][k][1])+' → '+fmt(h[k][1]));
 }
}

function macroPanel(view,macro){
 const compare=(panel,arms)=>{
  for(const [i,h] of arms[0].entries()){
   el(panel,'p','+'+h.session+'거래일 평균 지수 추정');
   for(const [k,label] of [['ndx','나스닥100'],['spx','S&P 500']])
    el(panel,'small',label+' · '+arms.map(a=>fmt(a[i][k])).join(' / '));
  }
 };
 const m=macro?.money,p=macro?.prices;
 if(m){
  const panel=fold(view,'제안 v184 · 주 시작 전 발표된 M2 · '+m.n+'주');
  el(panel,'small','연준 H.6 계절조정 보고에서 각 주 시작일 전에 발표한 마지막 판본의 전월 대비 방향을 적용합니다. 같은 날 발표는 제외합니다. 다른 지표는 그대로인 사후 비교입니다.');
  for(const s of m.sources)el(panel,'a',s.month+' 기준 · '+s.date+' 발표').href=s.url;
  el(panel,'p','종료 월 기준 / 주 시작 전 발표 기준 · 미확인에서 추가 '+m.added+'주 · 방향 변경 '+m.changed+'주');
  compare(panel,[m.current,m.prior]);
 }
 if(p){
  const panel=fold(view,'제안 v185 · 물가 6개 방향 비교 · '+p.n+'주');
  el(panel,'small',p.first+' ~ '+p.last+' 기준 · BLS CPI·PPI, BEA PCE 전체·근원 보고. 근원 PPI는 1.5 대체 정의입니다. 계절조정 물가 상승률의 둔화를 지수 상승 요인으로 가정합니다. 수정치를 포함한 사후 비교입니다.');
  el(panel,'p','전월비 / 3개월 연율 / 두 방향 일치 시 한 번 반영');
  el(panel,'small','지표별 주간 비교 '+(6*p.n)+'건 중 '+p.agree+'건 일치 · 불일치는 양방향 가정으로 유지합니다.');
  compare(panel,[p.current,p.annual,p.consensus]);
  if(p.months>1){
   const equal=fold(panel,'제안 v186 · 월별 비중 비교 · '+p.months+'개월');
   el(equal,'small','두 방향 일치 조건에서 주별 동일 비중 / 월별 동일 비중을 비교합니다. 월별로 먼저 평균을 내면 관측 주가 많은 달의 영향이 줄어듭니다.');
   compare(equal,[p.consensus,p.equalMonths]);
  }
 }
}

function creditPanel(view,c){
 const names={tighter:'동반 축소',wider:'동반 확대',mixed:'반대 방향',flat:'한쪽 이상 보합'};
 const panel=fold(view,'제안 v189 · CDX IG·HY 주간 비교 · '+c.n+'주');
 el(panel,'a',c.source+' · '+c.first+' ~ '+c.last).href=c.url;
 el(panel,'small','DTCC 공개 거래 집계 · IG 5년 스프레드 중앙값 보고 / HY 5년 등가 스프레드 환산 추정. 딜러 원호가 미확인. 수요일 간 변화로 주를 분류하며 공개 모델의 CDX 비중은 유지합니다.');
 el(panel,'small','제외 · 공통 거래일 자료 미충족 '+c.exclusions.missing+'주 · 계약 만기 변경 '+c.exclusions.roll+'주 · 이력 단절 '+c.exclusions.break+'주');
 el(panel,'p','현재 모형에 각 집단의 보관 방향을 적용한 평균 지수 추정 · +1 / +5 / +10거래일');
 for(const g of c.groups){
  el(panel,'p',names[g.key]+' · '+g.n+'주');
  for(const [key,label] of [['ndx','나스닥100'],['spx','S&P 500']])
   el(panel,'small',label+' · '+g.horizons.map(h=>fmt(h[key])).join(' / '));
 }
 if(c.oas){
  const o=c.oas;
  const detail=fold(panel,'제안 v191 · 하이일드 채권과 CDX 방향 대조 · '+o.n+'주');
  el(detail,'a','ICE Data Indices / FRED · 미국 하이일드 OAS 보고').href='https://fred.stlouisfed.org/series/BAMLH0A0HYM2';
  el(detail,'small','같은 기간의 OAS와 CDX IG·HY가 모두 축소되거나 모두 확대된 주에만 기존 OAS 방향을 반영합니다. 나머지는 상승·하락 양방향을 가정합니다. CDX는 추가 가중하지 않습니다.');
  el(detail,'p','세 방향 일치 '+o.confirmed+'주 · OAS만 반대 '+o.opposed+'주 · 보합 또는 CDX 불일치 '+o.other+'주');
  el(detail,'small','같은 표본의 평균 지수 추정 · 기존 / 세 방향 일치 조건');
  for(const h of o.horizons){
   el(detail,'p','+'+h.session+'거래일');
   for(const [k,label] of [['ndx','나스닥100'],['spx','S&P 500']])
    el(detail,'small',label+' · '+fmt(h.before[k])+' / '+fmt(h.after[k]));
  }
 }
 if(!c.outcomes)return;
 const actual=fold(panel,'제안 v190 · 이후 실제 지수 수익률 · '+c.outcomes.n+'주');
 el(actual,'small','Yahoo Finance 종가 보고 · '+c.outcomes.asOf+' 기준. 이후 11거래일이 모두 있는 주만 사용합니다. 10거래일 구간은 서로 겹칠 수 있습니다. 당시 CDX 공표 시각은 미확인으로 예측 적중률을 뜻하지 않습니다.');
 el(actual,'p','주 종료일 종가 기준 / 다음 거래일 종가 기준 · 평균 수익률과 상승 횟수');
 const spaced=fold(actual,'제안 v194 · 수익률 구간 중복 제외 · '+c.outcomes.spaced.n+'주');
 el(spaced,'small','가장 이른 비교일부터 11거래일 이상 간격을 둡니다. CDX 방향이나 수익률을 보기 전에 날짜를 고른 뒤 분류합니다. 표시는 주 종료일 기준 / 다음 거래일 기준입니다.');
 outcomeGroups(actual,c.outcomes.groups,names);
 outcomeGroups(spaced,c.outcomes.spaced.groups,names);
}

function outcomeGroups(parent,groups,names){
 for(const g of groups){
  const section=fold(parent,names[g.key]+' · '+g.n+'주');
  for(const h of g.horizons){
   el(section,'p','+'+h.session+'거래일');
   for(const [key,label] of [['ndx','나스닥100'],['spx','S&P 500']])
    el(section,'small',label+' · '+h[key].map(v=>v.mean.toFixed(2)+'% ('+v.up+'/'+g.n+')').join(' / '));
  }
 }
}

function flowPanel(view,f){
 const panel=fold(view,'제안 v195 · 미국 현물 BTC ETF 자금 흐름과 가격 · '+f.n+'주');
 const names={inflow:'순유입·유입일 우세·BTC 상승',outflow:'순유출·유출일 우세·BTC 하락',
  price:'금액·일수 일치, BTC 반대 또는 보합',split:'금액과 일수 반대',flat:'순액 0 또는 일수 동률'};
 el(panel,'a','CoinBoss · 미국 현물 BTC ETF 순유입 보고').href=BTC_ETF_HISTORY_DOC;
 el(panel,'small',f.first+' ~ '+f.last+' · 시작 수요일 다음 거래일부터 종료 수요일까지 공통 거래일만 사용합니다. 누락·0 표기·정정·Farside 대조 보류일이 있는 주는 제외합니다.');
 el(panel,'small','BTC 가격은 수요일 간 UTC 기준 보고입니다. ETF 거래 마감과 시각이 다릅니다. '+BTC_NOTICE);
 el(panel,'a','Coin Metrics 이용 조건').href=BTC_RIGHTS;
 for(const [k,n] of Object.entries(f.counts))el(panel,'p',names[k]+' · '+n+'주');
 el(panel,'small','평균 지수 추정 · 순액 기준 / 순액과 일수 일치 / BTC 가격까지 일치. 조건 미충족 시 ETF만 양방향으로 가정합니다. BTC 자체의 비중은 유지합니다.');
 signalResults(panel,f,names,'제안 v196 · ETF 흐름 이후 실제 지수 수익률');
}

function futuresPanel(view,f){
 const panel=fold(view,'제안 v197 · 나스닥100 선물과 현물 방향 · '+f.n+'주');
 const names={up:'동반 상승',down:'동반 하락',split:'반대 방향',flat:'한쪽 이상 보합'};
 el(panel,'a','Yahoo Finance NQ=F · Chief-rich 보관판').href=NQ_YAHOO_SOURCE.page;
 el(panel,'small',f.first+' ~ '+f.last+' · Yahoo Finance 나스닥100 종가 보고와 같은 수요일 구간의 선물 변화를 비교합니다. 선물의 월물 교체 기준과 공식 정산가 여부는 미확인입니다.');
 for(const [k,n] of Object.entries(f.counts))el(panel,'p',names[k]+' · '+n+'주');
 el(panel,'small','평균 지수 추정 · 기존 / 현물과 같은 방향일 때만 선물 반영 / 선물 전체 양방향 가정. 현물에 추가 비중을 부여하지 않습니다.');
 if(f.counts.split+f.counts.flat===0)el(panel,'small','이 표본에서는 현물 방향 조건을 추가해도 선물 반영 결과가 같습니다. 선물의 독립적인 예측력은 미확인입니다.');
 signalResults(panel,f,names,'제안 v198 · 선물·현물 비교 이후 실제 지수 수익률');
}

function signalResults(panel,f,names,title){
 for(const h of f.horizons){
  el(panel,'p','+'+h.session+'거래일');
  for(const [key,label] of [['ndx','나스닥100'],['spx','S&P 500']])
   el(panel,'small',label+' · '+h.means.map(m=>fmt(m[key])).join(' / '));
 }
 const o=f.outcomes;
 if(!o)return;
 const actual=fold(panel,title+' · '+o.n+'주');
 el(actual,'small','Yahoo Finance 종가 보고 · '+o.asOf+' 기준. 11거래일 연속 종가가 있는 표본의 평균 수익률과 상승 횟수입니다. 주 종료일 / 다음 거래일 종가에서 시작합니다. 공표 시각은 미확인으로 사후 비교에 한정합니다.');
 const spaced=fold(actual,'수익률 구간 중복 제외 · '+o.spaced.n+'주');
 el(spaced,'small','방향과 수익률을 확인하기 전에 가장 이른 주부터 11거래일 이상 간격을 두고 선택합니다.');
 outcomeGroups(spaced,o.spaced.groups,names);
 outcomeGroups(actual,o.groups,names);
}

function combinedPanel(view,c){
 const panel=fold(view,'제안 v199 · ETF·신용·선물 공통 표본 · '+c.n+'주');
 el(panel,'small',c.first+' ~ '+c.last+' · ETF는 순액·일수·BTC 가격 방향이, 하이일드 OAS는 CDX IG·HY 방향까지 일치한 경우만 유지합니다. 선물은 현물과의 중복 영향을 확인하기 위해 전부 양방향으로 가정합니다.');
 el(panel,'small','공개 입력과 지표별 비중은 유지합니다. 제안 v189·191·195·197의 동일 보관 자료를 사용합니다. 각 지표를 따로 바꾼 영향의 합과 세 조건을 함께 적용한 평균 변화가 일치할 때 표시합니다.');
 el(panel,'p','기존 대비 평균 지수 변화 추정 · +1 / +5 / +10거래일 (포인트)');
 const format=values=>values.map(v=>v.toFixed(4)).join(' / ');
 for(const [i,t] of c.totals.entries()){
  el(panel,'p',t.symbol+' 합계 · '+format(t.delta));
  for(const e of c.effects)el(panel,'small',e.label+' · '+e.removed+'주 변경 · '+format(e.changes[i]));
 }
 if(!c.liquidity)return;
 const {balance,real}=c.liquidity;
 const combined=fold(panel,'제안 v205 · 시장 조건과 연준 자산 구성 · '+balance.n+'주');
 el(combined,'small',balance.first+' ~ '+balance.last+' · 연준 H.4.1 보고와 위 세 시장 조건을 같은 주에 적용한 평균 지수 추정입니다. 기존 / 세 시장 조건 / 세 시장 조건과 국채 분리 순입니다.');
 signalResults(combined,balance);
 if(real){
  const sub=fold(combined,'제안 v206 · 구매력까지 대조 가능한 '+real.n+'주');
  el(sub,'small',real.first+' ~ '+real.last+' · '+real.months+'개월 중 명목 M2와 구매력 변화 방향이 다른 달은 '+real.changed+'개월입니다. 짧은 표본이므로 장기 성과로 해석하지 않습니다.');
  el(sub,'small','세 시장 조건과 국채 분리 적용 후 평균 지수 추정 · 명목 M2 / 전체 PCE만 양방향 가정 / 같은 가정에 구매력 반영. 제안 v204와 동일한 연준 H.6 및 BEA PCE 보고 자료를 사용합니다.');
  signalResults(sub,real);
 }
}

function balancePanel(view,b){
 const panel=fold(view,'제안 v201 · 연준 총자산에서 국채 분리 · '+b.n+'주');
 el(panel,'a','연준 H.4.1 · 수요일 잔액 보고').href='https://www.federalreserve.gov/releases/h41/';
 el(panel,'small',b.first+' ~ '+b.last+' · 총자산에서 국채 보유액을 뺀 나머지 자산의 증감 방향을 계산했습니다. 국채 자체는 별도로 유지합니다. 나머지 자산은 순유동성 지표가 아닙니다.');
 const names={up:'국채·나머지 자산 동반 증가',down:'국채·나머지 자산 동반 감소',opposite:'서로 반대 방향',flat:'한쪽 이상 보합'};
 for(const [k,n] of Object.entries(b.counts))el(panel,'p',names[k]+' · '+n+'주');
 el(panel,'small','평균 지수 추정 · 총자산 사용 / 국채 제외 자산 사용 · 방향 변경 '+b.changed+'주');
 signalResults(panel,b,names,'제안 v202 · 자산 구성 변화 이후 실제 지수 수익률');
 if(b.lag){
  const lag=fold(panel,'제안 v203 · 연준 자료 한 주 지연 가정 · '+b.lag.n+'주');
  el(lag,'small',b.lag.first+' ~ '+b.lag.last+' · 직전 주가 연결된 구간만 비교합니다. 국채와 나머지 자산을 함께 한 주 늦게 반영한 가정으로, 실제 발표일을 복원한 결과는 아닙니다.');
  el(lag,'p','평균 지수 추정 · 기존 / 국채 분리 / 국채 분리 후 한 주 지연');
  signalResults(lag,b.lag);
 }
}

function purchasingPanel(view,p){
 const panel=fold(view,'제안 v204 · 물가를 반영한 M2 구매력 · '+p.months+'개월');
 el(panel,'a','연준 H.6 · 계절조정 M2 보고').href='https://www.federalreserve.gov/releases/h6/';
 el(panel,'a','미국 BEA · PCE 물가지수 보고').href='https://www.bea.gov/data/personal-consumption-expenditures-price-index';
 el(panel,'small',p.first+' ~ '+p.last+' · 주 종료 월 기준 '+p.n+'주. M2 전월 대비 배율을 전체 PCE 물가지수 전월 대비 배율로 나눠 구매력 방향을 추정했습니다. 명목 M2와 방향이 다른 달은 '+p.changed+'개월입니다.');
 el(panel,'small','평균 지수 추정 · 기존 / 전체 PCE 양방향 가정 / 같은 가정에 구매력 반영. 물가 중복 영향을 줄이기 위해 뒤 두 경우에는 전체 PCE 방향을 별도로 더하지 않습니다. 수정치를 포함한 사후 비교입니다.');
 signalResults(panel,p);
}

function basisPanel(view,b){
 const panel=fold(view,'제안 v208 · 지급준비금·TGA 집계 기준 비교 · '+b.n+'주');
 el(panel,'a','연준 H.4.1 · 주간 일평균과 수요일 잔액 보고').href='https://www.federalreserve.gov/releases/h41/';
 el(panel,'small',b.first+' ~ '+b.last+' · 지표마다 두 기준의 전주 대비 증감 방향을 비교합니다. 어느 한 기준이라도 보합이면 별도로 집계합니다.');
 const names={both:'두 지표 모두 일치',reserves:'지급준비금만 일치',tga:'TGA만 일치',neither:'두 지표 모두 불일치',flat:'보합 포함'};
 for(const [k,n] of Object.entries(b.counts))el(panel,'p',names[k]+' · '+n+'주');
 if(b.changes.length)el(panel,'small','각 지표의 방향이 반대인 주에만 해당 공개 보정을 따로 제외한 전체 표본 평균 변화 추정입니다. 현재 공개 입력을 고정한 가정입니다. 과거 예측 성과로 해석할 수 없습니다. +1 / +5 / +10거래일 (포인트)');
 for(const r of b.changes){
  el(panel,'p',(r.id==='tga'?'TGA':'지급준비금')+' 보정 제외 · '+r.n+'주');
  for(const [k,label] of [['ndx','나스닥100'],['spx','S&P 500']])
   el(panel,'small',label+' · '+r.horizons.map(h=>h[k].toFixed(4)).join(' / '));
 }
 signalResults(panel,{horizons:[],outcomes:b.outcomes},names,'제안 v209 · 집계 방향별 실제 지수 수익률');
}

function relativePanel(view,f){
 const panel=fold(view,'제안 v212 · 현물보다 크게 움직인 선물 · '+f.n+'주');
 const names={up:'선물 상승률이 더 큼',down:'선물 하락률이 더 큼',weaker:'같은 방향이나 선물 변동폭이 작거나 같음',split:'반대 방향 또는 보합'};
 el(panel,'a','Yahoo Finance NQ=F 보고 · Chief-rich 보관판').href=NQ_YAHOO_SOURCE.page;
 el(panel,'small',f.first+' ~ '+f.last+' · Yahoo Finance 나스닥100 보고 종가와 선물의 수요일 간 등락률을 비교합니다. 월물 교체와 종가 시각 차이의 영향은 분리할 수 없습니다.');
 for(const [k,n] of Object.entries(f.counts))el(panel,'p',names[k]+' · '+n+'주');
 el(panel,'small','평균 지수 추정 · 기존 / 같은 방향이고 선물 등락률의 절댓값이 더 클 때만 반영 / 선물 전체 양방향 가정. 현물은 별도로 가중하지 않습니다.');
 signalResults(panel,f,names,'제안 v213 · 선물 변동폭 비교 이후 실제 지수 수익률');
}

function dailyPanel(view,d,expanded){
 const panel=fold(view,(expanded?'제안 v217 · 8개 지표의 주간 평균':'제안 v214 · 5개 지표의 주간 평균')+' · '+d.n+'주');
 el(panel,'small',d.first+' ~ '+d.last+' · 수요일 간 증감과 연속 두 주의 평균 증감을 비교합니다. 각 주 목요일부터 수요일까지 두 지수의 공통 거래일에 모든 값이 있는 주만 사용합니다.');
 el(panel,'small','뉴욕연준 역레포·레포 낙찰액(시험 포함)과 SOFR, 미국 재무부 2년물, Coin Metrics BTC(UTC) 보고 자료입니다. '+BTC_NOTICE);
 if(expanded){
  el(panel,'a','FRED · 하이일드 OAS 보고').href='https://fred.stlouisfed.org/series/BAMLH0A0HYM2';
  el(panel,'a','Yahoo Finance NQ=F 보고 · Chief-rich 보관판').href=NQ_YAHOO_SOURCE.page;
  el(panel,'small','CoinBoss 미국 현물 BTC ETF는 주간 순유입 방향과 일평균 순유입액의 전주 대비 증감을 비교합니다. 순유출 폭이 줄어도 증감은 양수입니다. 선물 월물 교체 영향은 분리하지 않았습니다.');
 }
 const labels={on_rrp:'ON RRP',srf:'SRF',sofr:'SOFR',us2y:'미국 2년물',btc:'BTC',nasdaq100_futures:'나스닥100 선물',hy_spread:'하이일드 OAS',btc_etf:'BTC ETF'};
 for(const c of d.changes)el(panel,'small',labels[c.id]+' · 방향 차이 '+c.changed+'주 중 정반대 '+c.opposed+'주');
 const names={same:'모두 일치',flat:'보합 여부만 다름',opposite:'하나 이상 정반대'};
 for(const [k,n] of Object.entries(d.counts))el(panel,'p',names[k]+' · '+n+'주');
 el(panel,'small','평균 지수 추정 · 기존 / 주간 평균 증감으로 교체 / 방향이 다른 신호만 중립. 각 지표는 한 번만 반영합니다.');
 signalResults(panel,d,names,expanded?'제안 v218 · 8개 지표 비교 이후 실제 수익률':'제안 v215 · 5개 지표 비교 이후 실제 수익률');
 if(d.comparisons&&d.outcomes)directionPanel(panel,d,labels);
 if(d.selection)selectionPanel(panel,d.selection,labels,d.outcomes.asOf);
 if(d.lag){
  const lag=fold(panel,(expanded?'제안 v219':'제안 v216')+' · 한 주 늦게 반영 · '+d.lag.n+'주');
  el(lag,'small',d.lag.first+' ~ '+d.lag.last+' · 기존 / 이번 주 평균 증감 / 직전 주 평균 증감. 비교 지표만 한 주 늦춘 가정이며 실제 발표 시각을 복원하지 않습니다.');
  signalResults(lag,d.lag);
 }
}

function directionPanel(panel,d,labels){
 const view=fold(panel,'제안 v220 · 두 신호가 정반대인 주의 지수 방향');
 el(view,'small','Yahoo Finance 보고 종가 · '+d.outcomes.asOf+' 기준. 신호가 정반대인 주만 골라 다음 거래일 종가부터 비교합니다. 기존 방향 일치 / 주간 평균 증감 방향 일치 / 지수 보합 횟수입니다. 지표별 부호는 위 가정을 따릅니다. 발표 시각과 당시 판본은 미확인으로 모형 적중률과 구분합니다.');
 const spaced=fold(view,'제안 v221 · 중복 구간 제외 후 비교');
 el(spaced,'small','지표별 불일치를 확인하기 전에 전체 표본에서 최소 11거래일 간격으로 '+d.outcomes.spaced.n+'주를 선택했습니다.');
 for(const c of d.comparisons)for(const [parent,group] of [[view,c.all],[spaced,c.spaced]]){
  if(!group.n){el(parent,'small',labels[c.id]+' · 비교 가능한 주 없음');continue;}
  const section=fold(parent,labels[c.id]+' · '+group.n+'주');
  for(const h of group.horizons){
   el(section,'p','+'+h.session+'거래일');
   el(section,'small','나스닥100 '+h.ndx.join(' / ')+' · S&P 500 '+h.spx.join(' / '));
  }
 }
}

function selectionPanel(panel,s,labels,asOf){
 const view=fold(panel,'제안 v225 · 이전 결과로 계산 방식 선택 · '+s.n+'주');
 el(view,'small','Yahoo Finance 보고 종가 '+asOf+' 기준 · 중복 없는 '+s.total+'주를 시간순으로 비교합니다. 두 방식의 방향이 정반대일 때만 각 지표의 과거 결과를 확인합니다.');
 el(view,'small','다음 거래일 종가부터 10거래일 뒤까지 두 지수 중 하나 이상 움직인 과거 비교가 3주 이상이고, 두 지수의 방향 일치 횟수 합계가 주간 평균 방식에서 더 많을 때만 교체합니다. 동점과 자료 부족은 기존 방식을 유지합니다.');
 el(view,'p',s.first+' ~ '+s.last+' · 선택 가능한 지표가 있는 '+s.n+'주 중 교체 '+s.changed+'주');
 el(view,'small','현재 공개 경로 고정 · 평균 지수 추정은 기존 / 10일 기준 순차 선택 / 5일·10일 모두 확인 순서입니다. 당시 발표 시각과 자료 수정 이력은 복원하지 않았습니다.');
 signalResults(view,s);
 selectionDetails(view,s,labels);
 const actual=fold(view,'제안 v226 · 지표별 선택 이후 실제 방향 대조');
 el(actual,'small','선택 가능했던 각 지표의 비교 주만 집계합니다. 기존 / 주간 평균 / 순차 선택의 지수 방향 일치 횟수입니다. 지수 보합은 어느 쪽에도 더하지 않습니다. 표본이 작아 모형 적중률로 해석할 수 없습니다.');
 for(const r of s.stats){
  if(!r.eligible){el(actual,'small',labels[r.id]+' · 비교 이력 부족');continue;}
  const item=fold(actual,labels[r.id]+' · '+r.eligible+'주 중 교체 '+r.switched+'주');
  for(const h of r.scores){
   el(item,'p','+'+h.session+'거래일');
   el(item,'small','나스닥100 '+h.ndx.join(' / ')+' · S&P 500 '+h.spx.join(' / '));
  }
 }
}

function selectionDetails(view,s,labels){
 const strict=fold(view,'제안 v229 · 5일·10일 모두 확인 · '+s.confirmedWeeks+'주 교체');
 el(strict,'small','같은 표본에서 과거 5거래일과 10거래일 방향 일치 횟수가 모두 기존보다 많을 때만 주간 평균으로 바꿉니다. 한쪽이라도 동점이면 유지합니다.');
 for(const r of s.stats)el(strict,'small',labels[r.id]+' · 10일 기준 교체 '+r.switched+'주 중 두 기간 모두 확인 '+r.confirmed+'주');
 const effects=fold(view,'제안 v227 · 47개 지표 추정치의 변화 분해');
 el(effects,'small','전체 지표의 반영 내역을 다시 계산해 두 방식의 차이를 확인했습니다. 10일 기준으로 교체한 신호에 따른 평균 변화 추정 · +1 / +5 / +10거래일 (포인트)');
 for(const d of s.deltas){
  if(!s.stats.find(r=>r.id===d.id).switched)continue;
  el(effects,'p',labels[d.id]);
  for(const v of d.values)el(effects,'small',v.symbol+' · '+v.changes.map(x=>x.toFixed(4)).join(' / '));
 }
 const joint=fold(view,'제안 v228 · 8개 신호의 종합 방향과 실제 지수');
 el(joint,'small','선택 가능한 '+s.n+'주에 기존 / 주간 평균 / 10일 기준 순차 선택 / 5일·10일 모두 확인의 방향 일치 횟수를 비교합니다. 기존 축별 상대 비중을 적용해 한 주에 한 번만 셉니다. 공개 전망과 나머지 지표는 이 방향 비교에서 제외합니다.');
 el(joint,'small','종합 신호 중립 '+s.neutral.join(' / ')+'주 · 중립과 지수 보합은 일치 횟수에서 제외합니다.');
 for(const h of s.combined){
  el(joint,'p','다음 거래일 종가부터 +'+h.session+'거래일');
  el(joint,'small','나스닥100 '+h.ndx.join(' / ')+' · S&P 500 '+h.spx.join(' / '));
 }
}

function rolePanel(view,pool){
 const panel=fold(view,'제안 v230 · 공개 모델에서 보류한 지표의 평균 영향');
 el(panel,'small','전체 '+pool.n+'주 · 공개 수치 입력을 유지하고 나머지 지표를 모두 상승·하락 절반씩 가정한 경우와 비교합니다. 확인한 주에만 해당 가정을 보관 방향으로 바꿉니다. 보합은 중립으로 처리하며 별도 CTA 전망은 제외합니다.');
 const show=v=>v.map(x=>x.toFixed(4)).join(' / ');
 for(const {scheduled,entries,totals} of pool.roleEffects){
  const section=fold(panel,(scheduled?'공개 일정 사용':'공개 미사용')+' '+entries.length+'개 · 보관 방향 확인 '+entries.filter(r=>r.known).length+'개');
  el(section,'small','기준 대비 평균 추정 변화 · +1 / +5 / +10거래일 (포인트)');
  for(const t of totals)el(section,'p',t.symbol+' 합계 '+show(t.changes));
  for(const r of entries){
   if(!r.known){el(section,'small',r.label+' · 공통 주간 방향 미확인');continue;}
   const item=fold(section,r.label+' · '+r.known+'주 반영');
   for(const [i,t] of totals.entries())el(item,'small',t.symbol+' '+show(r.effects[i]));
  }
 }
}

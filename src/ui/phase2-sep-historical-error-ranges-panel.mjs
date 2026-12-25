import {reviewSepHistoricalErrorRanges} from '../analysis/phase2-sep-historical-error-ranges.mjs';
const add=(p,tag,text='')=>{const n=document.createElement(tag);n.textContent=text;p.append(n);return n;};
const link=(p,label,url)=>{const a=add(p,'a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';};
const fmt=n=>(n/10).toFixed(1);
export function renderSepHistoricalErrorRanges(root,asOf){
 const r=reviewSepHistoricalErrorRanges(asOf),box=add(root,'section');box.id='sepHistoricalErrorRanges';
 add(box,'h3','연준이 공개한 과거 예측오차 범위 (SEP 표 2)');
 if(!r.editions.length){add(box,'p','선택 기준시각까지 표시 가능한 보관 판본 없음');return;}
 const context=add(box,'p',r.historyStart+'~'+r.historyEnd+'년 민간·정부 예측자의 역사적 RMSE 반폭(± %p). 일정 가정에서 약 '+r.conditionalCoveragePercent+'% 범위로 설명한 자료이며, 참가자 SEP 자체 적중률·독립 검증·현재 위험 확률이 아닙니다. ');
 for(const e of r.editions)link(context,' '+e.date+' ('+e.season+', PDF 16쪽) ',e.pdfUrl);
 add(box,'p','발표일 다음 UTC일 06:00 이후 표시(실측 최초 가용시각 미확인). 같은 목표연도라도 가을·겨울 발표의 예측 잔여기간 및 표본 조건이 달라 반폭 차이는 정확도 개선 또는 신뢰도 변화가 아닙니다.');
 for(const m of r.comparisons){
  const section=add(box,'details');section.dataset.sepErrorMetric=m.id;
  add(section,'summary',m.label+' · 역사적 오차 반폭');
  add(section,'p',m.basis);
  for(const row of m.rows){
   const p=add(section,'p',row.year+'년 목표: ');p.dataset.sepErrorYear=row.year;
   for(const c of row.cells){link(p,c.date+' '+c.season+' ±'+fmt(c.widthTenths)+'%p',c.pdfUrl);add(p,'span',' · ');}
   if(row.differenceTenths!==null)add(p,'span','반폭 차이(겨울−가을) '+(row.differenceTenths>0?'+':'')+fmt(row.differenceTenths)+'%p');
   else add(p,'span','비교할 후속 판본 없음');
  }
 }
 const risks=add(box,'details');risks.id='sepPublishedRiskAssessments';
 add(risks,'summary','FOMC 참가자 불확실성·위험 방향 분포 (그림 4.A~C)');
 add(risks,'p','공식 PDF의 정수 눈금과 벡터 막대 높이로 판독한 참가자 수. 위험 방향은 각 경제변수의 전망 대비 방향이며 주가 방향·확률·개별 참가자 식별이 아닙니다. 표 2의 과거 오차 반폭과 별도로 표시합니다.');
 const labels={real_gdp:'실질 GDP',unemployment:'실업률',pce:'PCE 물가'};
 for(const edition of r.riskAssessments){
  const section=add(risks,'section');section.dataset.sepRiskEdition=edition.date;
  add(section,'h4',edition.date);
  for(const row of edition.rows){
   const p=add(section,'p',labels[row.id]+' · '+row.participants+'명 · 불확실성 낮음/유사/높음 '+row.uncertainty.join('/')+
    '명 · 위험 하방/균형/상방 '+row.risks.join('/')+'명 ');
   p.dataset.sepRiskMetric=row.id;link(p,'PDF '+row.sourcePage+'쪽',row.pdfUrl);
  }
 }
 if(r.priorDistributionMatched)add(risks,'p','12월 판본의 직전 발표 윤곽선과 9월 판본의 현재 발표 막대가 6개 분포 모두 일치합니다.');
 add(box,'p','근원 PCE에 대응하는 표 2 반폭 미제공. CPI를 PCE 성과로, 단기금리 반폭을 연말 정책금리 오차로 대입하지 않습니다. 주가 전망·모델·알림에 반영하지 않습니다.');
}

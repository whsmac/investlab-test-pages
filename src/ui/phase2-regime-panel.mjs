import {readWarningWindow} from '../analysis/warning-window-reference.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {regimeTransitionLeads,regimePublicationTrail,regimeUpdateContrast,regimeMonthlyContext,regimeAgeReview,compareJointReleases,regimeSourceSensitivity,regimeCaseContext,compareRegimeUpdates,regimeCheckpoints,inspectRegimeCheckpoint,regimeAfterPrices,regimeOutcomeComparison} from '../analysis/phase2-regime-checkpoints.mjs';
import {selectOutlookSource} from './phase2-outlook-grounds.mjs';
import {setCycleSource,focusCycleControl} from './phase2-plan-cycle.mjs';
import {regimeReliability,REGIME_LABELS,REGIME_GROUNDS,readRegimePacket,reviewRegimeHistory,buildRegimeConcept,REGIME_STRATEGY_TOPICS,compareRegimeMarketDirection} from '../analysis/phase2-regime-review.mjs';
import {onCaseInput,readCaseInput,readLongResearchPriceContext,subscribeLongResearchPriceContext} from './phase2-long-price-context.mjs';
const $=id=>document.getElementById(id),fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
const labels={improving:'개선',worsening:'악화',unchanged:'보합',mixed:'상충',missing:'미확보'};
let records=[],epoch=0;
const add=(p,tag,t)=>{const n=document.createElement(tag);n.textContent=t;p.append(n);return n;};

const warningPoint=readWarningWindow(location.hash);
const warningNote=document.createElement('p');
if(location.hash.startsWith('#warningWindow=')){
 warningNote.id='warningCutoff';warningNote.setAttribute('role','status');
 $('rgStatus').before(warningNote);
 if(warningPoint)$('rgTicker').value=warningPoint.ticker;
 else warningNote.textContent='경보 연구 조회 조건 오류 · 일반 조회만 사용합니다.';
}
function drawWarningCutoff(ticker,method){
 if(!warningPoint)return;
 const prefix='경보 연구 '+researchIndexLabel(warningPoint.ticker)+' · '+warningPoint.anchor+' · 입력 마감 '+warningPoint.cutoff+' · ';
 warningNote.textContent=prefix+'해당 지수와 판단 방법, 기존 국면 파일을 선택하세요. 아래 일반 조회는 별도입니다.';
 if(ticker!==warningPoint.ticker||!method||!records.length)return;
 const view=reviewRegimeHistory(records,{ticker,methodVersion:method,asOf:warningPoint.cutoff});
 const latest=view.latest;
 warningNote.textContent=prefix+(latest?'마감 이내 마지막 판단 '+latest.asOf+' · '+(REGIME_LABELS[latest.candidate]??'후보 미확인'):'마감 이내 판단 없음')+' · 원본 일치 미확인. 아래 일반 조회에는 이후 자료가 포함될 수 있습니다.';
}
const conceptRoot=document.createElement('section');conceptRoot.id='rgConcept';$('rgStatus').after(conceptRoot);
const conceptHead=add(conceptRoot,'h3','중장기 시장 주기 · 현재 위치 개념도');
const conceptDetail=add(conceptRoot,'div','');conceptDetail.id='rgConceptOutput';
const demoLabel=add(conceptRoot,'label','화면 시연 (가상 후보, 실제 판단과 무관)');
const demoSelector=add(demoLabel,'select','');demoSelector.id='rgConceptDemo';
demoSelector.append(new Option('시연 안 함',''),...Object.entries(REGIME_LABELS).map(([id,label])=>new Option(label,id)));
const demoRoot=add(conceptRoot,'div','');demoRoot.id='rgConceptDemoOutput';demoRoot.hidden=true;
const strategy=add(conceptRoot,'div','');strategy.id='rgStrategyTopics';
add(strategy,'h4','별도 7개 전략 연구 국면');
add(strategy,'p','5개 판단 후보와 자동 대응하지 않습니다. 다음은 각 국면의 비교 연구 주제이며 매매 지시가 아닙니다.');
const topics=add(strategy,'ul','');
const topicStatus=add(strategy,'p','');topicStatus.setAttribute('role','status');
for(const t of REGIME_STRATEGY_TOPICS){
 const li=add(topics,'li','');li.dataset.regimeStrategyTopic=t.id;
 const choose=add(li,'button',t.label+' · '+t.topic);
 choose.type='button';choose.dataset.planTopic=t.id;
 choose.style.cssText='min-height:44px;max-width:100%;white-space:normal;text-align:left;margin-bottom:6px;font-size:17px';
 choose.onclick=()=>{
  const select=$('qpCycle');
  if(!$('qpConsent')?.checked||!select){
   topicStatus.textContent='개인 분기 계획을 먼저 연결한 뒤 주제를 선택하세요.';
   return;
  }
  topicStatus.textContent='';
  select.value=t.id;
  select.dispatchEvent(new Event('change',{bubbles:true}));
  focusCycleControl(select);
 };
}
add(strategy,'p','주제를 누르면 연결한 분기 계획에서 해당 국면을 선택합니다. 계획 대조는 별도로 실행하세요.');
function drawConcept(root,v){
 root.replaceChildren();const demo=v.mode==='synthetic-demo',status=add(root,'p',demo?'가상 시연 · 실제 판단 미반영':v.mode==='supplied-record'?'마지막 입력 연구 후보 · '+v.recordedAt:'현재 시장 위치 미확인 · 자료 미연결');status.dataset.regimeConceptMode=v.mode;
 const graph=add(root,'div','');graph.className='regime-concept-grid';graph.setAttribute('role','group');graph.setAttribute('aria-label',demo?'가상 후보 위치 개념도':'입력 후보 위치 개념도');
 for(const c of v.categories){const cell=add(graph,'div',c.label+(c.selected?(demo?' · 시연 위치':' · '+(v.candidate===null?'미확정':'입력 위치')):''));cell.dataset.regimeConceptCategory=c.id;cell.dataset.regimeConceptSelected=String(c.selected);}
 if(!demo){const direction=v.riskDirection?labels[v.riskDirection]+' · '+(v.riskChange>0?'+':'')+fmt(v.riskChange)+'점':'미확인';const prev=REGIME_LABELS[v.previousCandidate]??'미확인',now=REGIME_LABELS[v.candidate]??'미확인';
 add(root,'p','입력 환경 변화 방향: '+direction).dataset.regimeConceptDirection=v.riskDirection??'missing';add(root,'p','직전 → 마지막 입력 후보: '+prev+' → '+now+' · '+(v.comparison==='changed-recorded-candidate'?'후보 변경 관측':v.comparison==='same-recorded-candidate'?'동일 후보 관측':'비교 보류'));
 }else add(root,'p','시연은 국면 표시만 변경하며 위험점수·방향·전망을 만들지 않습니다.');
 add(root,'p','분류 위치 개념도입니다. 배치는 순서·상대적 주가 높이·다음 단계 예측을 뜻하지 않으며 실제 시장 위치와 주가 방향은 미확정입니다.');
}
demoSelector.onchange=()=>{demoRoot.hidden=!demoSelector.value;if(demoRoot.hidden)demoRoot.replaceChildren();else drawConcept(demoRoot,buildRegimeConcept(null,{demo:demoSelector.value}));};
function renderRegimePositions(root,r){
 const v=r.positionReview,section=add(root,'section','');section.id='rgPositionReview';
 add(section,'h3','시장 국면 관측 위치 (입력 연구기록)');
 const tickers={NDX:'나스닥100',SPX:'S&P500'};
 add(section,'p',tickers[r.ticker]+' · 마지막 기록 '+r.latest.asOf+' · '+(REGIME_LABELS[v.latestCandidate]??'미확인')+' · 실제 현재 위치 미확정');
 const before=REGIME_LABELS[v.previousCandidate]??'미확인',now=REGIME_LABELS[v.latestCandidate]??'미확인';
 add(section,'p','직전 → 마지막 입력 후보: '+before+' → '+now+' · '+({'unknown':'비교 보류','same-recorded-candidate':'동일 후보 관측','changed-recorded-candidate':'후보 변경 관측'}[v.comparison])+' · 주가 진행방향·미래 전환 미확정');
 const ns='http://www.w3.org/2000/svg',svg=(tag,attrs={},t)=>{const n=document.createElementNS(ns,tag);for(const [k,val] of Object.entries(attrs))n.setAttribute(k,String(val));if(t!==undefined)n.textContent=t;return n;};
 const lanes=[...Object.entries(REGIME_LABELS),['missing','미확인']];
 const host=add(section,'div','');
 mountEventRange(host,v.points.map(point=>({...point,date:point.asOf})),[],{},{
  coordinateMode:'ordered',coordinateLabel:'국면 기록',
  description:'표시 구간과 관계없이 큰 테두리는 전체 기록의 마지막 입력에만 표시합니다.',
  renderChart(surface,points){
   surface.replaceChildren();surface.classList.add('regime-chart');
   const first=Date.parse(points[0].asOf),last=Date.parse(points.at(-1).asOf),x=t=>first===last?194:74+254*(Date.parse(t)-first)/(last-first);
   const y=id=>22+lanes.findIndex(([key])=>key===(id??'missing'))*23;
   const chart=svg('svg',{viewBox:'0 0 350 170',role:'img','aria-label':'최근 2년 입력 국면 후보의 관측일별 분류 위치, 실제 주가나 시장 주기 순서 아님'});
   for(const [id,label] of lanes)chart.append(svg('text',{x:63,y:y(id)+4,'text-anchor':'end',fill:'#d3dfed','font-size':13},label),svg('line',{x1:74,x2:328,y1:y(id),y2:y(id),stroke:'#35425c'}));
   for(const point of points){
    const newest=point.asOf===v.points.at(-1).asOf,attrs={cx:x(point.asOf),cy:y(point.candidate),r:newest?6:3.5,fill:point.candidate===null?'#b3bbcb':'#80b6ff',stroke:newest?'#f6f9fe':'none','stroke-width':newest?2.5:0,'data-regime-position':point.id,'data-regime-candidate':point.candidate??'missing','data-regime-latest':newest?'true':'false'};
    const dot=svg('circle',attrs);dot.append(svg('title',{},point.asOf+' · '+(REGIME_LABELS[point.candidate]??'미확인')+(newest?' · 마지막 입력':' · 입력 기록')));chart.append(dot);
   }
   chart.append(svg('text',{x:74,y:161,fill:'#bac8df','font-size':11},points[0].asOf.slice(0,10)));if(first!==last)chart.append(svg('text',{x:328,y:161,'text-anchor':'end',fill:'#bac8df','font-size':11},points.at(-1).asOf.slice(0,10)));
   surface.append(chart);
  }
 });

 add(section,'p','큰 테두리 점: 마지막 입력. 분류 행은 순서나 높낮이의 의미가 없고 관측 사이 경과를 이어 그리지 않습니다. 미확인도 별도 행에 표시합니다. 실제 지수·위험점수 그래프와 별개입니다.');
}
 const marketReasons={'assessment-pair-missing':'직전 판단 미확보','assessment-score-missing':'판단 점수 미확보','price-source-missing':'아래 과거 지수 CSV 미연결','ticker-mismatch':'지수 불일치','date-scope-mismatch':'연구 기준일 또는 2000년 이후 범위 불일치','same-assessment-day':'같은 UTC 날짜 판단','previous-close-missing':'직전 기준 종가 미확보','current-close-missing':'현재 기준 종가 미확보','previous-close-gap':'직전 기준 결측','current-close-gap':'현재 기준 결측','previous-close-stale':'직전 기준 종가 7일 초과','current-close-stale':'현재 기준 종가 7일 초과','same-price-observation':'동일 종가 관측일','nonfinite':'수치 범위 오류'};
function mountReliability(root,review){
 const box=add(root,'details','');box.dataset.regimeReliability='';
 add(box,'summary','8개 판단 근거의 신뢰도와 상충 여부');
 add(box,'p','자료별 신뢰도는 입력자가 평가한 값입니다. 출처 수로 신뢰도를 추정하지 않습니다. 아래 선택은 원래 국면 후보와 위험점수에 영향을 주지 않습니다.');
 const choice=add(add(box,'label','검토할 신뢰도 '),'select','');
 choice.style.cssText='max-width:100%;min-height:44px;font-size:16px';
 for(const [k,v] of [['all','모든 입력'],['rated','평가된 자료'],['high-medium','중간 이상'],['high','높음']])choice.append(new Option(v,k));
 const out=add(box,'div','');out.style.overflowWrap='anywhere';out.setAttribute('aria-live','polite');
 const levels={high:'높음',medium:'중간',low:'낮음'};
 function draw(){
  const r=regimeReliability(review,choice.value);
  out.replaceChildren();
  const assessment=r.originalConflict?'원래 근거 상충 · 국면 불확실':r.missing===8?'원래 근거 없음':'원래 근거에서 상충 미관측';
  add(out,'p',assessment+' · 자료 미확보 '+r.missing+'개 · 신뢰도 미평가 '+r.unrated+'개 · 출처·발표시각 조합 '+r.declarations+'개');
  const status=r.selectedConflict===null?'비교할 자료 없음':r.selectedConflict?'상충으로 불확실':'선택 범위에서 상충 미관측';
  add(out,'p','선택 '+r.selected+'/8 · 개선 '+r.improving+' · 악화 '+r.worsening+' · 보합 '+r.unchanged+' · 혼재 '+r.mixed+' · '+status);
  for(const ids of r.divergent)add(out,'p','동일 발표의 항목별 신뢰도 평가가 다릅니다 · '+r.rows.filter(x=>ids.includes(x.id)).map(x=>x.label).join(' / '));
  for(const x of r.rows){
   const item=add(out,'details','');item.dataset.reliabilityGround=x.id;
   const state=!x.source?'자료 미확보':(levels[x.level]??'신뢰도 미평가')+' · '+labels[x.direction]+(x.selected?'':' · 선택 제외');
   add(item,'summary',x.label+' · '+state);
   if(!x.source){add(item,'p','판단 근거가 입력되지 않았습니다.');continue;}
   add(item,'p',x.source+' · 발표 '+x.publishedAt+' · 가용 '+x.availableAt);
   add(item,'p','발표 후 가용까지 '+fmt(x.delayDays)+'일 · 가용 후 판단까지 '+fmt(x.ageDays)+'일');
   if(x.level)add(item,'p','신뢰도 평가 '+x.assessedAt+' · '+x.basis);
   if(x.previousLevel)add(item,'p','같은 발표의 직전 평가 '+levels[x.previousLevel]+' → '+(levels[x.level]??'미평가'));
  }
 }
 choice.onchange=draw;draw();
}
function renderCheckpoints(root,review){
 const {points,summary}=regimeCheckpoints(review);
 if(!points.length)return;
 const panel=add(root,'details','');panel.id='rgCheckpoints';
 add(panel,'summary','과거 판단 시점별 근거와 다음 국면 비교');
 add(panel,'p','2000년 이후 같은 지수·판단 방법의 입력 기록입니다. 이 선택은 현재 전략과 전망에 반영되지 않습니다.');
 const select=add(panel,'select','');select.id='rgCheckpointSelect';
 select.setAttribute('aria-label','과거 판단 기준시각');select.style.maxWidth='100%';
 for(const [i,p] of points.entries())select.append(new Option(p.asOf,String(i)));
 const prior=add(panel,'section',''),after=add(panel,'details','');
 prior.id='rgCheckpointBasis';after.id='rgCheckpointOutcome';
 const reason={missing:'미입력',first:'직전 근거 없음','source-change':'출처 변경',reused:'동일 발표 재사용',reinterpretation:'동일 발표 해석 변경',older:'이전 자료로 회귀',updated:'같은 출처의 후속 발표'};
 function draw(){
  const p=points[select.selectedIndex],f=p.followup,next=points[select.selectedIndex+1];
  const {history:h,basis:b}=inspectRegimeCheckpoint(review,p.id);
  prior.replaceChildren();after.replaceChildren();after.open=false;
  add(prior,'h4',p.asOf+' · '+(REGIME_LABELS[p.candidate]??'후보 미확인'));
  const monthly=regimeMonthlyContext(review,p.id,readLongResearchPriceContext());
  if(monthly){
   const box=add(prior,'section','');
   box.dataset.monthlyContext=monthly.status;
   add(box,'h5','판단일 전 월봉 5개월선 · UTC 기준 당일 제외');
   if(monthly.status==='observed'){
    const side={above:'위',below:'아래',equal:'동일'}[monthly.side];
    const move=monthly.direction==='down'?'하향 이탈':monthly.direction==='up'?'상향 돌파':monthly.comparable?'교차 없음':'직전 5개월선 미확인';
    add(box,'p',monthly.date+' 종가 · 5개월선 '+side+' · '+move+' · 다음 달 첫 관측으로 확인 '+monthly.confirmed);
   }else add(box,'p','연속 월봉 또는 다음 달 확인 자료 부족');
   if(monthly.through)add(box,'p','마지막 관측 '+monthly.through+' · 거래일과 실제 공개시각 미검증 · 판단 점수에 미반영');
  }
  add(prior,'p','위험점수 '+fmt(h.riskScore)+' · '+labels[p.direction]+' · 변화 속도 '+fmt(h.riskChangePerDay)+'점/일 · 가속도 '+fmt(h.observedAcceleration)+'점/일²');
  add(prior,'p','동일 후보 '+h.candidateCoverage.pointCount+'회 · 관측 구간 '+fmt(h.observedCandidateSpanDays)+'일 · 최대 관측 간격 '+fmt(h.candidateCoverage.maxGapDays)+'일 · 연속 지속 여부 미확인');
  add(prior,'p','근거 '+(8-b.missing)+'/8 · 출처와 발표시각 기준 '+b.publications+'개 묶음 · '+(b.conflicting?'상충으로 불확실':b.missing?'자료 부족':'입력 확인')+' · 독립성 및 신뢰도 미검증');
  add(prior,'p','발표 묶음별 개선 '+b.counts.improving+' · 악화 '+b.counts.worsening+' · 보합 '+b.counts.unchanged+' · 혼재 '+b.counts.mixed);
  mountReliability(prior,h);
  const sensitivity=regimeSourceSensitivity(h);
  if(sensitivity.length){
   renderPublicationTrail(prior,h);
   mountAgeCheck(prior,h);
   const check=add(prior,'details','');check.id='rgSourceCheck';
   add(check,'summary','출처별 의존도 · 한 곳씩 제외해 보기 ('+sensitivity.length+'곳)');
   add(check,'p','입력한 출처명이 같으면 발표 시각이 달라도 함께 제외합니다. 다른 이름이 독립된 출처임을 보장하지 않습니다. 실제 신뢰도는 미확인입니다.');
   for(const x of sensitivity){
    const item=add(check,'section','');item.dataset.sourceReview='true';
    add(item,'h4',x.source+' · '+x.publications+'개 발표 · '+x.grounds.join(', '));
    add(item,'p','판단 당시 발표 후 '+fmt(x.minAge)+'~'+fmt(x.maxAge)+'일 · 발표부터 가용까지 최장 '+fmt(x.maxDelay)+'일');
    add(item,'p','이 출처 제외 시 '+x.remainingSources+'곳 · 근거 '+x.remainingGrounds+'/8 · 발표 '+x.remainingPublications+'개 · '+(!x.remainingGrounds?'남은 근거 없음':x.conflicting?'상충으로 불확실':'남은 입력에서 상충 미관측'));
    if(x.remainingGrounds)add(item,'p','발표별 개선 '+x.counts.improving+' · 악화 '+x.counts.worsening+' · 보합 '+x.counts.unchanged+' · 혼재 '+x.counts.mixed);
   }
  }
  for(const g of b.fields){
   const item=add(prior,'details','');item.dataset.checkGround=g.id;
   add(item,'summary',g.label+' · '+(labels[g.prior]??'미확보')+' → '+(labels[g.current?.direction]??'미확보')+' · '+reason[g.state]);
   if(g.current){
    add(item,'p',g.current.source+' · 발표 '+g.current.publishedAt+' · 가용 '+g.current.availableAt+' · 경과 '+fmt(g.ageDays)+'일');
    if(h.previous)add(item,'p',g.newlyAvailable?'직전 판단 이후 가용':'직전 판단 때 이미 가용한 자료');
    if(g.splitAvailability)add(item,'p','같은 발표의 분야별 이용 가능 시각이 직전 판단 양쪽에 걸쳐 새 발표 비교에서 제외했습니다.');
    add(item,'p',g.current.note);
   }else add(item,'p','현재 근거 없음 · 이전 기록을 이월하지 않습니다.');
  }
  add(after,'summary','다음 기록과 대조하기 · 사후 검토');
  add(after,'p',f.asOf?f.asOf+' · '+fmt(f.elapsed)+'일 뒤 · '+(REGIME_LABELS[f.candidate]??'후보 미확인')+' · '+({changed:'후보 변경',same:'같은 후보',unknown:'한쪽 후보 미확보로 비교 보류'})[f.outcome]:'다음 기록이 없어 비교를 보류합니다.');
  const linked=add(after,'details','');linked.id='rgCaseLink';
  add(linked,'summary','판단 당시 16개 위험분야와 과거 지수 경로 비교');
  const output=add(linked,'div','');
  refreshCase=()=>{
   output.replaceChildren();
   if(!linked.open||!linked.isConnected)return;
   try{
    const result=regimeCaseContext(h,readLongResearchPriceContext(),readCaseInput());
    if(!result){add(output,'p','같은 지수의 장기 이력과 사례 비교 JSON을 연결하고 판단일 이후 또는 당일을 기준일로 선택하세요.');return;}
    add(output,'p',result.asOf+' 기준 · 선택 사례를 이용한 사후 재구성입니다. 당시 실제 판단 근거로 인정하거나 전략에 반영하지 않습니다.');
    const raw={increasing:'증가',decreasing:'감소',unchanged:'보합'};
    add(output,'p','직전 판단 → 선택 판단 순으로 원지표의 증감을 표시합니다. 위험의 증감을 뜻하지 않습니다.');
    const u=result.updates;
    const states={fresh:'새 관측일',revised:'같은 날 수정본',baselineChanged:'비교 기준 변경',repeated:'같은 관측 재사용',unpaired:'직전 비교 불가'};
    add(output,'p','가용 지표 중 '+Object.entries(states).map(([k,v])=>v+' '+u[k]+'개').join(' · ')).dataset.regimeUpdates='true';
    add(output,'p','새 관측일은 직전 판단보다 관측일이 늦어진 지표입니다. 같은 관측의 재사용이나 수정은 새 관측일에 넣지 않습니다.');
    for(const d of result.domains){
     const block=add(output,'details','');block.dataset.regimeDomain=d.id;
     add(block,'summary',d.label+' · 가용 '+d.indicators.length+'/'+d.expected+' · 기간 초과 '+d.stale);
     if(!d.indicators.length)add(block,'p','해당 시점 가용 자료 없음');
     for(const x of d.indicators)add(block,'p',x.label+' · '+states[x.update]+' · '+(raw[x.previous]??'미확인')+' → '+(raw[x.direction]??'미확인')+' · '+x.value+' '+x.unit+' · 관측 '+x.date+' · 버전 '+x.version+' · 비교일 '+(x.priorDate??'미확인')+' · 가용 '+x.availableAt+' · '+x.source);
    }
    add(output,'h4','판단일 전 경로와 과거 사례일 전 경로');
    add(output,'p','두 구간의 시작값을 100으로 맞춰 비교합니다. 날짜가 겹치거나 관측이 부족하면 계산하지 않습니다.');
    add(output,'p','지표는 사례 전날 UTC 종료 시점과 선택 판단 시각을 비교합니다. 증감 계산에 쓰인 두 관측 기간이 겹치면 방향 비교에서 제외합니다. 가격 경로와 별도로 봅니다.');
    for(const c of result.cases){
     const e=c.evidence;
     if(!e){add(output,'p',c.date+' · 사례 전날 지표 비교 자료 없음');continue;}
     const box=add(output,'details','');box.dataset.regimeCaseEvidence=c.date;
     add(box,'summary',c.date+' · 지표 방향 일치 '+e.same+'개 / 비교 가능 '+e.comparable+'개 · 기간 중첩 '+e.overlap+'개 · 자료 부족 '+e.missing+'개');
     add(box,'p','사례 기준 '+e.cutoff+' · 선택 판단 '+result.asOf);
     const point=x=>x.start+' ~ '+x.end+' '+raw[x.direction];
     for(const x of e.rows){
      const text=x.status==='missing'?[!x.pastUsable?'사례 시점':'',!x.currentUsable?'선택 시점':''].filter(Boolean).join('·')+' 방향 미확인':
       point(x.historical)+' → '+point(x.selected)+' · '+({overlap:'중첩 제외',same:'일치',different:'다름'})[x.status];
      add(box,'p',x.domain+' · '+x.label+' · '+text);
     }
    }
    renderCaseSamples(output,result.samples);
    if(!result.cases.length)add(output,'p','판단일보다 앞선 선택 사례 없음');
    for(const c of result.cases)for(const x of c.paths)add(output,'p',c.date+' 이전 '+x.window+'개 관측 · '+(x.status==='complete'?x.past+' / '+x.current+' · 평균 절대 차이 '+fmt(x.gap)+'점 · 방향 일치 '+x.steps+'/'+(x.window-1):x.status==='overlap'?'기간 중첩':'관측 부족 또는 공백'));
   }catch{output.replaceChildren();add(output,'p','시점 또는 사례 자료 확인 필요');}
  };
  linked.ontoggle=refreshCase;
  const observed=regimeAfterPrices(review,p.id,readLongResearchPriceContext());
  if(observed){
   const follow=add(after,'section','');follow.id='rgAfterPrices';
   add(follow,'h4','판단 이후 '+researchIndexLabel(review.ticker)+' 시장 흐름');
   add(follow,'p',observed.start?'판단 당일을 제외한 첫 관측 종가 '+observed.start+' 기준입니다.':'판단 후 7일 이내 첫 종가가 없어 계산을 보류합니다.');
   for(const x of observed.periods){
    const text=x.status==='observed'?x.end+' · 변화율 '+fmt(x.change)+'% · 최대 낙폭 '+fmt(x.drawdown)+'%'+(x.bottom?' ('+x.bottom+')':''):
     ({gap:'중간 관측 공백',pending:'후속 관측 부족',missing:'시작 종가 확인 필요'})[x.status];
    add(follow,'p',x.n+'관측 후 · '+text).dataset.afterWindow=String(x.n);
    if(x.status==='observed'&&x.bottom)add(follow,'p',describeRecovery(x));
   }
   add(follow,'p','제공된 관측 간격을 셉니다. 국면별 예상 등락을 임의로 부여하지 않으므로 적중률은 계산하지 않습니다.');
  }
  if(next){
   const pair=inspectRegimeCheckpoint(review,next.id).history;
   const m=compareRegimeMarketDirection(pair,readLongResearchPriceContext());
   const msg=m.status==='paired-local'
    ?m.previousClose.date+' '+fmt(m.previousClose.close)+' → '+m.currentClose.date+' '+fmt(m.currentClose.close)+' · 관측점 수익률 '+fmt(m.priceReturnPct)+'%'
    :'비교 보류 · '+(marketReasons[m.status]??'조건 미확인');
   add(after,'p',msg).dataset.checkMarket=m.status;
   if(m.status==='paired-local')add(after,'p','두 판단의 UTC 날짜보다 앞선 제공 종가(각 7일 이내)입니다. 가용시각은 미확인으로, 매매 수익률이나 예측 적중률로 사용하지 않습니다.');
  }
 }
 select.selectedIndex=points.length-1;select.onchange=draw;draw();
 const context=readLongResearchPriceContext();
 if(context?.ticker===review.ticker){
  const aggregate=add(panel,'details','');aggregate.id='rgAfterGroups';
  add(aggregate,'summary','국면 후보별 이후 흐름 · 중복 기간 제외');
  add(aggregate,'p','같은 지수와 방법에서 기간별로 먼저 기록된 완전한 구간을 사용합니다. 끝과 시작 관측일이 같아도 중복으로 제외합니다. 국면 후보의 적중률이나 미래 전망을 뜻하지 않습니다.');
  aggregate.ontoggle=()=>{
   if(!aggregate.open||aggregate.dataset.ready||!aggregate.isConnected)return;
   const comparison=regimeOutcomeComparison(review,context);
   const groups=comparison.independent;
   const inspect=id=>{
    const index=points.findIndex(p=>p.id===id);
    if(index<0)return;
    select.selectedIndex=index;
    draw();
    select.focus();
    select.scrollIntoView({block:'center'});
   };
   renderMatchedOutcomes(aggregate,comparison,inspect);
   aggregate.dataset.ready='true';
   for(const g of groups){
    const e=g.excluded;
    const article=add(aggregate,'article','');article.dataset.outcomeHorizon=String(g.n);
    add(article,'h4',g.n+'관측 후 · 포함 '+g.groups.reduce((n,x)=>n+x.count,0)+' / '+g.total+'건');
    add(article,'p','제외 · 후보 없음 '+e.unknown+' · 시작 종가 부족 '+e.missing+' · 공백 '+e.gap+' · 기간 부족 '+e.pending+' · 중복 '+e.overlap);
    renderOmittedOutcomes(article,g,inspect);
    for(const x of g.groups){
     const list=add(article,'details','');
     add(list,'summary',REGIME_LABELS[x.candidate]+' '+x.count+'건 · 변화율 중앙값 '+fmt(x.median)+'% · 가장 큰 낙폭 '+fmt(x.worst)+'%');
     list.ontoggle=()=>{
      if(!list.open||list.childElementCount>1)return;
      add(list,'p','판단 당시 근거로만 구분합니다. 다른 출처도 자료의 독립성을 보장하지 않습니다.');
      renderEvidenceOutcomes(list,x.byEvidence,g.n);
      for(const v of x.samples)add(list,'p',scopeLabel[v.scope.status]+' · 근거 '+v.scope.grounds+'개 / 발표 '+v.scope.publications+'개 / 출처 '+v.scope.sources+'곳 · '+v.asOf+' 판단 · '+v.start+' ~ '+v.end+' · 변화율 '+fmt(v.change)+'% · 최대 낙폭 '+fmt(v.drawdown)+'%');
     };
    }
   }
  };
 }
 const group=add(panel,'details','');
 add(group,'summary','전체 이력에서 위험점수 변화 후 후보가 바뀐 횟수');
 add(group,'p','각 판단 직전의 점수 변화와 바로 다음 후보를 비교합니다. 기록 간격은 일정하지 않으며 후보 변경은 실제 시장 전환이나 적중을 뜻하지 않습니다.');
 for(const s of summary)add(group,'p',labels[s.direction]+' · 후보 변경 '+s.changed+'건 / 비교 가능 '+s.comparable+'건 · 후보 누락 '+s.unknown+'건 · 후속 대기 '+s.pending+'건');
 const updates=add(panel,'details','');updates.id='rgUpdateReview';
 add(updates,'summary','새 발표 뒤 국면 후보 변경 · 전체 이력 사후 비교');
 add(updates,'p','직전 판단 뒤에 이용할 수 있게 된 같은 출처의 후속 발표만 집계합니다. 첫 판단과 직전 판단 전후로 이용 가능 시각이 나뉜 발표는 제외합니다. 발표 방향은 입력된 해석입니다. 분야별로 같은 발표가 포함될 수 있어 합산하지 않습니다.');
 add(updates,'p','바로 다음 판단과 비교합니다. 간격은 비교 가능한 판단 사이의 일수입니다. 실제 국면 전환이나 선행성이 확인된 것은 아닙니다.');
 renderJointReleases(updates,review,null);
 for(const g of compareRegimeUpdates(review)){
  add(updates,'h4',g.label+' · 새 발표 '+g.eligible+'건 · 제외 '+g.excluded+'건');
  for(const b of g.directions){
   const span=b.comparable?' · 간격 '+fmt(b.minDays)+'~'+fmt(b.maxDays)+'일':'';
   add(updates,'p',labels[b.direction]+' · 후보 변경 '+b.changed+'건 / 비교 가능 '+b.comparable+'건 · 후보 누락 '+b.unknown+'건 · 후속 대기 '+b.pending+'건'+span);
  }
 }
}
let refreshCase=null;
onCaseInput(()=>refreshCase?.());
function render(){
 refreshCase=null;
 setCycleSource(null);selectOutlookSource(null);
 const root=$('rgResult');root.replaceChildren();drawConcept(conceptDetail,buildRegimeConcept());$('rgStatus').textContent='현재 시장 국면 판단 보류 · 검증 자료 미연결';
 const method=$('rgMethod').value,ticker=$('rgTicker').value;
 drawWarningCutoff(ticker,method);
 if(!records.length||!method)return;
 try{
 const r=reviewRegimeHistory(records,{ticker,methodVersion:method,asOf:new Date().toISOString()});
 if(!r.latest){$('rgStatus').textContent='해당 조건의 확보 기록 없음';return;}
 $('rgStatus').textContent='입력 연구판단 · '+r.latest.asOf+' · '+method+' · 실제 시장 국면 미확정';drawConcept(conceptDetail,buildRegimeConcept(r));
 add(root,'h3','입력 국면 후보: '+(REGIME_LABELS[r.suppliedCandidate]??'미확인'));
 renderRegimePositions(root,r);renderCheckpoints(root,r);
 add(root,'p','검토 기준 '+r.asOf+' · 마지막 입력 판단 이후 '+fmt(r.latestAgeDays)+'일 경과 · 점수 비교 간격 '+fmt(r.comparisonSpanDays)+'일 · 오래된 입력도 현재 시장 판단으로 승격하지 않습니다.');
 const directionText=r.riskChange===null?'비교 불가 (직전 또는 현재 점수 미확보)':fmt(r.previous.riskScore)+' → '+fmt(r.riskScore)+'점 · '+(r.riskChange>0?'+':'')+fmt(r.riskChange)+'점 · '+labels[r.riskDirection];
 const directionLine=add(root,'p','입력 위험점수 '+fmt(r.riskScore)+' / 100 · '+directionText);directionLine.dataset.regimeRiskDirection=r.riskDirection??'missing';
 add(root,'p','점수 상승은 입력 위험의 악화, 점수 하락은 개선을 뜻합니다. 동일한 현재 점수라도 방향은 다를 수 있으며 실제 주가 방향이나 급락 확률이 아닙니다.');
 const market=compareRegimeMarketDirection(r,readLongResearchPriceContext()),marketPanel=add(root,'section','');marketPanel.id='rgMarketDirectionCompare';marketPanel.dataset.regimeMarketStatus=market.status;
 add(marketPanel,'h3','입력 위험 방향과 제공 시장 종가 비교');

 if(market.status==='paired-local'){
  add(marketPanel,'p',market.previousClose.date+' '+fmt(market.previousClose.close)+' → '+market.currentClose.date+' '+fmt(market.currentClose.close)+' · 관측점 수익률 '+fmt(market.priceReturnPct)+'% · '+({up:'상승',down:'하락',flat:'보합'}[market.priceDirection])).dataset.regimeMarketPrice=market.priceDirection;
  add(marketPanel,'p',market.divergence==='price-up-risk-worsening'?'제공 종가 상승과 입력 위험 악화가 동시에 관측됨':market.divergence==='price-down-risk-improving'?'제공 종가 하락과 입력 위험 개선이 동시에 관측됨':'제공 종가 방향과 입력 위험 방향을 별개 비교').dataset.regimeMarketDivergence=market.divergence??'none';
 }else add(marketPanel,'p','비교 보류 · '+(marketReasons[market.status]??'조건 미확인'));
 add(marketPanel,'p','각 판단 UTC 날짜 직전의 가장 가까운 제공 종가(7일 이내, 당일·결측 대체 제외) 두 점만 비교합니다. 실제 원문·거래일·가용시각·인과·미래 방향은 미검증입니다.');

 const rateText=v=>Number.isFinite(v)?(v>0?'+':'')+fmt(v)+'점/일':'미확인';
 const spanText=(start,days)=>start!==null&&Number.isFinite(days)?start+' ~ '+r.latest.asOf+' · '+fmt(days)+'일':'미확인';
 const speed=add(root,'p','현재 변화 속도 '+rateText(r.riskChangePerDay)+' · 직전 변화 속도 '+rateText(r.priorRiskChangePerDay)+' · 속도 차이 '+rateText(r.rateChange));speed.dataset.regimeSpeed='true';add(root,'p','직전 비교 간격 '+fmt(r.priorComparisonSpanDays)+'일 · 두 구간 중앙시점 간격 '+fmt(r.rateMidpointGapDays)+'일 · 입력 평균속도 변화/일 '+fmt(r.observedAcceleration)+'점/일² (실제 가속도 미검증)').dataset.regimeObservedAcceleration='true';
 add(root,'p','속도 차이는 두 관측 구간의 평균 일별 변화량 차이이며, 일별 가속도나 매일 관측된 변화가 아닙니다.');
 const span=add(root,'p','동일 방향 관측 범위 '+spanText(r.observedDirectionStart,r.observedDirectionSpanDays));span.dataset.regimeDirectionSpan='true';add(root,'p','동일 방향 입력 '+r.directionCoverage.pointCount+'점 · 비교 구간 '+r.directionCoverage.intervalCount+'개 · 최대 관측 간격 '+fmt(r.directionCoverage.maxGapDays)+'일 · 연속 지속 여부 미확인');
 const candidateSpan=add(root,'p','동일 후보 관측 범위 '+spanText(r.observedCandidateStart,r.observedCandidateSpanDays)+' · '+(r.transitionObserved?'직전 기록과 후보 변경 관측':'후보 전환 미확인')+' · 실제 지속기간 및 미래 전환은 미검증');candidateSpan.dataset.regimeCandidateSpan='true';add(root,'p','동일 후보 입력 '+r.candidateCoverage.pointCount+'점 · 비교 구간 '+r.candidateCoverage.intervalCount+'개 · 최대 관측 간격 '+fmt(r.candidateCoverage.maxGapDays)+'일 · 관측 사이 국면 미확인');
 mountGapSensitivity(root,r,rateText);
 const evidenceSummary=add(root,'p','판단 근거 '+(8-r.counts.missing)+'/8 · 개선 '+r.counts.improving+' · 악화 '+r.counts.worsening+' · 보합 '+r.counts.unchanged+' · 상충 '+r.counts.mixed+' · 미확보 '+r.counts.missing+' · '+(r.conflict?'서로 상충하는 입력 근거 있음':'상충 미관측 (일치 검증 아님)')+' · 독립 출처 검증 없음');evidenceSummary.dataset.regimeEvidenceSummary='true';
 const table=add(root,'table',''),hr=add(add(table,'thead',''),'tr','');for(const h of ['판단 근거','입력 방향','발표·가용시점 및 출처'])add(hr,'th',h);
 const body=add(table,'tbody','');for(const g of r.evidence){const tr=add(body,'tr','');add(tr,'td',g.label);add(tr,'td',labels[g.record?.direction??'missing']);add(tr,'td',g.record?g.record.publishedAt+' / '+g.record.availableAt+' · '+g.record.source+' · '+g.record.note:'미확보');}
 const scroll=document.createElement('div');scroll.className='regime-scroll';table.before(scroll);scroll.append(table);
 mountReliability(root,r);
 const idReview=r.evidenceIdentity;add(root,'p','입력 근거 '+idReview.suppliedGroundCount+'개 · 고유 선언 출처·발표시각 조합 '+idReview.uniqueDeclaredPublicationCount+'개 · 여러 근거에서 재사용 '+idReview.reusedPublicationGroups.length+'그룹 (독립 출처 수 아님)').dataset.regimeEvidenceIdentity='true';
 const comparison=r.evidenceComparison;
 const changes=add(root,'details','');changes.dataset.regimeEvidenceComparison='true';add(changes,'summary','직전 판단 근거와 비교');
 add(changes,'p',comparison.previousAsOf?'직전 '+comparison.previousAsOf+' · 비교 가능 '+comparison.comparable+'/8 · 방향 변경 '+comparison.changed+' · 신규 입력 '+comparison.newlySupplied+' · 이번 미입력 '+comparison.noLongerSupplied:'동일 방법의 직전 판단 기록 없음');
 add(changes,'p','입력 의견의 변화이며 독립적인 근거 검증·국면 전환 신호가 아닙니다. 자료 경과일은 해당 판단 시점 기준입니다.');
 const changeLabels={'no-data':'자료 없음','no-prior-assessment':'직전 기록 없음','missing-both':'양쪽 미확보','newly-supplied':'신규 입력','no-longer-supplied':'이번 미입력','same-direction':'동일 방향','changed-direction':'방향 변경'};
 for(const g of comparison.grounds){const item=add(changes,'p',g.label+' · '+changeLabels[g.status]+' · '+(labels[g.previousDirection]??'미확보')+' → '+(labels[g.currentDirection]??'미확보')+' · 가용시점 기준 경과 '+fmt(g.previousEvidenceAgeDays)+' → '+fmt(g.currentEvidenceAgeDays)+'일'+(g.sourceChanged===true?' · 입력 출처 변경':'')+(g.availabilityAdvanced===false&&g.currentAvailableAt!==null&&g.previousAvailableAt!==null?' · 가용시점 갱신 미확인':'')+(g.directionChangedWithSameDeclaredPublication?' · 동일 선언 출처·발표시각의 방향 해석 변경 (신규 발표 미확인)':''));item.dataset.regimeGroundChange=g.id;}
 const start=new Date(r.latest.asOf);start.setUTCFullYear(start.getUTCFullYear()-2);
 const recent=r.records.filter(x=>Date.parse(x.asOf)>=start.getTime());
 add(root,'h3','최근 2년 입력 위험점수 변화');
 if(recent.some(x=>x.riskScore!==null)){
  const ns='http://www.w3.org/2000/svg',svg=(tag,attrs={},t)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(t!==undefined)n.textContent=t;return n;};
  const host=add(root,'div','');host.id='rgScoreHistory';
  mountEventRange(host,recent.map(row=>({...row,date:row.asOf})),[],{},{
   coordinateMode:'ordered',coordinateLabel:'판단 기록',
   description:'위험점수는 0~100점 축에 고정됩니다. 점수가 없는 기록은 채우지 않습니다.',
   renderChart(surface,recent){
    surface.replaceChildren();surface.classList.add('regime-chart');
    if(!recent.some(r=>r.riskScore!==null)){surface.textContent='표시 구간의 입력 위험점수 없음';return;}
    const a=Date.parse(recent[0].asOf),b=Date.parse(recent.at(-1).asOf),x=t=>a===b?180:38+296*(Date.parse(t)-a)/(b-a),y=v=>148-1.2*v;
    const graph=svg('svg',{viewBox:'0 0 350 178',role:'img','aria-label':'입력 위험점수 관측점, 0~100 고정축'});
    for(const v of [0,25,50,75,100])graph.append(svg('line',{x1:38,x2:334,y1:y(v),y2:y(v),stroke:'#35425c'}),svg('text',{x:31,y:y(v)+3,'text-anchor':'end',fill:'#bac8df','font-size':10},v));
    for(const item of recent){if(item.riskScore===null)continue;const dot=svg('circle',{cx:x(item.asOf),cy:y(item.riskScore),r:3.8,fill:'#80b6ff','data-regime-score':item.id});dot.append(svg('title',{},item.asOf+' · '+fmt(item.riskScore)+'점 (입력 판단)'));graph.append(dot);}
    graph.append(svg('text',{x:38,y:165,fill:'#bac8df','font-size':10},recent[0].asOf.slice(0,10)));if(a!==b)graph.append(svg('text',{x:334,y:165,'text-anchor':'end',fill:'#bac8df','font-size':10},recent.at(-1).asOf.slice(0,10)));
    surface.append(graph);
   }
  });

  add(root,'p','점: 입력 연구판단 위험점수 (0~100 고정축). 중간 미관측 시점의 값이나 실제 위험도를 의미하지 않습니다.');
 }else add(root,'p','표시할 입력 위험점수 없음');
 const history=add(root,'details','');add(history,'summary','최근 2년 입력 판단 기록');
 const hist=add(history,'div','');hist.className='regime-scroll';
 const ht=add(hist,'table',''),hh=add(add(ht,'thead',''),'tr','');for(const v of ['기록일','입력 국면','입력 위험점수'])add(hh,'th',v);
 const hb=add(ht,'tbody','');for(const rec of r.records.filter(x=>Date.parse(x.asOf)>=start.getTime()).reverse()){const tr=add(hb,'tr','');for(const v of [rec.asOf,REGIME_LABELS[rec.candidate]??'미확인',fmt(rec.riskScore)])add(tr,'td',v);}
 mountRegimeArchive(root,records,r.asOf);
 setCycleSource(r);selectOutlookSource(r);
 }catch(e){root.replaceChildren();drawConcept(conceptDetail,buildRegimeConcept());$('rgStatus').textContent='검토 보류: '+e.message;}
}
function updateMethods(){const methods=[...new Set(records.filter(r=>r.ticker===$('rgTicker').value).map(r=>r.methodVersion))].sort();$('rgMethod').replaceChildren(new Option('판단 방법 선택',''),...methods.map(m=>new Option(m,m)));if(methods.length===1)$('rgMethod').value=methods[0];render();}
function clear(){++epoch;records=[];$('rgFile').value='';updateMethods();}
$('rgConsent').onchange=()=>{if(!$('rgConsent').checked)clear();$('rgFile').disabled=!$('rgConsent').checked;};
$('rgClear').onclick=()=>{$('rgConsent').checked=false;$('rgFile').disabled=true;clear();};
$('rgFile').onchange=async()=>{const token=++epoch;records=[];updateMethods();try{const f=$('rgFile').files[0];if(!f||f.size>2000000||!$('rgConsent').checked)throw Error('자료 이용조건·파일 크기 확인');const raw=JSON.parse(await f.text());if(token!==epoch||!$('rgConsent').checked)return;records=readRegimePacket(raw,{consent:true});updateMethods();}catch(e){if(token===epoch)$('rgStatus').textContent='등록 보류: '+e.message;}};
$('rgTicker').onchange=updateMethods;$('rgMethod').onchange=render;subscribeLongResearchPriceContext(render);render();

import {extendRegimeArchive,riskDirectionRuns,regimeGapSensitivity,regimeRunReview} from '../analysis/phase2-regime-review.mjs';
function mountGapSensitivity(root,r,rateText){
 const box=add(root,'details','');box.id='rgGapReview';
 add(box,'summary','관측 공백을 제외한 위험 속도와 국면 후보 비교');
 add(box,'p','입력한 일수보다 먼 두 판단은 연결하지 않습니다. 전체 이력의 원래 결과는 유지합니다. 실제 국면 지속이나 전환을 확정하지 않습니다.');
 const input=add(add(box,'label','허용할 최대 관측 간격(일) '),'input','');
 input.type='number';input.min='1';input.step='1';input.id='rgGapDays';
 const out=add(box,'div','');out.id='rgGapOutput';out.setAttribute('aria-live','polite');
 const days=v=>v===null?'미확인':fmt(v)+'일';
 input.oninput=()=>{
  out.replaceChildren();
  if(!input.validity.valid||!Number.isSafeInteger(input.valueAsNumber)){
   add(out,'p','1일 이상의 정수를 입력하세요.');return;
  }
  const x=regimeGapSensitivity(r,input.valueAsNumber);
  renderRiskRuns(out,riskDirectionRuns(r,input.valueAsNumber),rateText);
  renderRegimeRuns(out,regimeRunReview(r,input.valueAsNumber),rateText);
  add(out,'p','전체 인접 구간 중 간격 초과 '+x.breaks+'건 · 그중 후보 변경 '+x.excludedChanges+'건 · 간격 이내 후보 누락 '+x.missing+'건');
  add(out,'p','비교 가능한 후보 '+x.comparable+'쌍 · 변경 '+x.changed+'건');
  add(out,'p','마지막 관측 이후 '+days(x.latestAgeDays)+(x.stale?' · 기준시각까지 간격 초과 · 최근 관측 당시만 표시':''));
  add(out,'p','마지막 구간 판단 '+x.trailingCount+'회 · 동일 후보 '+days(x.candidateDays)+' · 동일 방향 '+days(x.directionDays));
  add(out,'p','최근 속도 '+rateText(x.rate)+' · 속도 차이 '+rateText(x.rateChange)+' · 직전 후보 대비 '+(x.transition===null?'미확인':x.transition?'변경':'유지'));
  const pace=add(out,'p','동일 후보 안의 최근 속도 '+rateText(x.withinRate)+' · 가속도 '+(x.withinAcceleration===null?'미확인':fmt(x.withinAcceleration)+'점/일²'));
  pace.dataset.regimeWithin='true';
  if(x.transition)add(out,'p','후보 변경 구간 속도 '+rateText(x.transitionRate)+' · 이전 후보와 현재 후보 사이의 변화입니다.');
  add(out,'p','같은 후보의 연속 판단 두 건으로 속도를, 세 건으로 가속도를 계산합니다. 관측 간격이 다르면 두 구간의 중간 시각 차이를 사용합니다.');

  const check=add(out,'button','같은 간격으로 새 발표 전후 비교');check.type='button';check.id='rgGapApply';
  const summary=add(out,'div','');summary.id='rgGapUpdates';
  check.onclick=()=>{
   summary.replaceChildren();
   renderJointReleases(summary,r,x.maxDays);
   renderUpdateContrast(summary,r,x.maxDays);
   renderTransitionLeads(summary,r,x.maxDays);
   const groups=compareRegimeUpdates(r,x.maxDays).filter(g=>g.eligible);
   if(!groups.length){add(summary,'p','비교할 새 발표가 없습니다.');return;}
   add(summary,'p','새 발표를 기록한 판단과 직전·직후 판단 사이를 확인합니다. 양쪽 모두 길면 직전 공백으로 한 번만 제외합니다. 후속 판단을 건너뛰지 않습니다.');
   for(const g of groups){
    add(summary,'h4',g.label+' · 새 발표 '+g.eligible+'건');
    for(const b of g.directions){
     add(summary,'p',labels[b.direction]+' · 후보 변경 '+b.changed+'건 / 비교 가능 '+b.comparable+'건 · 후보 누락 '+b.unknown+'건 · 후속 대기 '+b.pending+'건');
     renderReleasePaths(summary,b,g.id);
     add(summary,'p','직전 공백 '+b.beforeGap+'건 · 직후 공백 '+b.afterGap+'건 · 공백으로 제외된 후보 변경 '+b.skippedChanges+'건');
    }
   }
  };
 };
}

function renderCaseSamples(root,samples){
 add(root,'h4','기간 중복을 뺀 사례와 지표 방향');
 add(root,'p','가격 경로의 평균 절대 차이가 작은 순으로, 동률이면 이른 사례부터 남깁니다. 사례일을 포함해 기간이 겹치면 제외합니다. 같은 지표의 관측 구간 중복도 따로 뺍니다.');
 add(root,'p','현재 판단 하나와 여러 과거 사례의 비교입니다. 관측 길이별 결과를 합산하거나 발생 확률로 해석하지 않습니다.');
 for(const s of samples){
  const box=add(root,'details','');box.dataset.regimeSample=s.window;
  add(box,'summary',s.window+'개 관측 · 채택 '+s.kept.length+'건 · 제외 '+s.excluded.length+'건');
  for(const x of s.kept)add(box,'p',x.date+' · 평균 절대 차이 '+fmt(x.gap)+'점');
  for(const x of s.excluded)add(box,'p',x.date+' · '+(x.withDate?x.withDate+' 사례와 중첩':x.reason==='current'?'선택 판단 구간과 중첩':'가격 관측 부족 또는 공백'));
  if(!s.indicators.length)add(box,'p','비교할 지표 방향 없음');
  for(const g of s.indicators){
   add(box,'p',g.domain+' · '+g.label+' · 방향 일치 '+g.same+'/'+g.used.length+'건 · 지표 기간 중복 '+g.duplicates.length+'건');
   for(const x of g.duplicates)add(box,'p',x.date+' 지표 제외 · '+x.withDate+' 사례와 관측 기간 중첩');
  }
 }
}

function renderJointReleases(root,review,limit){
 const {summary:s,groups,rows,sequences}=compareJointReleases(review,limit);
 const box=add(root,'details','');box.dataset.jointReleases='true';
 add(box,'summary','기업 실적과 기관 전망 동시 갱신 · 비교 대상 '+s.paired+'건');
 add(box,'p','직전 판단 이후 새로 가용해진 두 발표를 한 판단으로 셉니다. 입력 출처명이 달라도 독립성을 보장하지 않습니다.');
 add(box,'p','실적만 '+s.earningsOnly+'건 · 기관만 '+s.institutionOnly+'건 · 양쪽 새 발표 없음 '+s.neither+'건');
 add(box,'p','동일 발표 제외 '+s.shared+'건 · 같은 출처의 별도 발표 제외 '+s.sameSource+'건 · 직전 공백 '+s.beforeGap+'건 · 직후 공백 '+s.afterGap+'건');
 if(!rows.length)return;
 const relation={same:'방향 일치',different:'방향 다름',mixed:'혼재 포함'};
 for(const g of groups)add(box,'p',relation[g.relation]+' · 다음 후보 변경 '+g.changed+'건 / 비교 가능 '+g.comparable+'건 · 후보 누락 '+g.unknown+'건 · 후속 대기 '+g.pending+'건');
 const order={'earnings-first':'실적 먼저','institution-first':'기관 전망 먼저',together:'같은 시각'};
 const phase={stable:'후보 유지','already-changed':'이미 변경',unknown:'직전 또는 현재 후보 미확인'};
 add(box,'p','두 발표가 모두 가용해진 뒤에도 직전 국면 후보가 유지된 사례만 다음 판단과 비교합니다. 가용 순서는 실제 전환 원인을 뜻하지 않습니다.');
 for(const x of sequences.filter(g=>g.n)){
  const text=order[x.order]+' · 후보 유지 후 변경 '+x.changed+' / 비교 '+x.comparable+'건 · 이미 변경 '+x.alreadyChanged+'건 · 미확인 '+x.unknown+'건 · 유지 후 대기 '+x.pending+'건';
  add(box,'p',text).dataset.jointOrder=x.order;
 }
 const detail=add(box,'details','');add(detail,'summary','판단별 입력 근거와 후속 상태');
 for(const x of rows){
  add(detail,'p',x.asOf+' · 두 발표 가용 '+x.ready+' · 실적 '+labels[x.earnings]+' · 기관 '+labels[x.institution]+' · '+(x.followup??'')+' '+({changed:'후보 변경',same:'유지',unknown:'후보 누락',pending:'후속 대기'})[x.outcome]);
  add(detail,'p',order[x.order]+' · 가용 간격 '+fmt(x.separationHours)+'시간 · 양쪽 가용 후 판단까지 '+fmt(x.readyToAssessmentHours)+'시간 · '+phase[x.phase]);
  add(detail,'p',[x.prior,x.current,x.next].map(k=>REGIME_LABELS[k]??'미확인').join(' → ')+(x.followupDays===null?' · 후속 대기':' · 다음 판단까지 '+fmt(x.followupDays)+'일'));
 }
}

function mountAgeCheck(root,h){
 const box=add(root,'details','');box.id='rgAgeReview';
 add(box,'summary','발표 후 경과일에 따른 근거 비교');
 add(box,'p','선택한 판단 시각을 기준으로 24시간을 하루로 계산합니다. 가용시각이 늦어도 발표일은 바뀌지 않습니다. 원래 판단과 신뢰도는 변경하지 않습니다.');
 const input=add(add(box,'label','발표 후 최대 경과일 '),'input','');
 input.type='number';input.min='0';input.step='1';input.id='rgAgeLimit';
 const out=add(box,'div','');out.id='rgAgeResult';out.setAttribute('aria-live','polite');
 input.oninput=()=>{
  out.replaceChildren();
  if(!input.validity.valid||!Number.isSafeInteger(input.valueAsNumber)){
   add(out,'p','0 이상의 정수를 입력하세요.');return;
  }
  const a=regimeAgeReview(h,input.valueAsNumber);
  renderPublicationConflicts(out,a);
  const state=a.conflicting===null?'판단할 근거 없음':a.conflicting?'상충으로 불확실':'남은 입력에서 상충 미관측';
  add(out,'p','남은 근거 '+a.remaining+'/8 · 출처 '+a.sources+'곳 · 발표 '+a.publications+'개 · '+state);
  add(out,'p','발표 경과일 초과 '+(a.items.length-a.remaining)+'개 · 이 중 가용시각 기준으로만 기간 이내 '+a.late+'개');
  if(a.remaining)add(out,'p','발표별 개선 '+a.counts.improving+' · 악화 '+a.counts.worsening+' · 보합 '+a.counts.unchanged+' · 혼재 '+a.counts.mixed);
  if(a.bySource.length){
   const d=add(out,'details','');d.id='rgAgeSources';
   add(d,'summary','기간 안의 출처를 하나씩 제외한 결과');
   add(d,'p','출처명 기준으로 해당 발표를 모두 제외합니다. 상충이 보이지 않아도 정확성이나 출처 독립성을 보증하지 않습니다.');
   const effects={empty:'판단 근거 없음',persists:'상충 지속',sensitive:'이 출처 제외 시 상충 미관측',clear:'제외 전후 상충 미관측'};
   for(const x of a.bySource){
    add(d,'p',x.source+' 제외 · 남은 출처 '+x.remainingSources+'곳 · 발표 '+x.remainingPublications+'개 · 근거 '+x.remainingGrounds+'개 · '+effects[x.effect]);
   }
  }
  if(a.thresholds.length){
   const limits=add(out,'details','');limits.id='rgAgeThresholds';
   add(limits,'summary','허용 일수에 따라 포함 자료가 달라지는 지점');
   add(limits,'p','같은 판단 시각에서 허용 일수만 바꾼 비교입니다. 선택한 한도 밖의 발표는 원래 결과에 반영하지 않습니다.');
   for(const x of a.thresholds)add(limits,'p',x.days+'일 허용 · 근거 '+x.grounds+'개 · 출처 '+x.sources+'곳 · 발표 '+x.publications+'개 · '+(x.conflicting?'상충':'상충 미관측'));
  }
  for(const x of a.items){
   const name=REGIME_GROUNDS.find(g=>g.id===x.ground).label;
   add(out,'p',name+' · '+(x.excluded?'제외':'포함')+' · 발표 후 '+fmt(x.age)+'일 · 가용 후 '+fmt(x.sinceAvailable)+'일 · 발표에서 가용까지 '+fmt(x.delay)+'일');
  }
 };
}

const scopeLabel={missing:'근거 없음',conflict:'상충 또는 혼재',single:'단일 출처 · 상충 미관측',multiple:'복수 출처 · 상충 미관측'};
function renderEvidenceOutcomes(root,groups,n){
 for(const g of groups){
  const row=add(root,'p',n+'관측 · '+scopeLabel[g.status]+' · 하락 '+g.negative+' / '+g.count+'건 · 변화율 중앙값 '+fmt(g.median)+'% · 가장 큰 낙폭 '+fmt(g.worst)+'%');
  row.dataset.outcomeEvidence=g.status;
 }
}
function describeRecovery(p){
 const r=p.recovery;
 if(r.status==='no-decline')return '낙폭 없음';
 const start='고점 '+r.peak+' → 저점 '+p.bottom+' ('+r.declineSteps+'관측)';
 if(r.status==='recovered')return start+' → '+r.recoveredAt+' 고점 회복 (저점 후 '+r.steps+'관측)';
 return start+(r.followed?' · 저점 후 '+r.followed+'관측까지 미회복':' · 저점 이후 관측 없음');
}
function renderMatchedOutcomes(root,x,inspect){
 const box=add(root,'details','');box.id='rgMatchedOutcomes';
 add(box,'summary','동일 판단의 5·20·60관측 비교 · '+x.count+' / '+x.total+'건');
 add(box,'p','60개 후속 관측이 완전하고 서로 겹치지 않는 판단만 남깁니다. 같은 시작 종가를 기준으로 세 기간의 변화율을 비교합니다. 제외 사유는 60관측 집계와 같습니다.');
 if(!x.count){add(box,'p','세 기간을 함께 비교할 판단 기록이 없습니다.');return;}
 add(box,'p','부호 반전은 앞선 기간과 비교해 누적 변화율이 양수에서 음수로 또는 음수에서 양수로 바뀐 건수입니다. 0은 제외합니다. 국면 판단의 적중률은 산출하지 않습니다.');
 for(const g of x.paired){
  add(box,'h4',REGIME_LABELS[g.candidate]+' · 공통 '+g.count+'건');
  for(const p of g.periods)add(box,'p',p.n+'관측 · 변화율 중앙값 '+fmt(p.median)+'% · 가장 큰 낙폭 '+fmt(p.worst)+'%'+(p.reversals===null?'':' · 부호 반전 '+p.reversals+'건'));
  const paths=add(box,'details','');
  add(paths,'summary','5·20·60관측 방향별 사례와 고점 회복');
  add(paths,'p','방향은 시작 종가 대비 누적 변화입니다. 기간마다 최대 낙폭이 처음 나타난 저점을 찾고, 그 전 고점 이상으로 처음 돌아온 날을 표시합니다. 기간 밖의 가격은 사용하지 않습니다.');
  const byId=new Map(g.samples.map(s=>[s.id,s]));
  for(const path of g.paths){
   const group=add(paths,'details','');
   add(group,'summary',path.signs.map(v=>v>0?'상승':v<0?'하락':'보합').join(' → ')+' · '+path.ids.length+'건');
   group.ontoggle=()=>{
    if(!group.open||group.dataset.ready)return;
    for(const id of path.ids){
     const s=byId.get(id);
     const item=add(group,'section','');
     add(item,'h5',s.asOf+' 판단 · 시작 '+s.start);
     for(const p of s.periods){
      add(item,'p',p.n+'관측 · '+p.end+' · 변화율 '+fmt(p.change)+'% · 최대 낙폭 '+fmt(p.drawdown)+'%');
      add(item,'p',describeRecovery(p));
     }
     const button=add(item,'button','이 판단의 당시 근거 보기');
     button.type='button';
     button.onclick=()=>inspect(id);
    }
    group.dataset.ready='true';
   };
  }
  const detail=add(box,'details','');add(detail,'summary','판단 시각별 관측값');
  add(detail,'p','동일한 판단 표본을 당시 입력 근거로 구분합니다. 출처 수가 독립성이나 신뢰도를 뜻하지 않습니다.');
  for(const p of g.periods)renderEvidenceOutcomes(detail,p.byEvidence,p.n);
  for(const s of g.samples)add(detail,'p',scopeLabel[s.scope.status]+' · '+s.asOf+' 판단 · 시작 '+s.start+' · '+s.periods.map(p=>p.end+' '+fmt(p.change)+'%').join(' → '));
 }
}

function renderRegimeRuns(out,x,rateText){
 const root=add(out,'section','');root.id='rgRuns';
 if(!x){add(root,'p','최근 국면 후보 미확인');return;}
 const c=x.current;
 add(root,'h4',REGIME_LABELS[x.candidate]+' 후보의 과거 관측 구간 비교');
 add(root,'p','최근 구간 '+c.count+'회 · 관측 폭 '+fmt(c.span)+'일 · '+(c.entered?'직전 다른 후보 확인':'진입 경계 미확인')+' · 구간 평균 '+rateText(c.rate));
 add(root,'p','앞뒤에 다른 후보가 관측된 과거 구간 '+x.history.length+'건 · 경계 미확인 제외 '+x.excluded+'건 · 관측 폭 중앙값 '+(x.medianDays===null?'미확인':fmt(x.medianDays)+'일'));
 add(root,'p','관측 폭은 첫 기록부터 마지막 기록까지이며 실제 지속기간이나 남은 기간을 뜻하지 않습니다.');
 add(root,'p','진입 후 같은 경과일의 위험점수 속도 비교 '+x.matched.length+'건 · 과거 중앙값 '+rateText(x.medianRate)+' · 최근과의 차이(최근 − 과거) '+rateText(x.medianRate===null?null:c.rate-x.medianRate));
 add(root,'p','진입 경계와 동일한 경과 시점의 기록이 있고 그 사이 점수 누락이 없는 경우만 속도를 비교합니다. 양수는 위험점수 상승, 음수는 하락입니다.');
 if(!x.history.length)return;
 const detail=add(root,'details','');add(detail,'summary','기간별 관측 폭과 같은 경과일의 속도');
 const pairs=new Map(x.matched.map(m=>[m.from,m]));
 for(const h of x.history){
  const m=pairs.get(h.from);
  add(detail,'p',h.from+' ~ '+h.to+' · '+fmt(h.span)+'일 · '+(m?m.to+'까지 '+rateText(m.rate):'속도 비교 보류'));
 }
}

function renderReleasePaths(root,bucket,ground){
 if(!bucket.paths?.length)return;
 const box=add(root,'details','');box.dataset.releasePaths=ground;
 const paths=bucket.paths.filter(p=>p.phase==='stable');
 const count=a=>a.reduce((n,p)=>n+p.count,0);
 const changed=count(paths.filter(p=>p.start!==p.next));
 add(box,'summary','발표 반영 시 후보 유지 후 다음 판단에서 변경 '+changed+'건 / 비교 가능 '+count(paths)+'건');
 add(box,'p','직전부터 후보가 유지된 경우만 위 분모에 포함합니다. 기간은 발표를 반영한 판단부터 바로 다음 판단까지입니다. 실제 전환 시점이나 인과관계는 확인되지 않았습니다.');
 for(const [key,title] of [['stable','직전과 동일'],['already-changed','발표 반영 시 이미 변경'],['unknown','직전 후보 미확인']]){
  const group=bucket.paths.filter(p=>p.phase===key);
  if(!group.length)continue;
  add(box,'h5',title+' · '+count(group)+'건');
  for(const p of group){
   const span=fmt(p.minDays)+(p.minDays===p.maxDays?'':' ~ '+fmt(p.maxDays));
   add(box,'p',REGIME_LABELS[p.start]+' → '+REGIME_LABELS[p.next]+' · '+p.count+'건 · 판단 간격 '+span+'일');
  }
 }
}

function renderPublicationConflicts(root,a){
 if(!a.remaining)return;
 const {releases,pairs}=a.conflicts;
 const box=add(root,'details','');box.id='rgPublicationConflicts';
 const same=pairs.filter(x=>x.sameSource).length;
 add(box,'summary','발표 안에서 방향 불일치 '+releases.filter(x=>x.disagreement).length+'건 · 발표 간 개선·악화 대립 '+pairs.length+'쌍');
 add(box,'p','같은 출처의 다른 발표 '+same+'쌍 · 다른 출처 '+(pairs.length-same)+'쌍. 한 발표는 여러 쌍에 속할 수 있습니다. 쌍 수를 독립 표본 수나 신뢰도로 사용하지 않습니다.');
 for(const [i,x] of releases.entries()){
  add(box,'h5','발표 '+(i+1)+' · '+x.source+' · '+x.publishedAt);
  add(box,'p',x.fields.map(e=>REGIME_GROUNDS.find(g=>g.id===e.ground).label+' '+labels[e.direction]).join(' · '));
  if(x.direction==='mixed')add(box,'p',(x.disagreement?'한 발표에서 근거별 방향이 다름':'입력 자체가 상충')+' · 발표 간 방향 비교 제외');
 }
 for(const p of pairs)add(box,'p','발표 '+(p.i+1)+' ↔ 발표 '+(p.j+1)+' · '+(p.sameSource?'같은 출처':'다른 출처'));
}

function renderRiskRuns(out,x,rateText){
 const root=add(out,'section','');root.id='rgRiskRuns';
 add(root,'h4','위험점수 변화 방향과 속도');
 const describe=r=>fmt(r.start)+' → '+fmt(r.end)+'점 · '+labels[r.trend]+' · '+fmt(r.days)+'일 · '+rateText(r.rate);
 add(root,'p',x.current?'마지막 관측까지 같은 방향 '+describe(x.current):'마지막 관측의 방향 비교 보류');
 add(root,'p','간격 초과 '+x.gaps+'쌍 · 간격 이내 점수 누락 '+x.missing+'쌍 제외. 평균 속도는 점수 차이를 경과일로 나눕니다.');
 function list(title,rows){
  const d=add(root,'details','');add(d,'summary',title+' '+rows.length+'건');
  const body=add(d,'div',''),more=add(d,'button','다음 20건');more.type='button';
  let i=rows.length;
  function page(){
   const stop=Math.max(0,i-20);
   while(i>stop){
    const r=rows[--i];
    add(body,'p',r.from+' ~ '+r.to+' · '+describe(r));
   }
   more.hidden=!i;
  }
  d.ontoggle=()=>{if(d.open&&i===rows.length)page();};
  more.onclick=page;
 }
 if(x.score!==null){
  const counts=['improving','worsening','unchanged'].map(k=>labels[k]+' '+x.arrivals.filter(r=>r.trend===k).length+'건');
  add(root,'p','마지막 입력과 같은 '+fmt(x.score)+'점에서 끝난 인접 구간 · '+counts.join(' · '));
  if(x.arrivals.length)list('같은 점수에 도달한 경로',x.arrivals);
 }
 if(x.runs.length)list('방향별 관측 구간',x.runs);
}

function mountRegimeArchive(root,rows,asOf){
 const box=add(root,'details','');box.id='rgArchive';
 add(box,'summary','최초 판단 보존 · 로컬 이력 파일 저장');
 add(box,'p','선택한 화면 범위와 관계없이 입력 파일 전체 '+rows.length+'건(다른 지수·방법 및 근거 메모 포함)을 저장합니다. 이전 파일은 따로 보관하세요. 실제 작성 시점이나 원본의 진위는 확인할 수 없습니다.');
 const consent=add(add(box,'label','전체 파일의 이용조건과 로컬 저장 범위 확인 '),'input','');
 consent.type='checkbox';consent.id='rgArchiveConsent';
 const initial=add(box,'button','현재 파일만 새 사본으로 저장');initial.type='button';
 const file=add(add(box,'label','이어 쓸 이전 이력 JSON '),'input','');
 file.id='rgArchiveFile';file.type='file';file.accept='.json,application/json';
 const output=add(box,'div','');output.setAttribute('role','status');
 const save=add(box,'button','이전 기록을 보존한 합본 저장');save.id='rgArchiveSave';save.type='button';
 const current={format:'INVESTLAB_REGIME_LOCAL_V1',records:rows};
 let token=0,packet=null;
 function reset(){
  token++;output.replaceChildren();packet=null;save.disabled=true;
  initial.disabled=file.disabled=!consent.checked;
 }
 consent.onchange=()=>{file.value='';reset();};reset();
 function download(data){
  if(!data||!box.isConnected||!consent.checked||!$('rgConsent').checked)return;
  const link=document.createElement('a');
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  link.href=url;link.download='regime-history-'+Date.now()+'.json';
  link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 }
 initial.onclick=()=>{
  try{
   const empty={format:current.format,records:[]};
   download(extendRegimeArchive(empty,current,{consent:consent.checked,asOf}).packet);
  }catch(e){reset();output.textContent=e.message;}
 };
 save.onclick=()=>download(packet);
 file.onchange=async()=>{
  reset();const n=token,f=file.files[0];
  initial.disabled=true;
  try{
   if(!f||f.size>2000000||!consent.checked)throw Error('이전 파일과 용량을 확인하세요.');
   const text=await f.text();
   if(n!==token||!box.isConnected)return;
   const result=extendRegimeArchive(JSON.parse(text),current,{consent:consent.checked,asOf});
   const {priorCount,identical,added,conflicts}=result;
   if(!priorCount)throw Error('이전 이력에 기록이 없습니다.');
   if(conflicts.length){
    add(output,'p','합본 저장 보류 · 충돌 '+conflicts.length+'건');
    for(const c of conflicts)add(output,'p',c.asOf+' · '+c.id+' · '+c.fields.join(', '));
    return;
   }
   packet=result.packet;
   add(output,'p','이전 '+priorCount+'건 보존 · 동일 '+identical+'건 · 추가 '+added+'건 · 합계 '+packet.records.length+'건');
   save.disabled=false;
  }catch(e){if(n===token)output.textContent=e instanceof SyntaxError?'JSON 형식 확인 필요':e.message;}
 };
}


function renderPublicationTrail(root,history){
 const groups=regimePublicationTrail(history);
 const box=add(root,'details','');
 add(box,'summary','같은 발표를 다시 사용한 이력 · '+groups.filter(g=>g.uses>1).length+'/'+groups.length+'개');
 add(box,'p','선택한 판단까지 출처명과 발표 시각이 같은 자료를 묶었습니다. 한 판단에서 여러 항목에 사용해도 한 번만 셉니다.');
 for(const g of groups){
  add(box,'h4',g.source+' · 발표 '+g.publishedAt);
  add(box,'p','총 '+g.uses+'회 · 처음 사용 '+g.first+(g.lastPrior?' · 직전 사용 '+g.lastPrior:''));
  for(const f of g.fields){
   const label=REGIME_GROUNDS.find(x=>x.id===f.ground).label;
   add(box,'p',label+' · '+(f.prior?f.prior.asOf+' '+labels[f.prior.direction]+' → ':'처음 사용 · ')+labels[f.direction]
    +' · 누적 해석 방향 변경 '+f.changes+'회 · 가용 시각 변경 '+f.availabilityChanges+'회');
  }
 }
 add(box,'p','입력 이력의 차이만 표시합니다. 원자료 정정 여부와 출처 독립성은 미확인입니다.');
}

function renderUpdateContrast(root,review,limit){
 const box=add(root,'details','');
 add(box,'summary','새 발표와 기존 근거 유지 후 후보 변화');
 add(box,'p','직전과 현재 후보가 같을 때 항목·출처명·현재 후보·근거 방향별로 다음 판단의 후보 변경 횟수를 비교합니다. 기존 근거는 발표·방향·가용 시각·메모가 모두 같은 경우입니다.');
 const label=add(box,'label','');
 const toggle=add(label,'input','');
 toggle.type='checkbox';
 label.append(' 직전 간격과 후속 간격이 각각 같은 사례끼리 비교');
 const output=add(box,'div','');
 output.setAttribute('aria-live','polite');
 function draw(){
  const {paired,unpaired,excluded:x}=regimeUpdateContrast(review,limit,{matchIntervals:toggle.checked});
  output.replaceChildren();
  add(output,'p','비교 가능 '+paired.length+'개 조합');
  add(output,'p','제외한 판단 중 간격 초과 '+x.gap+'건 · 후보 누락 '+x.unknown+'건 · 이미 전환 '+x.transition+'건 · 후속 대기 '+x.pending+'건');
  add(output,'p','한쪽만 있는 조합 '+unpaired+'개 · 관측 간격과 표본 수가 다를 수 있으며 선행성은 미검증입니다.');
  const describe=b=>b.changed+'/'+b.total+'회 변경 · 다음 판단까지 평균 '+fmt(b.days/b.total)+'일';
  for(const g of paired){
   add(output,'h4',g.label+' · '+g.source+' · '+REGIME_LABELS[g.candidate]+' · '+labels[g.direction]);
   if(g.intervals)add(output,'p','직전 간격 '+fmt(g.intervals[0])+'일 · 후속 간격 '+fmt(g.intervals[1])+'일');
   add(output,'p','새 발표 후 '+describe(g.updated));
   add(output,'p','기존 근거 유지 후 '+describe(g.retained));
  }
 }
 toggle.onchange=draw;
 draw();
}

function renderOmittedOutcomes(root,horizon,inspect){
 if(!horizon.omitted.length)return;
 const reasons={unknown:'후보 없음',missing:'시작 종가 부족',gap:'중간 공백',pending:'기간 부족',overlap:'기간 중복'};
 const box=add(root,'details','');
 add(box,'summary',horizon.n+'관측 집계에서 제외된 판단 '+horizon.omitted.length+'건');
 const filter=add(box,'select','');
 filter.setAttribute('aria-label',horizon.n+'관측 제외 사유');
 filter.append(new Option('모든 제외 사유',''));
 for(const [key,count] of Object.entries(horizon.excluded)){
  if(count)filter.append(new Option(reasons[key]+' '+count+'건',key));
 }
 const list=add(box,'div','');
 const more=add(box,'button','더 보기');
 more.type='button';
 function reset(){
  list.replaceChildren();
  const rows=horizon.omitted.filter(r=>!filter.value||filter.value===r.reason);
  let index=0;
  function append(){
   const stop=Math.min(index+10,rows.length);
   for(;index<stop;index++){
    const r=rows[index],item=add(list,'section','');
    add(item,'h5',r.asOf+' · '+reasons[r.reason]);
    if(r.start)add(item,'p','시작 '+r.start+(r.end?' ~ '+r.end:''));
    const button=add(item,'button','제외된 판단 보기');
    button.type='button';
    button.onclick=()=>inspect(r.id);
    if(r.overlaps){
     const prior=r.overlaps;
     add(item,'p','먼저 포함된 판단 '+prior.asOf+' · '+prior.start+' ~ '+prior.end);
     const link=add(item,'button','먼저 포함된 판단 보기');
     link.type='button';
     link.onclick=()=>inspect(prior.id);
    }
   }
   more.hidden=index>=rows.length;
   more.textContent='더 보기 · 남은 '+(rows.length-index)+'건';
  }
  more.onclick=append;
  append();
 }
 filter.onchange=reset;
 box.ontoggle=()=>{if(box.open&&!list.childElementCount)reset();};
}

function renderTransitionLeads(root,review,limit){
 const r=regimeTransitionLeads(review,limit);
 const box=add(root,'details','');box.id='rgTransitionLeads';box.style.overflowWrap='anywhere';
 add(box,'summary','국면 후보가 바뀌기 전에 확인한 발표 · 변경 '+r.changes.length+'건');
 add(box,'p','변경 전 새 발표를 확인한 경우 '+r.withLeads+'건 · 판단 누락 또는 간격 초과 '+r.skipped+'구간');
 add(box,'p','연결 중단된 발표 '+r.interrupted+'건 · 다음 전환 미관측 발표 '+r.waiting+'건');
 add(box,'p','직전과 같은 국면 후보를 유지한 판단에서 처음 확인된 새 발표만 연결합니다. 변경 당일 판단에 새로 들어온 자료는 제외합니다. 실제 전환 시각이나 인과관계는 확인되지 않았습니다.');
 const items=add(box,'div',''),more=add(box,'button','이전 변경 10건 더 보기');
 more.type='button';
 let i=r.changes.length;
 function show(){
  const end=Math.max(i-10,0);
  while(i>end){
   const x=r.changes[--i],item=add(items,'details','');
   add(item,'summary',REGIME_LABELS[x.from]+' → '+REGIME_LABELS[x.to]+' · '+x.asOf+' · 선행 발표 후보 '+x.leads.length+'건');
   add(item,'p','직전 판단 '+x.lastPrior+' · 변경 확인 '+x.asOf);
   if(!x.leads.length)add(item,'p','연결 가능한 발표가 없습니다. 선행 신호가 없었다는 뜻은 아닙니다.');
   for(const l of x.leads){
    const row=add(item,'section','');
    add(row,'h4',l.source+' · 발표 '+l.publishedAt);
    add(row,'p',l.grounds.map(g=>g.label+' '+labels[g.direction]).join(' · '));
    add(row,'p','입력 가용시각 '+l.availableAt+' · 판단에 반영 '+l.asOf);
    add(row,'p','변경 확인까지 가용시각 기준 '+fmt(l.availableDays)+'일 · 판단 시각 기준 '+fmt(l.assessmentDays)+'일 · 후속 판단 '+l.checks+'회');
   }
  }
  more.hidden=i===0;
 }
 more.onclick=show;show();
}

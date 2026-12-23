import {researchIndexLabel} from './phase2-research-display.mjs';
import {extendPatternObservations,waveAlternatives,reviewPatternClaims,appendPatternClaims,TOP_PATTERNS} from '../analysis/phase2-pattern-claims.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
const labels={target:'목표 먼저 도달',invalidated:'폐기조건 먼저 도달',neither:'두 조건 미충족',incomplete:'관측기간 부족','missing-points':'기준/판독점 미확보'};
const name=x=>x.kind==='top'?TOP_PATTERNS.find(p=>p[0]===x.pattern)[1]:x.kind==='wave'?'파동 '+x.stage+' 해석':'기타 대안';
let epoch=0,packet=null,busy=false;
const LIMIT=4000000;
function sync(){const enabled=$('pclConsent').checked&&!busy;$('pclFile').disabled=!enabled||packet!==null;$('pclFollowFile').disabled=$('pclAppendFile').disabled=!enabled||packet===null;$('pclExport').disabled=!enabled||packet===null;}
function clear(){++epoch;packet=null;busy=false;$('pclFile').value='';$('pclAppendFile').value='';$('pclFollowFile').value='';$('pclOutput').replaceChildren();$('pclStatus').textContent='자료 미연결';sync();}
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const x of headers)add(h,'th',x);return add(t,'tbody');}
function row(t,a){const tr=add(t,'tr');for(const x of a)add(tr,'td',String(x));}
function draw(r){const root=$('pclOutput');root.replaceChildren();add(root,'p','동시 비교 '+r.claims.length+'개 · 해석 자동 선택 없음');add(root,'p',researchIndexLabel(r.ticker)+' · 기준 '+r.cutoff+' · 기준 종가 '+r.anchorDate+' / '+fmt(r.anchorClose)+' · '+r.horizon+' 후속 관측점');
 const source=add(root,'a','입력 종가 출처 (미검증)');source.href=r.priceSource;source.target='_blank';source.rel='noopener noreferrer';source.referrerPolicy='no-referrer';
 const t=table(root,['해석 후보','판독','목표 %','폐기 %','결과','목표일','폐기일','확보 관측점','기간수익률 %','MDD %']);for(const c of r.claims)row(t,[c.id,name(c),fmt(c.targetPct),fmt(c.invalidatePct),labels[c.status],c.targetDate??'—',c.invalidateDate??'—',c.observed,fmt(c.returnPct),fmt(c.maxDrawdownPct)]);
 drawWavePairs(root,r);
 for(const c of r.claims){const d=add(root,'details');add(d,'summary',c.id+' · '+name(c)+' · '+(c.origin==='external'?'외부 주장':'연구자 해석'));add(d,'p',c.interpretation+' · 반대 근거: '+c.counterargument);add(d,'p','공개 '+c.publishedAt+' · 가용 '+c.availableAt);const a=add(d,'a','선언 출처');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';const q=table(d,['판독점','관측일','입력 종가']);for(const v of c.pivots)row(q,[v.label,v.date,fmt(v.close)]);}
 add(root,'p','목표/폐기조건 도달은 입력 종가와 선언 조건의 비교일 뿐, 패턴·파동 카운트의 타당성을 증명하지 않습니다. 복수 해석 중 자동 선택 없음.');
 $('pclStatus').textContent='로컬 후보 비교 · 원문/거래일/파동 해석 미검증 · 자동 모델 반영 없음';
}
for(const [id,label,desc] of TOP_PATTERNS){const d=add($('pclCatalog'),'details');add(d,'summary',label);add(d,'p',desc+' · 사람이 지정한 연구 후보이며 자동 검출하지 않습니다.');}
$('pclConsent').onchange=clear;$('pclClear').onclick=()=>{$('pclConsent').checked=false;clear();};
const encode=p=>JSON.stringify(p);
async function load(id,append){
 const input=$(id),f=input.files[0];input.value='';
 if(busy||!$('pclConsent').checked||append!==Boolean(packet))return;
 const n=++epoch;busy=true;sync();
 try{if(!f||!f.size||f.size>LIMIT)throw Error('파일 및 이용조건 확인');
 const raw=JSON.parse(await f.text());if(n!==epoch||!$('pclConsent').checked)return;
 const opts={consent:true,asOf:new Date().toISOString()};
 if(!append){
  $('pclOutput').replaceChildren();
  if(raw?.format==='INVESTLAB_COMPOUND_FEATURE_LOCAL_V1'){
   const {reviewCompoundFeatureContribution}=await import('../analysis/phase2-compound-feature-contribution.mjs');
   if(n!==epoch||!$('pclConsent').checked)return;
   drawFeatures(reviewCompoundFeatureContribution(raw,opts));
   return;
  }
  if(raw?.format==='INVESTLAB_TOP_PATTERN_COHORT_LOCAL_V1'){
   drawCohort(reviewTopPatternCohort(raw,opts));
   return;
  }
 }
 const update=id==='pclFollowFile'?extendPatternObservations(packet,raw,opts):null;
 const next=update?update.packet:append?appendPatternClaims(packet,raw,opts):raw,result=reviewPatternClaims(next,opts);
 if(new Blob([encode(next)]).size>LIMIT)throw Error('합친 연구자료 4MB 한도 초과');
 packet=next;draw(result);
 if(update)$('pclStatus').textContent+=' · 후속 관측 '+update.oldCount+' → '+update.newCount+' / '+packet.horizon+'개 · 기존 해석 유지';
 }catch(e){if(n===epoch)$('pclStatus').textContent=(append?'추가 보류 · 기존 해석 유지: ':'검토 보류: ')+e.message;}finally{if(n===epoch){busy=false;sync();}}
}
$('pclFollowFile').onchange=()=>load('pclFollowFile',true);
$('pclFile').onchange=()=>load('pclFile',false);$('pclAppendFile').onchange=()=>load('pclAppendFile',true);
$('pclExport').onclick=()=>{if(!packet||busy||!$('pclConsent').checked)return;const url=URL.createObjectURL(new Blob([encode(packet)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='investlab-pattern-alternatives.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('pclConsent').checked=false;clear();

import {reviewTopPatternCohort} from '../analysis/phase2-top-pattern-cohort.mjs';
const cohortHint=add($('pclCatalog'),'p','일곱 고점 패턴의 공통 표본 비교도 아래 연구 JSON에서 열 수 있습니다. INVESTLAB_TOP_PATTERN_COHORT_LOCAL_V1 형식은 비교 전용입니다.');
cohortHint.style.overflowWrap='anywhere';
const pct=x=>Number.isFinite(x)?fmt(x)+'%':'산출 불가';
const fraction=(n,d)=>d?n+'/'+d+' ('+pct(100*n/d)+')':'분모 없음';
function drawCohort(r){
 const root=$('pclOutput');
 $('pclStatus').textContent=(r.classification==='synthetic'?'모의 자료':'사용자 입력 · 미검증')+' · '+researchIndexLabel(r.ticker)+' · 계획 '+r.plannedCount+'건 중 공통 '+r.commonCount+'건 · 하락 '+r.eventCount+'건';
 add(root,'h3','일곱 고점 패턴의 공통 표본 비교');
 add(root,'p','기준 종가에서 '+r.horizonSessions+'개 관측 안에 '+r.dropPct+'% 이상 하락했는지 비교합니다. 고점은 첫 하락 기준 도달 전까지 기준일을 포함한 최고 종가입니다. 사후 관측치이며 실제 시장 고점과 다를 수 있습니다.');
 add(root,'p',(r.minimumSampleMet?'초기 표본 조건 충족':'초기 표본 조건 미달')+' · 입력자가 표시한 패턴만 사용합니다. 거래일·공개시각·계획 고정 여부와 예측력은 미검증입니다.');
 const body=table(root,['패턴','포착 / 하락','오경보 / 비하락','오경보 / 경보','미탐 / 하락','적중 시 최초~마지막 고점까지 평균 관측 수','동률 적중','하락까지 평균 관측 수']);
 for(const s of r.summaries){
  row(body,[name({kind:'top',pattern:s.pattern}),fraction(s.tp,s.tp+s.fn),fraction(s.fp,s.fp+s.tn),fraction(s.fp,s.tp+s.fp),fraction(s.fn,s.tp+s.fn),s.tp?fmt(s.meanPeakLeadSessions)+' ~ '+fmt(s.meanLastPeakLeadSessions):'적중 없음',s.tiedHits,fmt(s.meanLeadSessions)]);
 }
 const label=add(root,'label','사례를 볼 패턴 '),pick=add(label,'select'),detail=add(root,'section');
 pick.id='pclPattern';
 for(const [id,title] of TOP_PATTERNS)pick.add(new Option(title,id));
 const reasons={'pattern-input-incomplete':'패턴 자료 불충분',overlap:'기간 중복',pending:'관측 대기','baseline-unavailable':'기준가 미확보','missing-observation':'관측 누락'};
 const missing={missing:'미입력','availability-unknown':'공개시각 불명','after-cutoff':'기준시각 이후'};
 function render(){
  detail.replaceChildren();
  const s=r.summaries.find(x=>x.pattern===pick.value);
  for(const g of s.groups)add(detail,'p',(g.state?'패턴 있음':'패턴 없음')+' '+g.count+'건 · 평균 수익률 '+pct(g.meanReturnPct)+' · 평균 최대낙폭 '+pct(g.meanMaxDrawdownPct));
  const t=table(detail,['기준일','판정 또는 제외 사유','최초 고점','마지막 고점','하락 도달','수익률','최대낙폭']);
  for(const a of r.audit){
   if(a.status!=='common-included'){
    const why=a.patterns.filter(x=>x.status!=='included').map(x=>name({kind:'top',pattern:x.pattern})+' '+missing[x.status]);
    row(t,[a.anchor,[reasons[a.status]??'평가 제외',...why].join(' · '),'—','—','—','—','—']);
    continue;
   }
   const yes=a.patterns.find(x=>x.pattern===pick.value).state;
   const result=yes?(a.actualDownside?'포착':'오경보'):(a.actualDownside?'미탐':'비하락 일치');
   row(t,[a.anchor,result,a.preDropPeakDate??'—',a.lastPeakDate??'—',a.firstDownsideDate??'—',pct(a.returnPct),pct(a.maxDrawdownPct)]);
  }
 }
 pick.onchange=render;
 render();
}

function drawWavePairs(root,r){
 const pairs=waveAlternatives(r);
 if(!pairs.length)return;
 const box=add(root,'section');
 box.id='pclWavePairs';
 add(box,'h3','파동 대안별 판독과 사후 경로');
 const lookup=new Map(r.claims.map(c=>[c.id,c]));
 const label=add(box,'label','비교할 두 해석 '),pick=add(label,'select'),out=add(box,'div');
 pick.style.maxWidth='100%';
 for(const [i,p] of pairs.entries())pick.add(new Option(p.a+' ↔ '+p.b,String(i)));
 function drawPair(){
  out.replaceChildren();
  const p=pairs[pick.selectedIndex];
  const difference=p.relation==='same'?'판독일 모두 동일':p.firstDifference+'파 '+(p.relation==='extension'?'추가 판독':'최초 차이')+' · '+(p.dateA??'없음')+' / '+(p.dateB??'없음');
  add(out,'p','처음부터 일치한 판독일 '+p.shared+'개 · '+difference);
  add(out,'p',(p.opposite?'목표 방향 상반':'목표 방향 동일')+' · '+(!p.ready?'판독점 또는 기준가 부족':p.complete?'관측 기간 완료':'관측 기간 미완료'));
  const t=table(out,['해석','판독','목표 / 폐기','먼저 충족','이후 반대 조건']);
  for(const id of [p.a,p.b]){
   const c=lookup.get(id),target=c.status==='target',invalid=c.status==='invalidated';
   const first=target?c.targetDate:invalid?c.invalidateDate:null;
   const later=target?c.invalidateDate:invalid?c.targetDate:null;
   row(t,[id,name(c),fmt(c.targetPct)+'% / '+fmt(c.invalidatePct)+'%',labels[c.status]+(first?' '+first:''),later?(target?'폐기 ':'목표 ')+later:first?'관측 내 미도달':'—']);
  }
  add(out,'p','각 해석에서 정한 조건을 시간순으로 비교합니다. 나중에 반대 조건이 충족돼도 최초 결과는 유지됩니다.');
 }
 pick.onchange=drawPair;
 drawPair();
}

cohortHint.textContent+=' 복합 기여도는 INVESTLAB_COMPOUND_FEATURE_LOCAL_V1 형식을 사용합니다.';
function drawFeatures(r){
 const root=$('pclOutput');
 $('pclStatus').textContent=(r.classification==='synthetic'?'모의 자료':'사용자 입력 · 미검증')+' · '+researchIndexLabel(r.ticker)+' · 전체 계획 '+r.plannedCount+'건';
 const names={baseline:'기준','wave-pattern':'파동·패턴',ma:'이동평균선',volume:'거래량',risk:'위험분야·핵심지표',compound:'전체 결합'};
 add(root,'h3','동일 기간의 여섯 조건 비교');
 add(root,'p','위험 '+r.domainCount+'개 분야와 핵심지표 '+r.registryCount+'개를 포함합니다. 기준 대비 개선은 양수, 악화는 음수입니다. 파동과 패턴 각각의 효과나 인과관계는 확인할 수 없습니다.');
 add(root,'p','입력된 전망과 경보의 사후 비교입니다. 학습 조건, 실제 자료 공개시각과 검증 구간의 독립성은 미확인입니다.');
 const points=x=>Number.isFinite(x)?fmt(x*100):'산출 불가';
 const score=x=>Number.isFinite(x)?x.toFixed(4):'산출 불가';
 for(const s of r.summaries){
  const panel=add(root,'section');
  panel.dataset.featureSplit=s.split;
  add(panel,'h4',(s.split==='holdout'?'검증':'개발')+' 구간 · 공통 '+s.n+' / 계획 '+s.planned+'건');
  add(panel,'p','하락 '+s.eventCount+'건 · 비하락 '+s.nonEventCount+'건 · '+(s.minimumSampleMet?'초기 표본 조건 충족':'초기 표본 조건 미달'));
  if(!s.n){add(panel,'p','비교 가능한 공통 표본 없음');continue;}
  const t=table(panel,['조건','평균 절대오차 (%p)','오차 감소 (%p)','방향 일치 개선 (%p)','확률오차 감소 (Brier)','포착률 개선 (%p)','오경보율 감소 (%p)']);
  for(const v of s.results)row(t,[names[v.variant],fmt(v.mae),fmt(v.maeImprovement),points(v.directionImprovement),score(v.brierImprovement),points(v.recallChange),points(v.falsePositiveRateChange===null?null:-v.falsePositiveRateChange)]);
  const detail=add(panel,'details');
  add(detail,'summary','각 조건에 비해 전체 결합이 개선된 정도');
  const comparison=table(detail,['비교 대상','절대오차 감소 (%p)','확률오차 감소 (Brier)']);
  for(const g of s.compoundVsGroups)row(comparison,[names[g.group],fmt(g.maeImprovement),score(g.brierImprovement)]);
 }
 const excluded=r.audit.filter(x=>x.status!=='included');
 const reasons={overlap:'기간 중복',pending:'후속 관측 대기','outside-or-crosses-split':'기간 밖 또는 경계 통과','input-before-lock':'설계 고정 이전 입력','incomplete-common-features':'공통 조건 불충분','input-link-mismatch':'입력 불일치','missing-or-duplicate-forecast':'전망 누락 또는 중복','forecast-link-mismatch':'전망 연결 불일치','observation-link-mismatch':'종가 연결 불일치','baseline-unavailable':'기준 종가 미확보','missing-observation':'종가 누락','missing-issue':'경보 기록 누락','reference-mismatch':'기준가 불일치'};
 const missing={missing:'누락',late:'시각 초과',unlinked:'연결 불일치'};
 if(excluded.length){
  const detail=add(root,'details');
  add(detail,'summary','계획 중 제외 '+excluded.length+'건');
  for(const x of excluded)add(detail,'p',[x.anchor+' ~ '+x.end,reasons[x.status]??'평가 보류',...x.excludedFeatures.map(f=>f.feature+' '+missing[f.status])].join(' · '));
 }
}

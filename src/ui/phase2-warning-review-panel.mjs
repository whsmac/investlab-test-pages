import {showWindowEvidence} from './warning-window-evidence.mjs';
import {warningWindowHash} from '../analysis/warning-window-reference.mjs';
import {showAuditList,showAuditRows} from './directional-audit-list.mjs';
import {showRates,showPairs} from './phase2-warning-summary.mjs';
import {reviewWarningMultiHorizon} from '../analysis/phase2-warning-multihorizon.mjs';
import {researchModelLabel,researchIndexLabel,researchObservationPeriod} from './phase2-research-display.mjs';
import {reviewSignalContribution} from '../analysis/phase2-signal-contribution.mjs';
import {reviewWarningDecisionUtility,utilityCaseRows} from '../analysis/phase2-warning-decision-utility.mjs';
import {reviewLocalWarningRegimes} from '../analysis/phase2-warning-regime.mjs';
import {reviewResearchAdoptionLedger,compareAdoptionLedgers} from '../analysis/phase2-research-adoption-ledger.mjs';
import {reviewSignalHoldoutContribution} from '../analysis/phase2-signal-holdout-contribution.mjs';
const $=id=>document.getElementById(id);
let epoch=0,warningPacket=null,warningAsOf=null,signalEpoch=0;
const line=(r,tag,s)=>{const x=document.createElement(tag);x.textContent=s;r.append(x);return x;};
const pct=v=>v===null?'미확인':(100*v).toFixed(1)+'%';
const num=v=>v===null?'미확인':v.toFixed(2);
const status={'paired':'공통 평가 포함','overlap':'계획 기간 중복','baseline-unavailable':'기준자료 미확보','pending':'기간 미종료','missing-observation':'종가 누락','missing-issue':'예측 누락','reference-mismatch':'기준 종가 불일치'};
const timingNames={'at-issue':'전 모델 발행시각 일치',delayed:'지연 기록 포함',simulation:'과거 모의'};
function showTiming(root,r){
 const section=line(root,'details','');section.id='wrTiming';
 line(section,'summary','발행시각 일치 '+r.timing.atIssue+'건 · 지연 기록 포함 '+r.timing.delayed+'건 · 모의 '+r.timing.simulation+'건');
 line(section,'p','관측일은 기준일 다음부터 최초 급락 종가까지 셉니다. 가용까지 걸린 시간에는 자료 제공 지연도 포함됩니다. 실제 발행과 최초 가용시각은 미검증입니다.');
 const skipped=Object.entries(r.excluded).map(([k,n])=>status[k]+' '+n+'건');
 line(section,'p','계획 중 제외 '+(r.plannedCount-r.pairedCount)+'건'+(skipped.length?' · '+skipped.join(' · '):''));
 if(!r.timing.atIssue)line(section,'p','전 모델 발행시각 일치 표본 없음');
 else if(r.timing.atIssue===r.pairedCount)line(section,'p','전 모델의 기록시각이 발행시각과 일치하여 아래 전체 결과와 같습니다.');
 else for(const m of r.timing.metrics){
  line(section,'h4',researchModelLabel(m.modelId)+' · 발행시각 일치 '+m.n+'건');
  showRates(section,m);
 }
}
function clear(){++epoch;warningPacket=null;warningAsOf=null;clearContribution();clearUtility(true);$('wrFile').value='';$('wrStatus').textContent='로컬 검토자료 미연결 · 실제 평가 0건';$('wrMetrics').replaceChildren();$('wrAudit').replaceChildren();$('rgStatus').textContent='급락 검토 JSON 미연결 · 실제 평가 0건';$('rgSegments').replaceChildren();$('rgAudit').replaceChildren();$('rgChanges').replaceChildren();}
$('wrConsent').onchange=()=>{clear();$('wrFile').disabled=!$('wrConsent').checked;};
$('wrClear').onclick=()=>{$('wrConsent').checked=false;$('wrFile').disabled=true;clear();};
const fileHelp=document.createElement('p');
fileHelp.textContent='위험 예측, 개발·검증 기간을 나눈 예측·경보 통합 자료 또는 연구 검토 이력 JSON을 선택하세요. 통합 파일은 별도 지표 파일이 필요 없습니다.';
$('wrFile').closest('label').after(fileHelp);
$('wrFile').onchange=async()=>{
 const f=$('wrFile').files[0];clear();const token=epoch;
 try{
  if(!f||f.size>8000000||!$('wrConsent').checked)throw Error('파일 및 이용조건 확인');
  const p=JSON.parse(await f.text());if(token!==epoch||!$('wrConsent').checked)return;
  const asOf=new Date().toISOString();
  if(p?.format==='INVESTLAB_RESEARCH_ADOPTION_LOCAL_V1'){
   renderResearchHistory(reviewResearchAdoptionLedger(p,{consent:true,asOf}));
   mountLedgerComparison(p,asOf,token);
   return;
  }
  if(p?.format==='INVESTLAB_SIGNAL_HOLDOUT_LOCAL_V1'){
   renderHoldout(reviewSignalHoldoutContribution(p,{consent:true,asOf}),p.design);
   return;
  }
  const regimes=reviewLocalWarningRegimes(p,{consent:true,asOf}),r=regimes.base;
  warningPacket=p;warningAsOf=asOf;$('scLocalFile').disabled=false;clearUtility(false);
  $('wrStatus').textContent=(r.ticker==='NDX'?'나스닥100':'S&P500')+' · '+(r.mode==='declared-issued'?'발행 입력자료 (검증 전)':'과거 모의예측')+' · '+researchObservationPeriod(r.horizon)+' 내 기준 종가 대비 -'+r.dropPct+'% · 후보 경보 기준 '+pct(r.decisionThreshold)+' · 공통 '+r.pairedCount+'/'+r.plannedCount+'건 (급락 '+r.eventCount+' / 미충족 '+r.nonEventCount+') · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족')+' · 실제 평가 0건';
  showTiming($('wrMetrics'),r);
  showPairs($('wrMetrics'),r);
  for(const m of r.metrics){
   const a=line($('wrMetrics'),'article','');line(a,'h3',researchModelLabel(m.modelId)+' · '+m.version);
   line(a,'p','포착 '+m.tp+' / 미탐 '+m.fn+' / 오경보 '+m.fp+' / 기준 미충족·미경보 '+m.tn+'건');
   showRates(a,m);
   line(a,'p','Brier '+num(m.brier));
  }
  showAuditRows($('wrAudit'),r.audit,'급락 계획',(page,a)=>{
   const text=a.anchor+' → '+a.end+' · '+status[a.status]+(a.firstHitDate?' · 최초 기준 충족 '+a.firstHitDate+' (제'+a.firstHitSession+' 관측일)':'');
   const entry=line(page,'details','');
   line(entry,'summary',text+(a.status==='paired'?' · '+timingNames[a.timing]:''));
   showWindowEvidence(entry,a,'급락');
   if(a.status!=='paired')return;
   if(a.hitAvailableAt)line(entry,'p','최초 충족 종가 가용 '+a.hitAvailableAt);
   if(a.actual)line(entry,'p','기준일부터 '+a.calendarDays+'달력일 · 최초 충족 확인 가능 '+a.confirmedAt+' · 앞선 종가 대기 '+num(a.extraHours)+'시간');
   for(const m of a.models){
    const result=m.warning?(a.actual?'포착':'오경보'):(a.actual?'미탐':'기준 미충족·미경보');
    line(entry,'p',researchModelLabel(m.modelId)+' · '+result+' · 기록 '+m.recordedAt+(m.warning&&m.hoursToAvailability!==null?' · 종가 가용까지 '+num(m.hoursToAvailability)+'시간':''));
   }
  });

  $('rgStatus').textContent=(r.ticker==='NDX'?'나스닥100':'S&P500')+' · '+(r.mode==='declared-issued'?'발행 입력자료 (검증 전)':'과거 모의예측')+' · 공통 '+r.pairedCount+'건 중 환경 분류 '+regimes.classifiedCount+'건 / 미확인 '+regimes.unknownCount+'건 · 실제 평가 0건';
  const names={UP_LOWER:'상승 · 상대적 저변동성',UP_HIGH:'상승 · 고변동성',SIDEWAYS_LOWER:'횡보 · 상대적 저변동성',SIDEWAYS_HIGH:'횡보 · 고변동성',DOWN_LOWER:'하락 · 상대적 저변동성',DOWN_HIGH:'하락 · 고변동성',UNKNOWN:'환경 미확인'};
  const reason={'insufficient-history':'61개 입력 관측자료 부족','late-history':'입력 기준시점 이후 확보','nonfinite':'계산 불가','local-classified':'로컬 분류'};
  for(const s of regimes.segments){
   const tr=document.createElement('tr');tr.dataset.bucket=s.bucket;$('rgSegments').append(tr);
   for(const value of [names[s.bucket],s.n,s.eventCount,s.nonEventCount,s.bucket==='UNKNOWN'?'환경 미확인':s.minimumSampleMet?'로컬 기술통계':'표본 부족'])line(tr,'td',String(value));
   const td=line(tr,'td','');const detail=line(td,'details','');line(detail,'summary','모델별 성과');
   for(const m of s.metrics)line(detail,'p',researchModelLabel(m.modelId)+' · '+m.version+' · 포착 '+pct(m.recall)+' · 미탐 '+pct(m.missRate)+' · 오경보 '+pct(m.falsePositiveRate)+' · Brier '+num(m.brier)+' · 선행 관측일 '+num(m.meanLeadSessions)+' (포착 '+m.leadCount+'건)');
  }
  renderRegimeChanges(regimes.changes,names,reason,r.ticker,new Map(p.plan.windows.map(w=>[w.anchor,w.inputAvailableThrough])));
  showAuditList($('rgAudit'),regimes.assignments,'국면 분류',a=>a.anchor+' · '+names[a.bucket]+' · '+reason[a.reason]+' · 60구간 수익률 '+num(a.trendReturnPct)+'% · 20구간 연율화 변동성 '+num(a.volPct)+'%');
  mountPeriods($('wrMetrics'),p,asOf,token);

 }catch(e){if(token===epoch)$('wrStatus').textContent='등록 보류: '+e.message;}
};
function renderRegimeChanges({counts,rows},names,reason,ticker,cutoffs){
 const root=$('rgChanges');
 if(!rows.length){line(root,'p','국면 비교에는 계획 기준일이 두 개 이상 필요합니다.');return;}
 const titles={trend:'추세만 변경',volatility:'변동성만 변경',both:'추세·변동성 모두 변경',same:'동일 분류',blocked:'비교 보류'};
 const panel=line(root,'details','');
 line(panel,'summary','인접 계획의 국면 비교 · 변경 '+(counts.trend+counts.volatility+counts.both)+'쌍 · 보류 '+counts.blocked+'쌍');
 line(panel,'p','앞 계획 종료일과 다음 기준일이 같고 두 환경을 모두 분류한 경우만 비교합니다. 두 시점의 과거 분류 차이로 실제 전환일이나 향후 방향을 판단할 수 없습니다.');
 const select=line(line(panel,'label','비교 결과 '),'select','');
 select.style.cssText='min-height:48px;max-width:100%';
 select.add(new Option('전체 '+rows.length+'쌍','all'));
 for(const [key,title] of Object.entries(titles))select.add(new Option(title+' '+counts[key]+'쌍',key));
 const body=line(panel,'div','');
 function describe(point){
  const x=point.classification;
  if(!x)return point.anchor+' · '+status[point.status];
  if(x.bucket==='UNKNOWN')return point.anchor+' · '+reason[x.reason];
  return point.anchor+' · '+names[x.bucket]+' · 60구간 수익률 '+num(x.trendReturnPct)+'% · 20구간 연율화 변동성 '+num(x.volPct)+'%';
 }
 select.onchange=()=>{
  body.replaceChildren();
  const shown=select.value==='all'?rows:rows.filter(r=>r.kind===select.value);
  if(!shown.length){line(body,'p','해당 비교 없음');return;}
  showAuditRows(body,shown,'국면 비교 종료',(page,r)=>{
   const detail=line(page,'details','');
   line(detail,'summary',r.from.anchor+' → '+r.anchor+' · '+titles[r.kind]);
   line(detail,'p',describe(r.from));line(detail,'p',describe(r.to));
   if(r.kind!=='blocked'){
    line(detail,'p','새 탭에서 기존 파일을 직접 선택하세요. 지수·날짜·입력 마감 시각은 방문 기록에 남을 수 있습니다. 원본 일치와 전환 여부는 미확인입니다.');
    for(const point of [r.from,r.to]){
     const hash=warningWindowHash({ticker,start:point.classification.historyFrom,anchor:point.anchor,cutoff:cutoffs.get(point.anchor)});
     if(!hash)continue;
     for(const [url,title] of [['pattern-research.html','09 유사패턴'],['long-risk-research.html','10 국면 판단']]){
      const link=line(line(detail,'p',''),'a',point.anchor+' · '+title+' 대조');
      link.href=url+hash;link.target='_blank';link.rel='noopener noreferrer';
     }
    }
   }
   if(r.from.end!==r.anchor)line(detail,'p','앞 계획 종료일 '+r.from.end+'과 다음 기준일 불일치');
  });
 };
 select.onchange();
}
function clearContribution(){
 ++signalEpoch;$('scLocalFile').value='';$('scLocalFile').disabled=!warningPacket||!$('wrConsent').checked;
 $('scLocalStatus').textContent='기여도 검토자료 미연결 · 실제 평가 0건';$('scLocalMetrics').replaceChildren();$('scLocalAudit').replaceChildren();
}
$('scLocalClear').onclick=clearContribution;
$('scLocalFile').onchange=async()=>{
 const f=$('scLocalFile').files[0];clearContribution();const token=signalEpoch;
 try{
  if(!f||f.size>4000000||!warningPacket||!$('wrConsent').checked)throw Error('급락 자료 및 이용조건 확인');
  const p=JSON.parse(await f.text());if(token!==signalEpoch||!warningPacket||!$('wrConsent').checked)return;
  const r=reviewSignalContribution(warningPacket,p,{consent:true,asOf:warningAsOf});
  $('scLocalStatus').textContent=r.signal.label+' · '+researchIndexLabel(r.ticker)+' · '+(r.mode==='historical-simulation'?'과거 모의예측':'발행 입력자료 (검증 전)')+' · 공통 '+r.n+'/'+r.basePairedCount+'건 · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족 또는 증거 누락')+' · 실제 평가 0건';
  const root=$('scLocalMetrics');
  renderSignalChanges(root,r);
  for(const [name,m] of [['추가 전',r.baseline],['추가 후',r.augmented]])line(root,'p',name+' '+researchModelLabel(m.modelId)+' · Brier '+num(m.brier)+' · 포착 '+pct(m.recall)+' · 오경보 '+pct(m.falsePositiveRate));
  line(root,'p','Brier 감소 '+num(r.brierImprovement)+' · 포착률 변화 '+num(r.recallChange===null?null:r.recallChange*100)+' %p · 오경보율 변화 '+num(r.falsePositiveRateChange===null?null:r.falsePositiveRateChange*100)+' %p');
  for(const s of r.states)line(root,'p','지표 조건 '+(s.state?'충족':'미충족')+' · '+s.n+'건 · Brier 감소 '+num(s.brierImprovement));
  const names={...status,included:'포함','training-after-cutoff':'학습자료 기준시점 이후','evidence-missing':'지표 증거 미확보','evidence-after-cutoff':'지표 사후 확보','input-link-mismatch':'입력 해시 불일치'};
  showAuditRows($('scLocalAudit'),r.audit,'지표 대조',(page,a)=>{
   const d=line(page,'details','');line(d,'summary',a.anchor+' → '+a.end+' · '+names[a.status]);
   line(d,'p','발행 입력시점 '+a.issuedAt+' · 자료 마감 '+a.inputAvailableThrough+' · 학습자료 마감 '+a.trainingAvailableThrough);
   line(d,'p','지표 확보 입력시점 '+(a.evidenceAvailableAt??'미확보')+' · 출처 식별자 '+(a.evidenceSourceRef??'미확보')+' · 증거 해시 '+(a.evidenceHash??'미확보')+' · 최초 가용성 독립 검증 전');
   if(a.status==='included'){
    line(d,'p','추가 전 '+pct(a.baselineProbability)+' · '+(a.baselineWarning?'후보 경보':'후보 미경보')+' · 기록 '+a.baselineRecordedAt);
    line(d,'p','추가 후 '+pct(a.augmentedProbability)+' · '+(a.augmentedWarning?'후보 경보':'후보 미경보')+' · 기록 '+a.augmentedRecordedAt);
    line(d,'p','사후 입력 결과 '+(a.actual?'급락 조건 충족 · 최초 '+a.firstHitDate+' (제'+a.firstHitSession+' 관측일)':'급락 조건 미충족')+' · Brier 감소 '+num(a.brierImprovement)+' · 인과관계 미검증');
   }else line(d,'p','공통 평가 제외 · 기여도 및 모델별 판단 비교 보류');
  });
 }catch(e){if(token===signalEpoch)$('scLocalStatus').textContent='등록 보류: '+e.message;}
};

// Optional normalized hypothetical comparison, using the same local cohort only.
const utility=line($('warningLocalReview'),'details','');utility.id='wrUtility';
line(utility,'summary','23-235 가상 현금전환 비용·시차 비교');
line(utility,'p','기준 100의 가상 비교입니다. 실제 개인 보유내역·매매·경보 없음. 관측 종가에 불리한 체결 가정과 매도 비용만 적용하며 장중 갭·세금·재매수·이자는 미검증/미반영입니다.');
const utilityFields=[['cashPct','가상 전환 비율 (%)',0,100,'any'],['delaySessions','기준 이후 실행 관측일 순번',1,252,'1'],['feeBps','매도 비용 (bp)',0,1000,'any'],['adverseFillBps','불리한 체결 가정 (bp)',0,1000,'any']];
const utilityInputs={};
for(const [k,label,min,max,step] of utilityFields){
 const l=line(line(utility,'p',''),'label',label+' '),n=line(l,'input','');n.id='wu-'+k;n.type='number';n.min=String(min);n.max=String(max);n.step=step;utilityInputs[k]=n;n.oninput=()=>clearUtility(false);
}
const utilityRun=line(utility,'button','가상 비교 계산');utilityRun.type='button';utilityRun.id='wuRun';
const utilityStatus=line(utility,'p','');utilityStatus.id='wuStatus';utilityStatus.setAttribute('role','status');
const utilityResult=line(utility,'div','');utilityResult.id='wuResult';
function clearUtility(reset){
 if(reset)for(const n of Object.values(utilityInputs))n.value='';
 utilityRun.disabled=!warningPacket;
 utilityResult.replaceChildren();utilityStatus.textContent=warningPacket?'가상 조건 입력 후 계산':'연구자료 미연결';
}
utilityRun.onclick=()=>{
 clearUtility(false);
 try{
  const scenario={};
  for(const [k,n] of Object.entries(utilityInputs)){if(n.value.trim()===''||!n.validity.valid)throw Error('가상 조건을 확인하세요.');scenario[k]=Number(n.value);}
  const r=reviewWarningDecisionUtility(warningPacket,{consent:$('wrConsent').checked,asOf:warningAsOf},scenario);
  utilityStatus.textContent='공통 '+r.pairedCount+'/'+r.plannedCount+'건 · 가상 계산 · 실제 평가 0건';
  line(utilityResult,'p','공통 구간 평균입니다. 미전환은 차이 0으로 포함합니다. 첫 관측 종가로 전환한 차이에 시차 효과를 더하고 불리한 체결과 매도 비용을 뺍니다. 단위는 %p입니다.');
  line(utilityResult,'p','최대 낙폭은 기준일부터 종료일까지 관측 종가로 계산합니다. 전환 이후 보유보다 유리했던 시점과 전환일 종가보다 올라 놓친 수익을 비용 포함 기준으로 비교합니다. 장중 고저와 실제 체결가는 확인하지 않았습니다.');
  for(const m of r.metrics){
   const a=line(utilityResult,'article','');line(a,'h3',researchModelLabel(m.modelId));
   if(m.n)line(a,'p','첫 종가 기준 비용 전 '+num(m.meanFirstGrossPct)+' · 시차 효과 '+num(m.meanDelayEffectPct)+' · 불리한 체결 손실 '+num(m.meanFillLossPct)+' · 매도 비용 '+num(m.meanFeePct));
   if(m.n)line(a,'p','평균 최대 낙폭 · 보유 '+num(m.meanHoldDrawdown)+'% / 가상 전략 '+num(m.meanCashDrawdown)+'%');
   line(a,'p','전환 후 종가 상승 '+m.reboundCount+'건 · 한때 유리했지만 종료 시 보유보다 불리한 경우 '+m.reversalCount+'건');
   line(a,'p','전환 가정 '+m.executedCount+'건 · 급락 기준 충족 전 '+m.executionBeforeHitCount+'건 / 동시·이후 '+m.executionAtOrAfterHitCount+'건');
   line(a,'p','평균 비용 '+num(m.meanCostPct)+' %p · 보유 대비 평균 차이 '+num(m.meanDeltaVsHoldPct)+' %p · 오경보 시 기회비용 '+num(m.meanFalseWarningOpportunityCostPct)+' %p (전환 '+m.falseWarningCount+'건; 음수면 상대 이익)');
  }
  if(!r.rows.length)return;
  line(utilityResult,'h3','경보별 사례 찾기');
  line(utilityResult,'p','선택한 모델로 사례를 찾고 같은 날짜의 모든 모델을 대조합니다. 위 평균은 전체 공통 구간 기준입니다.');
  const model=line(line(utilityResult,'label','분류 기준 모델 '),'select','');model.id='wuModel';
  for(const m of r.metrics)model.add(new Option(researchModelLabel(m.modelId),m.modelId));
  const kind=line(line(utilityResult,'label','찾을 사례 '),'select','');kind.id='wuKind';
  for(const [key,label] of Object.entries({all:'전체',hit:'적중',falseAlarm:'오경보',missed:'미탐',quiet:'경보·급락 모두 없음',late:'급락과 동시 또는 이후 전환',rise:'전환 후 종가 상승',reversal:'일시 유리 후 종료 시 불리'}))kind.add(new Option(label,key));
  const count=line(utilityResult,'p','');count.setAttribute('role','status');count.id='wuCount';
  const back=line(utilityResult,'button','이전 25건'),next=line(utilityResult,'button','다음 25건');
  back.type=next.type='button';
  const cases=line(utilityResult,'div','');cases.id='wuCases';
  let offset=0;
  function renderCases(){
   const rows=utilityCaseRows(r,model.value,kind.value);
   cases.replaceChildren();
   back.disabled=offset===0;next.disabled=offset+25>=rows.length;
   back.hidden=next.hidden=rows.length<=25;
   count.textContent=rows.length+'건 일치'+(rows.length?' · '+(offset+1)+'~'+Math.min(offset+25,rows.length)+'번째 표시':'');
   for(const v of rows.slice(offset,offset+25)){
    const a=line(cases,'details','');line(a,'summary',v.anchor+' → '+v.end);
    line(a,'p','가상 실행 관측일 '+v.executionDate+' · 기준 대비 종가 변화 '+num(v.observedMoveToExecutionPct)+'% · 보유 수익률 '+num(v.holdReturnPct)+'%');
    line(a,'p','급락 기준 종가 '+num(v.thresholdClose)+' · 최초 도달 '+(v.firstHitDate??'기간 내 미도달')+' · '+(v.remainingDropPct===null?'실행일 또는 그 전에 이미 도달':'실행일 종가에서 기준까지 추가 하락 여유 '+num(v.remainingDropPct)+'%'));
    for(const m of v.models){
     line(a,'p',researchModelLabel(m.modelId)+' · '+(m.warning?(v.actual?'적중':'오경보'):(v.actual?'미탐':'경보·급락 없음'))+' · '+(m.counterfactualExecuted?'전환 가정':'미전환')+' · 보유 대비 '+num(m.deltaVsHoldPct)+' %p');
     if(!m.counterfactualExecuted)continue;
     line(a,'p','최대 낙폭 · 보유 '+num(m.holdDrawdown)+'% / 가상 전략 '+num(m.cashDrawdown)+'%');
     if(m.advanceSessions>0)line(a,'p','첫 급락 기준 도달보다 '+m.advanceSessions+'개 관측일 앞서 전환');
     if(m.peakBenefit)line(a,'p','최대 손실 회피 효과 '+num(m.peakBenefit.points)+' %p · '+m.peakBenefit.date);
     if(m.peakCost)line(a,'p','종가 상승 시 최대 기회비용 '+num(m.peakCost.points)+' %p · '+m.peakCost.date);
     if(v.executionDate===v.end)line(a,'p','종료일 전환으로 이후 종가 비교 불가');
    }
   }
  }
  model.onchange=kind.onchange=()=>{offset=0;renderCases();};
  back.onclick=()=>{offset-=25;renderCases();};
  next.onclick=()=>{offset+=25;renderCases();};
  renderCases();
 }catch(e){utilityStatus.textContent='계산 보류: '+e.message;}
};
clear();


function mountPeriods(root,base,asOf,token){
 const box=line(root,'details','');box.id='wrPeriods';
 line(box,'summary','같은 기준일로 여러 기간의 급락과 낙폭 비교');
 line(box,'p','현재 '+researchObservationPeriod(base.plan.horizon)+' 자료와 같은 지수·모델·기준을 사용하는 다른 기간의 검토 파일을 선택하세요. 기간별 결과를 합산하지 않습니다.');
 const label=line(box,'label','추가 기간 JSON 선택 ');
 const files=line(label,'input','');files.type='file';files.multiple=true;files.accept='.json,application/json';
 files.style.maxWidth='100%';
 const reset=line(box,'button','추가 기간 지우기');reset.type='button';
 const status=line(box,'p','');status.setAttribute('role','status');
 const out=line(box,'div','');out.id='wrPeriodsResult';
 let revision=0;
 reset.onclick=()=>{revision++;files.value='';status.textContent='';out.replaceChildren();};
 files.onchange=async()=>{
  const selected=[...files.files],seq=++revision;
  const active=()=>seq===revision&&epoch===token&&$('wrConsent').checked&&box.isConnected;
  out.replaceChildren();status.textContent='';
  if(!selected.length)return;
  try{
   if(selected.length>7||selected.some(f=>f.size>8000000))throw Error('기간별 8MB 이하, 추가 7개까지 선택하세요.');
   const packets=[base];
   for(const f of selected){
    const text=await f.text();if(!active())return;
    try{packets.push(JSON.parse(text));}catch{throw Error('추가 파일의 JSON 형식을 확인하세요.');}
   }
   const result=reviewWarningMultiHorizon(packets,{consent:true,asOf});
   status.textContent='공통 기준일 '+result.commonCount+'/'+result.plannedAnchorCount+'건 · 모든 기간과 모델의 발행시각 일치 '+result.atIssueCount+'건 · 실제 평가 0건';
   for(const [key,name] of [['missing-plan','일부 기간 계획 없음'],['not-paired','일부 기간 평가 보류'],['scope-mismatch','시각·관측 자료 불일치']]){
    const n=result.audit.filter(a=>a.status===key).length;
    if(n)line(out,'p',name+' '+n+'건');
   }
   if(!result.commonCount)return;
   line(out,'p','기준일 종가에서 최저 종가까지의 하락과 관측 중 고점에서 이후 저점까지의 낙폭을 구분합니다. 각 기준은 중복될 수 있습니다. 경보 평가는 원래 설정한 '+result.dropPct+'% 하락에만 적용합니다.');
   for(const period of result.periods){
    const block=line(out,'section','');block.dataset.horizon=period.horizon;
    line(block,'h4',researchObservationPeriod(period.horizon)+' · 개별 '+period.originalPairedCount+'건 중 공통 '+period.commonCount+'건');
    for(const t of period.thresholds)line(block,'p',t.threshold+'% 이상 · 기준일 대비 '+t.fromAnchor+'/'+t.n+'건 · 고점 대비 '+t.fromPeak+'/'+t.n+'건');
    const repeat=line(block,'details','');repeat.dataset.lossReview=period.horizon;
    line(repeat,'summary','하락 이후 반등과 재진입');
    line(repeat,'p','기준일 대비 하락한 구간만 셉니다. 하락선 위로 반등해도 기준일 종가에 미달할 수 있습니다. 회복 후 재하락도 가능하므로 항목별 건수는 더하지 않습니다.');
    for(const t of period.thresholds){
     line(repeat,'p',t.threshold+'% 하락 · '+(t.fromAnchor?
      '해당 '+t.fromAnchor+'건 · 하락선 위로 반등 '+t.exited+'건 · 재진입 '+t.reentered+'건 · 기준일 종가 회복 '+t.recovered+'건 · 기간 안에 회복 미관측 '+t.unresolved+'건 · 종료 시 하락선 이하 '+t.atEnd+'건':'해당 구간 없음'));
    }
    for(const [i,m] of period.metrics.entries()){
     const d=line(block,'details','');
     line(d,'summary',researchModelLabel(m.modelId)+' · '+m.version+' · 포착 '+m.tp+'건 · 오경보 '+m.fp+'건');
     showRates(d,m);
     if(result.atIssueCount&&result.atIssueCount<result.commonCount){
      line(d,'h5','전 기간 발행시각 일치 '+result.atIssueCount+'건');
      showRates(d,period.atIssueMetrics[i]);
     }
    }
   }
   const history=line(out,'details','');line(history,'summary','공통 기준일별 관측 결과');
   showAuditRows(history,result.rows,'기간별 관측',(page,row)=>{
    line(page,'h5',row.anchor);
    for(const x of row.periods){
     const detail=line(page,'details','');
     line(detail,'summary',researchObservationPeriod(x.horizon)+' · '+x.end+'까지 · 기준일 대비 '+num(x.anchorLossPct)+'% · 고점 대비 '+num(x.peakToTroughPct)+'%');
     const hits=x.paths.filter(p=>p.first!==null);
     if(!hits.length)line(detail,'p','기준일 대비 5% 이상 하락 없음');
     for(const p of hits){
      line(detail,'p',p.threshold+'% 하락 · 최초 '+p.firstDate+' · 진입 '+p.entries+'회 · 하락선 이하 '+p.hitCount+'관측일 · 최장 연속 '+p.longest+'관측일');
      line(detail,'p','하락선 위 첫 반등 '+(p.exitDate??'미관측')+' · 기준일 종가 첫 회복 '+(p.recoveryDate?p.recoveryDate+' (최초 하락 후 '+p.recoveryWait+'관측일)':'기간 내 미관측'));
     }
    }
   });
  }catch(e){
   if(active()){out.replaceChildren();status.textContent='기간 비교 보류 · '+e.message;}
  }
 };
}

function renderSignalChanges(root,r,id="scDecisionChanges"){
 const box=line(root,'details','');box.id=id;
 line(box,'summary','추가 지표로 달라진 급락 포착과 오경보');
 line(box,'p','동일 기간에 같은 경보 기준을 적용했습니다. 지표 조건별 집계와 기록 시점별 집계는 서로 겹칩니다. 실제 발행과 인과관계는 미검증입니다.');
 const scopes=r.mode==='historical-simulation'?[['simulation','과거 모의']]:
  [['all','전체 공통 기간'],['atIssue','모든 모델 발행·기록시각 일치'],['delayed','기록 지연 포함 기간만']];
 for(const [key,title] of [...scopes,['met','지표 조건 충족'],['unmet','지표 조건 미충족']]){
  const x=r.changes[key],s=line(box,'section','');s.dataset.signalScope=key;
  line(s,'h5',title+' · '+x.n+'건');
  if(!x.n){line(s,'p','비교 기간 없음');continue;}
  const timing={atIssue:'at-issue',delayed:'delayed',simulation:'simulation'}[key];
  if(timing){
   const detail=line(s,'details','');
   line(detail,'summary','이 기록 시점에서 지표 조건별로 보기');
   for(const [state,label] of [['met','충족'],['unmet','미충족']]){
    const part=r.changes.byTiming[timing][state];
    const item=line(detail,'p','지표 '+label+' · '+part.n+'건');
    item.dataset.signalState=state;
    if(!part.n)continue;
    item.append(' · '+(part.events?'급락 '+part.events+'건 중 신규 포착 '+part.event.added+' · 포착 상실 '+part.event.lost:'급락 표본 없음'),
     ' · '+(part.quietCount?'비급락 '+part.quietCount+'건 중 새 오경보 '+part.quiet.added+' · 해소 '+part.quiet.lost:'비급락 표본 없음'),
     ' · Brier 감소 '+num(part.changedGain+part.unchangedGain));
   }
  }
  const a=x.event,b=x.quiet;
  line(s,'p',x.events?'급락 '+x.events+'건 · 신규 포착 '+a.added+' · 포착 상실 '+a.lost+' · 양쪽 포착 '+a.both+' · 양쪽 미탐 '+a.neither:'급락 표본 없음');
  line(s,'p',x.quietCount?'비급락 '+x.quietCount+'건 · 새 오경보 '+b.added+' · 해소 '+b.lost+' · 양쪽 오경보 '+b.both+' · 양쪽 미경보 '+b.neither:'비급락 표본 없음');
  line(s,'p','Brier 감소 기여 · 경보 판단 변경 '+num(x.changedGain)+' · 판단 유지 '+num(x.unchangedGain)+' (각각 이 묶음 전체 건수 기준)');
 }
}

function renderHoldout(r,design){
 const root=$('wrMetrics');
 const pp=x=>x===null?'미확인':num(x*100)+'%p';
 $('wrStatus').textContent=researchIndexLabel(r.ticker)+' · '+r.signalId+' · '+(r.classification==='synthetic'?'합성 자료':'사용자 자료 (미검증)')+' · '+(r.mode==='historical-simulation'?'과거 모의':'발행 입력자료')+' · 실제 평가 0건';
 line(root,'p','설계 고정 입력시각 '+design.lockedAt+' · 고정 시각과 최초 가용성은 독립 검증 전입니다. 개발과 검증 기간의 결과는 합산하지 않습니다.');
 line(root,'p','예측과 경보가 모두 연결된 기간만 비교합니다. 평균 절대오차와 Brier는 감소가 개선이며, 오경보율은 증가하면 악화입니다.');
 for(const s of r.summaries){
  const area=line(root,'section','');area.dataset.signalSplit=s.split;
  line(area,'h4',(s.split==='development'?'개발 기간':'별도 검증 기간')+' · '+design[s.split+'From']+' ~ '+design[s.split+'To']);
  line(area,'p','공통 '+s.n+'/'+s.planned+'건 · 급락 '+s.eventCount+' · 비급락 '+s.nonEventCount+' · '+(s.declaredMinimumMet?'입력 최소 조건 충족':'표본 부족 또는 누락'));
  if(!s.n)continue;
  for(const [i,m] of s.forecasts.entries()){
   line(area,'p',(i?'추가 후 ':'추가 전 ')+researchModelLabel(m.modelId)+' · 평균 절대오차 '+num(m.maePctPoints)+'%p · 방향 일치 '+pct(m.directionRate)+' · Brier '+num(s.warning[i].brier));
  }
  line(area,'p','평균 절대오차 감소 '+num(s.maeImprovement)+'%p · 방향 일치율 변화 '+pp(s.directionRateImprovement)+' · Brier 감소 '+num(s.brierImprovement));
  line(area,'p','포착률 변화 '+pp(s.recallChange)+' · 오경보율 변화 '+pp(s.falsePositiveRateChange));
  renderSensitivity(area,s.sensitivity);
  renderSignalChanges(area,{mode:r.mode,changes:s.changes},'scChanges-'+s.split);
 }
 renderLockComparison(root,r,pp);
 const reasons={...status,'outside-or-crosses-split':'기간 밖 또는 경계 통과','issue-not-after-lock':'설계 고정 이전 발행',
  'missing-or-duplicate-forecast':'예측 누락 또는 중복','forecast-link-mismatch':'예측과 경보 연결 불일치',
  'observation-link-mismatch':'관측 자료 불일치','training-after-cutoff':'학습자료 마감 초과','evidence-missing':'지표 증거 누락','evidence-after-cutoff':'지표 사후 확보','input-link-mismatch':'입력 해시 불일치'};
 const excluded=r.audit.filter(x=>x.status!=='included');
 const detail=line($('wrAudit'),'details','');
 line(detail,'summary','공통 비교 제외 '+excluded.length+'건');
 for(const x of excluded)line(detail,'p',x.anchor+' ~ '+x.end+' · '+(reasons[x.status]??x.status));
}

function renderLockComparison(root,r,pp){
 const box=line(root,'details','');box.id='scLockComparison';
 const s=r.atLock;
 line(box,'summary','설계 고정 당시 비교 가능한 개발 표본 '+s.n+'/'+r.summaries[0].n+'건');
 line(box,'p','사후 공통 개발 표본에서 고정 시각까지 기록된 예측·경보와 모든 종가가 있고 평가 종료일이 지난 기간만 다시 계산합니다. 입력 시각은 독립 검증 전입니다.');
 const reason={'record-late':'예측 또는 경보 기록 지연','close-late':'기간 중 종가 가용 지연','not-mature':'평가 종료일 미경과'};
 for(const x of r.audit)if(reason[x.lockStatus])line(box,'p',x.anchor+' ~ '+x.end+' · '+reason[x.lockStatus]);
 if(s.n)renderSensitivity(box,s.sensitivity);
 if(!s.n||!r.summaries[1].n){line(box,'p','비교할 공통 표본 부족');return;}
 line(box,'p','지표 추가 효과 · 설계 고정 당시 개발 표본 → 별도 검증 표본. 양수는 개선입니다. 표본 구성 차이가 있어 모델 채택 근거로 쓰지 않습니다.');
 const labels={maeImprovement:'평균 절대오차 감소',directionRateImprovement:'방향 일치율 증가',brierImprovement:'Brier 감소',recallChange:'포착률 증가',falsePositiveRateChange:'오경보율 감소'};
 for(const c of r.comparisons){
  const show=x=>x===null?'미확인':c.key==='maeImprovement'?num(x)+'%p':c.key==='brierImprovement'?num(x):pp(x);
  line(box,'p',labels[c.key]+' · '+show(c.before)+' → '+show(c.after)+(c.reversal?' · 개선·악화 반전':''));
 }
}

function renderResearchHistory(r){
 const root=$('wrMetrics'),c=r.candidate;
 $('wrStatus').textContent='연구 검토 이력 · '+(r.classification==='synthetic'?'합성 자료':'사용자 자료 (미검증)')+' · '+r.attempts.length+'회 · 모델 적용 없음';
 line(root,'h4',c.signalId+' · '+c.baselineModelId+' → 후보 '+c.candidateModelId+' '+c.proposedVersion);
 line(root,'p','후보 등록 '+c.registeredAt+' · '+c.hypothesis);
 line(root,'p','기존 모델 6개·핵심지표 40개·위험분야 16개 유지. 입력한 이력은 실제 승인이나 적용을 증명하지 않습니다.');
 const outcomes={insufficient:'판정 근거 부족','tradeoff-or-worse':'일부 성과 악화','descriptive-improvement':'표본 내 개선','no-improvement':'개선 미관측'};
 const actions={review:'검토','retain-research':'연구 보존','request-approval':'승인 요청 기록','withdraw-request':'요청 철회','record-external-reference':'외부 참조 기록 (미검증)'};
 for(const a of r.attempts){
  const box=line(root,'details','');box.dataset.researchAttempt=a.id;
  line(box,'summary',a.reviewedAt+' · '+researchIndexLabel(a.ticker)+' · '+outcomes[a.outcome]);
  line(box,'p',(a.mode==='historical-simulation'?'과거 모의':'발행 입력자료')+' · 설계 고정 시점까지 등록 '+(a.timing.registeredByLock?'예':'아니요'));
  line(box,'p','설계 고정 당시 개발 결과 '+a.timing.developmentKnown+'/'+a.development.n+'건 · 검증 기간 종료 '+(a.closed?'예':'아니요')+' · 표본 기준 '+(a.coverage?'충족':'미달'));
  line(box,'p','앞선 성과 계산과 같은 지수의 결과 관측일이 겹치는 검증 기간 '+a.timing.holdoutReused.length+'건 · 중복이 없어도 독립성 미확인');
  if(a.timing.holdoutReused.length)line(box,'p','중복 기간 기준일 '+a.timing.holdoutReused.join(', '));
  for(const s of [a.development,a.holdout]){
   const title=s.split==='development'?'개발':'검증';
   line(box,'p',title+' 공통 '+s.n+'/'+s.planned+'건'+(s.n?' · 평균 절대오차 감소 '+num(s.maeImprovement)+'%p · Brier 감소 '+num(s.brierImprovement):' · 비교 불가'));
  }
  renderAttemptEvidence(box,a);
  const detail=line(box,'details','');line(detail,'summary','설계·이력 확인');
  detail.style.overflowWrap='anywhere';
  line(detail,'p','설계 해시 '+a.designHash);
  for(const e of r.history.filter(e=>e.attemptId===a.id))line(detail,'p',e.sequence+' · '+e.recordedAt+' · '+actions[e.action]+' · '+e.reason+(e.proposedEffectiveDate?' · 제안일 '+e.proposedEffectiveDate:''));
 }
}

function renderSensitivity(parent,x){
 const detail=line(parent,'details','');detail.dataset.contributionSensitivity='local';
 detail.style.overflowWrap='anywhere';
 line(detail,'summary','한 기간씩 제외한 기여도 · 공통 '+x.n+'건');
 line(detail,'p','양수는 오차 감소입니다. 제외한 기간을 다른 기간으로 채우지 않습니다. 통계적 유의성이나 모델 채택을 판정하지 않습니다.');
 if(x.n<2)line(detail,'p','남는 표본이 없어 한 건 제외 비교 보류');
 else for(const [name,m,unit] of [['평균 절대오차',x.mae,'%p'],['Brier',x.brier,'']]){
  line(detail,'h5',name+' 감소 · 전체 '+num(m.full)+unit);
  line(detail,'p','한 건 제외 범위 '+num(m.min)+unit+' ~ '+num(m.max)+unit+' · 부호 반전 '+m.reversals.length+'건 · 동률 전환 '+m.ties.length+'건 · 동률 해소 '+m.departures.length+'건');
  for(const [label,rows] of [['반전',m.reversals],['동률 전환',m.ties],['동률 해소',m.departures]]){
   for(const r of rows)line(detail,'p',r.anchor+' ~ '+r.end+' 제외 · '+label+' · '+num(r.remaining)+unit);
  }
 }
 line(detail,'p','목표 지수와 급락 확률의 오차 변화 방향이 서로 다른 기간 '+x.discordant.length+'건');
 for(const r of x.discordant)line(detail,'p',r.anchor+' ~ '+r.end+' · 절대오차 감소 '+num(r.mae)+'%p · Brier 감소 '+num(r.brier));
}

function renderAttemptEvidence(parent,a){
 const box=line(parent,'details','');box.dataset.attemptEvidence=a.id;
 box.style.overflowWrap='anywhere';
 const labels={'delayed-record':'발행 시각보다 늦은 예측 또는 경보 기록 포함','late-registration':'설계 고정 후 등록','late-development':'고정 시점 개발 결과 미확보',
  'previously-known-outcome':'이전 평가에서 제외됐으나 급락 여부가 확인된 구간과 중첩',
  reuse:'앞선 검토의 관측일 재사용','open-holdout':'검증 기간 미종료',
  'development-missing':'개발 기간 누락','holdout-missing':'검증 기간 누락',
  'development-small':'개발 표본 부족','holdout-small':'검증 표본 부족','undefined-metric':'산출 불가 지표 존재'};
 const metrics={maeImprovement:'평균 절대오차 감소',directionRateImprovement:'방향 일치율 증가',
  brierImprovement:'Brier 감소',recallChange:'포착률 증가',falsePositiveRateChange:'오경보율 감소',missRateChange:'미탐률 감소'};
 const state={unknown:'미산출',better:'개선',worse:'악화',tie:'동률'};
 line(box,'summary','판정 사유와 지표별 변화');
 line(box,'p',a.reasons.length?a.reasons.map(x=>labels[x]).join(' · '):'입력 표본과 시점 조건 충족 · 독립 검증 전');
 line(box,'p','설계 고정 당시 개발 → 검증 순입니다. 양수는 개선입니다. 포착률과 미탐률은 같은 급락 사례를 사용합니다.');
 for(const x of a.effects){
  const format=v=>v===null?'미산출':x.key==='brierImprovement'?num(v):num(v*(x.key==='maeImprovement'?1:100))+'%p';
  line(box,'p',metrics[x.key]+' · '+format(x.before)+' → '+format(x.after)+' · '+state[x.direction]+(x.reversal?' · 방향 반전':''));
 }
 if(a.mode==='declared-issued'){
  const section=line(box,'details','');section.dataset.atIssueComparison=a.id;
  line(section,'summary','예측과 경보가 모두 발행 시각에 기록된 구간 · 지연 제외 '+a.timing.delayed.length+'건');
  line(section,'p','기준·후보 양쪽의 발행 시각과 기록 시각이 일치한 구간만 따로 봅니다. 입력한 시각의 진위는 미확인입니다.');
  const metric=(v,scale=1,suffix='')=>v===null?'미산출':num(v*scale)+suffix;
  for(const [i,s] of a.atIssue.entries()){
   const title=i===0?'개발':'검증',all=i===0?a.development:a.holdout;
   line(section,'p',title+' · 시각 일치 '+s.n+'/'+all.n+'건 · 급락 '+s.eventCount+'건 · 비급락 '+s.nonEventCount+'건');
   line(section,'p','평균 절대오차 감소 '+metric(s.maeImprovement,1,'%p')+' · 방향 일치율 증가 '+metric(s.directionRateImprovement,100,'%p')+' · Brier 감소 '+metric(s.brierImprovement));
   line(section,'p','포착률 변화 '+metric(s.recallChange,100,'%p')+' · 오경보율 변화 '+metric(s.falsePositiveRateChange,100,'%p'));
   const dates=a.timing.delayed.filter(x=>x.split===s.split).map(x=>x.anchor);
   if(dates.length)line(section,'p',title+' 지연 기준일 '+dates.join(', '));
  }
 }
 const fresh=a.timing.untouched;
 line(box,'p','이 검토 이력에서 성과 계산에 처음 사용한 검증 구간 '+fresh.n+'건 · 급락 '+fresh.events+'건 · 재사용 '+a.timing.reuse.length+'건');
 line(box,'p','처음 사용한 구간의 평균 절대오차 감소 '+(fresh.maeImprovement===null?'미산출':num(fresh.maeImprovement)+'%p')+' · 참고용이며 재사용 판정은 유지됩니다.');
 const f=a.timing.firstUseEffects;
 const rate=v=>v===null?'미산출':num(100*v)+'%p';
 line(box,'p','첫 사용 구간 · 방향 일치율 증가 '+rate(f.directionRateImprovement)+' · Brier 감소 '+(f.brierImprovement===null?'미산출':num(f.brierImprovement)));
 line(box,'p','급락 '+fresh.events+'건의 포착률 증가 '+rate(f.recallChange)+' · 비급락 '+(fresh.n-fresh.events)+'건의 오경보율 감소 '+rate(f.falsePositiveRateReduction));
 const {priorOutcomes,noPriorOutcome}=a.timing;
 line(box,'p','기존 성과 표본과 이전에 급락 여부가 확인된 제외 표본을 모두 빼면 '+noPriorOutcome.n+'건 · 급락 '+noPriorOutcome.events+'건입니다. 독립성은 확인되지 않았습니다.');
 for(const r of priorOutcomes){
  const item=line(box,'details','');item.dataset.priorOutcome=r.anchor;
  line(item,'summary',r.anchor+' · 앞서 결과가 확인된 제외 구간과 겹친 관측일 '+r.matches.length+'개');
  if(r.matches.some(m=>m.partial))line(item,'p','일부 관측에서 이미 급락 기준 충족 · 누락일은 제외하고 최초 도달일은 판단하지 않습니다.');
  for(const m of r.matches){
   const split=m.split==='development'?'개발':m.split==='holdout'?'검증':'구간 밖 또는 경계';
   line(item,'p',m.date+' · 이전 평가 '+m.attemptId+' · '+split+' 기준일 '+m.anchor);
  }
 }
 for(const r of a.timing.reuse){
  const item=line(box,'details','');
  line(item,'summary',r.anchor+' 검증 구간 · 재사용 관측일 '+r.matches.length+'개');
  for(const m of r.matches)line(item,'p',m.date+' · 최초 사용 '+m.attemptId+' · '+(m.split==='development'?'개발':'검증')+' 기준일 '+m.anchor);
 }
 if(a.holdout.n)renderSensitivity(box,a.holdout.sensitivity);
}

function mountLedgerComparison(current,asOf,token){
 const panel=line($('wrMetrics'),'details','');panel.id='wrLedgerCompare';
 line(panel,'summary','이전 연구 검토 이력과 대조');
 line(panel,'p','같은 연구의 이전 JSON을 선택하세요. 두 파일의 기록만 비교하며 실제 승인, 원본 진위, 변경 방지 여부는 확인할 수 없습니다.');
 const label=line(panel,'label','이전 이력 선택 (8MB 이하)');
 const input=document.createElement('input');input.type='file';input.accept='.json';label.append(input);
 const reset=line(panel,'button','이전 이력 지우기');reset.type='button';
 const status=line(panel,'p','');status.setAttribute('role','status');
 const out=line(panel,'div','');out.style.overflowWrap='anywhere';
 const names={same:'두 파일의 기록 일치',extended:'기존 기록 유지 · 뒤에 추가',modified:'기존 기록 변경 또는 누락',
  backdated:'추가 평가 시각이 이전 이력의 마지막 기록보다 늦지 않음','different-context':'대조 보류 · 연구 조건 다름'};
 const fields={models:'모델 구성',coreIds:'핵심지표',domainIds:'위험분야',weightsHash:'가중치 식별값',id:'식별자',
  signalId:'신호',definitionHash:'정의 식별값',baselineModelId:'기준 모델',candidateModelId:'후보 모델',
  proposedVersion:'제안 버전',proposedParametersHash:'제안 변수 식별값',registeredAt:'등록 시각',hypothesis:'가설',
  reviewedAt:'평가 시각',evidence:'평가 근거',sequence:'순번',action:'조치',recordedAt:'기록 시각',attemptId:'연결 평가',
  reason:'사유',proposedEffectiveDate:'제안 적용일',reference:'외부 참조'};
 const describe=keys=>keys.map(k=>fields[k]).join(', ');
 let version=0;
 const clearPrevious=()=>{version++;out.replaceChildren();status.textContent='';input.value='';};
 reset.onclick=clearPrevious;
 input.onchange=async()=>{
  const f=input.files[0];clearPrevious();const seq=version;
  if(!f)return;
  if(!f.size||f.size>8000000){status.textContent='파일 크기를 확인하세요.';return;}
  try{
   const raw=await f.text();
   if(token!==epoch||version!==seq||!panel.isConnected||!$('wrConsent').checked)return;
   const x=compareAdoptionLedgers(JSON.parse(raw),current,{consent:true,asOf});
   status.textContent=names[x.status]+' · 기존 모델 유지';
   if(x.changes){
    if(x.changes.classification)line(out,'p','자료 분류가 다릅니다.');
    if(x.changes.registry.length)line(out,'p','기존 구성 차이 · '+describe(x.changes.registry));
    if(x.changes.candidate.length)line(out,'p','연구 후보 차이 · '+describe(x.changes.candidate));
    return;
   }
   for(const [title,r] of [['평가',x.attempts],['이력',x.history]]){
    line(out,'p',title+' '+r.before+' → '+r.after+'건 · 같은 순번 변경 '+r.changed.length+'건 · 끝부분 누락 '+r.missing+'건 · 뒤쪽 추가 '+r.extra+'건');
    for(const row of r.changed)line(out,'p',title+' '+row.position+'번 · '+describe(row.fields));
   }
   if(x.earlier.length)line(out,'p','이전 마지막 기록 '+x.last+' 이전 또는 동시 평가 · '+x.earlier.join(', '));
  }catch{if(token===epoch&&version===seq)status.textContent='대조 보류 · 이전 파일의 형식과 검토 이력을 확인하세요.';}
 };
}

import {showWindowEvidence} from './warning-window-evidence.mjs';
import {researchModelLabel} from './phase2-research-display.mjs';
import {extendTrackingObservations,TRACKING_OBSERVATION_FORMAT,reviewDirectionalTracking,readTrackingObservationPacket} from '../analysis/shared-directional-tracking.mjs';
import {researchPeriodLabel} from '../analysis/phase2-common-contracts.mjs';
const $=id=>document.getElementById(id),line=(root,tag,s)=>{const e=document.createElement(tag);e.textContent=s;root.append(e);return e;};
const num=v=>Number.isFinite(v)?v.toFixed(2)+'%':'미확인';
const indexLabels={NDX:'나스닥100 (NDX)',SPX:'S&P500 (SPX)'};
const statuses={pending:'기간 미종료','missing-observation':'관측 누락','observed-candidate':'관측 비교 후보'};
let epoch=0,accepted=null;
function clear(){epoch++;$('dtResults').replaceChildren();$('dtStatus').textContent='추적 자료 미연결 · 실제 경보 추적 0건';$('dtRun').disabled=!$('dtConsent').checked||!$('dtSnapshot').files.length;}
function reset(){accepted=null;$('dtExtend').checked=false;$('dtExtend').disabled=!$('dtConsent').checked; $('dtSnapshot').value=$('dtObservations').value='';$('dtSnapshot').disabled=$('dtObservations').disabled=!$('dtConsent').checked;clear();}
$('dtConsent').onchange=reset;$('dtClear').onclick=()=>{$('dtConsent').checked=false;reset();};
$('dtSnapshot').onchange=()=>{accepted=null;$('dtObservations').value='';clear();};
$('dtExtend').onchange=()=>{accepted=null;clear();};
$('dtObservations').onchange=()=>{
 clear();
 if(accepted&&$('dtExtend').checked&&$('dtObservations').files.length)$('dtRun').click();
};
$('dtRun').onclick=async()=>{clear();const g=epoch;try{
 const sf=$('dtSnapshot').files[0],of=$('dtObservations').files[0];if(!$('dtConsent').checked||!sf||sf.size>250000||(of&&of.size>1000000))throw Error('추적 파일 및 이용조건 확인');
 $('dtRun').disabled=true;const raw=await sf.text(),s=JSON.parse(raw),o=of?JSON.parse(await of.text()):null;if(g!==epoch||!$('dtConsent').checked)return;
 const opt={asOf:new Date().toISOString(),consent:true};
 let update=null,r;
 if($('dtExtend').checked){
  if(accepted&&accepted.raw!==raw)throw Error('사전 기록이 변경되었습니다. 사전 파일을 다시 선택하세요.');
  const empty={format:TRACKING_OBSERVATION_FORMAT,ticker:s.packet?.plan?.ticker,anchor:s.anchor,horizon:s.packet?.plan?.horizon,observations:[]};
  update=extendTrackingObservations(s,accepted?.packet??empty,of?o:empty,opt);
  r=update.review;
  accepted={raw,packet:update.packet};
 }else r=of?readTrackingObservationPacket(s,o,opt):reviewDirectionalTracking(s,[],opt);
 const root=$('dtResults');$('dtStatus').textContent=indexLabels[r.ticker]+' · '+(r.direction==='up'?'급등':'급락')+' · 기준 '+r.anchor+' · 기록 '+r.recordedAt+' · 실제 경보 추적 0건';
 if(update){
  const msg='누적 '+update.packet.observations.length+'건 · 추가 '+update.added+'건 (이전 공백 '+update.backfilled+'건) · 중복 제외 '+update.repeated+'건';
  line(root,'p',msg+' · 이번 입력으로 비교 가능해진 구간 '+(update.completed.map(n=>n+'관측일').join(', ')||'없음')).id='dtUpdate';
 }
 const pre=r.original,comparison=pre.comparison;
 const original=line(root,'details','');original.id='dtOriginal';original.style.overflowWrap='anywhere';
 line(original,'summary','사전 근거와 모델별 판단 확인');
 line(original,'p','입력된 발행 시각 '+pre.issuedAt+' · 자료 기준 '+comparison.inputAvailableThrough);
 line(original,'p','계획 '+pre.targetFrom+' ~ '+pre.targetTo+' · 입력 출처 '+comparison.sourceRef);
 line(original,'p','기준 종가 '+pre.referenceClose+' · 기간 중 종가 '+Number(comparison.boundary.toPrecision(12))+(pre.direction==='up'?' 이상':' 이하'));
 for(const [label,key] of [['근거','rationale'],['반대 근거','counterEvidence'],['무효화 조건','invalidation']])
  line(original,'p',label+' · '+pre.context[key]);
 line(original,'p','경보 판단 기준 '+num(100*pre.decisionThreshold)+' · 입력 확률은 독립 검증 전입니다.');
 for(const m of pre.declaredModelResults){
  line(original,'p',researchModelLabel(m.modelId)+' · '+m.modelVersion+' · '+num(100*m.declaredProbability)+' · '+(m.thresholdMet?'기준 충족':'기준 미달')+' · 기록 '+m.recordedAt);
 }
 const agreement={all:'모두 충족',none:'모두 미달',split:'모델별 판단 엇갈림'};
 line(original,'p',comparison.agreement===null?'판단 일치 비교 보류'+(!comparison.sameInput?' · 입력 자료 다름':'')+(!comparison.atIssue?' · 기록 시각 차이':''):agreement[comparison.agreement]);
 const states={'not-reached':'기간 중 미도달','at-end':'종료 시점에도 충족','inside-only':'기간 중 도달 후 종료 시 미충족'};
 line(root,'p','기준일 대비 '+(r.direction==='up'?'상승':'하락')+' '+num(r.movePct)+' 기준 · 같은 경보의 누적 구간입니다.');
 for(const c of r.checkpoints){
  const a=line(root,'article',''),label=researchPeriodLabel(c.count)??'기존 연구기간';
  line(a,'h4',label+' ('+c.count+'관측일) · '+r.anchor+' ~ '+c.end+' · '+statuses[c.status]);
  if(!c.movement){
   line(a,'p','종료 전 관측일 '+c.openCount+'건 · 지난 관측일 누락 '+c.missingCount+'건'+(c.firstMissing?' · 첫 누락 '+c.firstMissing:''));
   continue;
  }
  const m=c.movement;
  line(a,'p','종료 '+num(c.terminalReturnPct)+' · 최저 '+num(c.minimumReturnPct)+' ('+m.minimumDate+') · 최고 '+num(c.maximumReturnPct)+' ('+m.maximumDate+')');
  line(a,'p',m.intervalStart+'부터 이번 구간 종료일까지 '+num(m.intervalReturnPct));
  line(a,'p',states[m.state]+(m.firstHit?' · 최초 기준 충족 '+m.firstHit:''));
  line(a,'p','구간 전체 자료 가용 시각(입력 기준) '+m.knownAt);
 }
 const span=r.spans;
 const stop={end:'계획 기간 종료',pending:'관측 대기',gap:'자료 누락으로 집계 중단'};
 const summary=line(root,'div','');summary.id='dtSpans';
 line(summary,'h4','급등·급락 기준의 연속 충족 구간');
 line(summary,'p','기준일 이후 연속 자료 '+span.count+'건 · '+stop[span.stop]+(span.next?' ('+span.next+')':''));
 if(span.count){
  line(summary,'p',span.through+'까지 충족 '+span.hitCount+'개 관측일 · '+span.runs.length+'구간 · 최장 '+span.longest+'개 관측일');
  line(summary,'p','기준을 벗어난 종가가 확인될 때만 구간을 닫습니다. 각 구간은 새 경보나 별도 적중으로 세지 않습니다.');
  for(const x of span.runs){
   const detail=line(summary,'details','');
   line(detail,'summary',x.start+' ~ '+x.last+' · '+x.length+'개 관측일 · '+(x.exit?'기준 이탈 '+x.exit:'이탈 미확인'));
   line(detail,'p','기준일 대비 최대 '+(r.direction==='up'?'상승':'하락')+' '+num(x.peakChangePct)+' · '+x.peakDate);
   line(detail,'p','입력 자료로 시작을 확인할 수 있는 시각 '+x.startKnownAt);
   if(x.exit)line(detail,'p','입력 자료로 이탈을 확인할 수 있는 시각 '+x.exitKnownAt);
  }
 }
 if(r.rangeReview){
  const x=r.rangeReview,states={unknown:'비교 보류',below:'하한 미만',inside:'범위 안',above:'상한 초과'};
  line(root,'h4','기간 말 예상 범위와 종가 비교');
  line(root,'p','직접 입력 '+x.lowPct+'% ~ '+x.highPct+'% · 종가 변동률 '+num(x.terminal)+' · '+states[x.result]);
  line(root,'p','불확실성 · '+x.uncertainty).style.overflowWrap='anywhere';
  line(root,'p','기간 중 급등·급락 판정과 분리하며 모델 성과에 합산하지 않습니다.');
 }
 const a=r.cohort.audit[0];
 const dates=line(root,'details','');dates.id='dtPlanCoverage';
 line(dates,'summary','원래 관측 계획과 미확보 날짜 확인');
 showWindowEvidence(dates,a,r.direction==='up'?'급등':'급락');
 line(root,'h4','원래 계획 기간의 모델별 판정');
 if(!r.decisions.length)line(root,'p','전체 기간 판정 보류');
 else{
  line(root,'p','공통 표본 1건 · 중간 구간은 별도 표본에서 제외');
  if(a.firstHitDate)line(root,'p','최초 기준 충족 '+a.firstHitDate+' (제'+a.firstHitSession+' 관측일) · 선행 종가까지 확인 가능 '+a.confirmedAt);
  const names={hit:'적중',miss:'미탐','false-alarm':'오경보','correct-negative':'정상 미경보'};
  for(const d of r.decisions){
   const lead=d.leadHours===null?'':' · 경보 기록부터 충족 종가 공개까지 '+d.leadHours.toFixed(1)+'시간 · 선행 자료 포함 확인까지 '+d.hoursToConfirmation.toFixed(1)+'시간';
   line(root,'p',researchModelLabel(d.modelId)+' · '+d.version+' · '+names[d.result]+lead).style.overflowWrap='anywhere';
  }
 }
 line(root,'p','실제 거래일·출처·사전발행 독립 검증 전 · 모델 반영 및 경보 없음');
 }catch(e){if(g===epoch)$('dtStatus').textContent='검토 보류: '+e.message;}finally{if(g===epoch)$('dtRun').disabled=false;}};
reset();

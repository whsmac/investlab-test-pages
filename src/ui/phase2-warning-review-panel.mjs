import {reviewLocalWarningRegimes} from '../analysis/phase2-warning-regime.mjs';
const $=id=>document.getElementById(id);
let epoch=0;
const line=(r,tag,s)=>{const x=document.createElement(tag);x.textContent=s;r.append(x);return x;};
const pct=v=>v===null?'미확인':(100*v).toFixed(1)+'%';
const num=v=>v===null?'미확인':v.toFixed(2);
const status={'paired':'공통 평가 포함','overlap':'계획 기간 중복','baseline-unavailable':'기준자료 미확보','pending':'기간 미종료','missing-observation':'종가 누락','missing-issue':'예측 누락','reference-mismatch':'기준 종가 불일치'};
function clear(){++epoch;$('wrFile').value='';$('wrStatus').textContent='로컬 검토자료 미연결 · 실제 평가 0건';$('wrMetrics').replaceChildren();$('wrAudit').replaceChildren();$('rgStatus').textContent='급락 검토 JSON 미연결 · 실제 평가 0건';$('rgSegments').replaceChildren();$('rgAudit').replaceChildren();}
$('wrConsent').onchange=()=>{clear();$('wrFile').disabled=!$('wrConsent').checked;};
$('wrClear').onclick=()=>{$('wrConsent').checked=false;$('wrFile').disabled=true;clear();};
$('wrFile').onchange=async()=>{
 const f=$('wrFile').files[0];clear();const token=epoch;
 try{
  if(!f||f.size>8000000||!$('wrConsent').checked)throw Error('파일 및 이용조건 확인');
  const p=JSON.parse(await f.text());if(token!==epoch||!$('wrConsent').checked)return;
  const regimes=reviewLocalWarningRegimes(p,{consent:true,asOf:new Date().toISOString()}),r=regimes.base;
  $('wrStatus').textContent=(r.ticker==='NDX'?'나스닥100':'S&P500')+' · '+(r.mode==='declared-issued'?'발행 입력자료 (검증 전)':'과거 모의예측')+' · '+r.horizon+' 입력 관측일 내 기준 종가 대비 -'+r.dropPct+'% · 후보 경보 기준 '+pct(r.decisionThreshold)+' · 공통 '+r.pairedCount+'/'+r.plannedCount+'건 (급락 '+r.eventCount+' / 미충족 '+r.nonEventCount+') · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족')+' · 실제 평가 0건';
  for(const m of r.metrics){
   const a=line($('wrMetrics'),'article','');line(a,'h3',m.modelId+' · '+m.version);
   line(a,'p','포착 '+m.tp+' / 미탐 '+m.fn+' / 오경보 '+m.fp+' / 기준 미충족·미경보 '+m.tn+'건');
   line(a,'p','급락 포착률 '+pct(m.recall)+' · 미탐률 '+pct(m.missRate)+' · 경보 적중률 '+pct(m.precision));
   line(a,'p','비급락 구간 오경보율 '+pct(m.falsePositiveRate)+' · 전체 경보 중 오경보 비율 '+pct(m.falseDiscoveryRate));
   line(a,'p','평균 선행 관측일 '+num(m.meanLeadSessions)+' (포착 '+m.leadCount+'건) · Brier '+num(m.brier));
  }
  for(const a of r.audit.slice(0,100))line($('wrAudit'),'p',a.anchor+' → '+a.end+' · '+status[a.status]+(a.firstHitDate?' · 최초 기준 충족 '+a.firstHitDate+' (제'+a.firstHitSession+' 관측일)':''));
  if(r.audit.length>100)line($('wrAudit'),'p','최초 100개 계획 표시');

  $('rgStatus').textContent=(r.ticker==='NDX'?'나스닥100':'S&P500')+' · '+(r.mode==='declared-issued'?'발행 입력자료 (검증 전)':'과거 모의예측')+' · 공통 '+r.pairedCount+'건 중 환경 분류 '+regimes.classifiedCount+'건 / 미확인 '+regimes.unknownCount+'건 · 실제 평가 0건';
  const names={UP_LOWER:'상승 · 상대적 저변동성',UP_HIGH:'상승 · 고변동성',SIDEWAYS_LOWER:'횡보 · 상대적 저변동성',SIDEWAYS_HIGH:'횡보 · 고변동성',DOWN_LOWER:'하락 · 상대적 저변동성',DOWN_HIGH:'하락 · 고변동성',UNKNOWN:'환경 미확인'};
  const reason={'insufficient-history':'61개 입력 관측자료 부족','late-history':'입력 기준시점 이후 확보','nonfinite':'계산 불가','local-classified':'로컬 분류'};
  for(const s of regimes.segments){
   const tr=document.createElement('tr');tr.dataset.bucket=s.bucket;$('rgSegments').append(tr);
   for(const value of [names[s.bucket],s.n,s.eventCount,s.nonEventCount,s.bucket==='UNKNOWN'?'환경 미확인':s.minimumSampleMet?'로컬 기술통계':'표본 부족'])line(tr,'td',String(value));
   const td=line(tr,'td','');const detail=line(td,'details','');line(detail,'summary','모델별 성과');
   for(const m of s.metrics)line(detail,'p',m.modelId+' · '+m.version+' · 포착 '+pct(m.recall)+' · 미탐 '+pct(m.missRate)+' · 오경보 '+pct(m.falsePositiveRate)+' · Brier '+num(m.brier)+' · 선행 관측일 '+num(m.meanLeadSessions)+' (포착 '+m.leadCount+'건)');
  }
  for(const a of regimes.assignments.slice(0,100))line($('rgAudit'),'p',a.anchor+' · '+names[a.bucket]+' · '+reason[a.reason]+' · 60구간 수익률 '+num(a.trendReturnPct)+'% · 20구간 연율화 변동성 '+num(a.volPct)+'%');
  if(regimes.assignments.length>100)line($('rgAudit'),'p','최초 100건 표시');

 }catch(e){if(token===epoch)$('wrStatus').textContent='등록 보류: '+e.message;}
};
clear();

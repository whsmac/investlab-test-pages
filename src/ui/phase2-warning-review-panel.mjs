import {reviewWarningCohort} from '../analysis/phase2-warning-review.mjs';
const $=id=>document.getElementById(id);
let epoch=0;
const line=(r,tag,s)=>{const x=document.createElement(tag);x.textContent=s;r.append(x);return x;};
const pct=v=>v===null?'미확인':(100*v).toFixed(1)+'%';
const num=v=>v===null?'미확인':v.toFixed(2);
const status={'paired':'공통 평가 포함','overlap':'계획 기간 중복','baseline-unavailable':'기준자료 미확보','pending':'기간 미종료','missing-observation':'종가 누락','missing-issue':'예측 누락','reference-mismatch':'기준 종가 불일치'};
function clear(){++epoch;$('wrFile').value='';$('wrStatus').textContent='로컬 검토자료 미연결 · 실제 평가 0건';$('wrMetrics').replaceChildren();$('wrAudit').replaceChildren();}
$('wrConsent').onchange=()=>{clear();$('wrFile').disabled=!$('wrConsent').checked;};
$('wrClear').onclick=()=>{$('wrConsent').checked=false;$('wrFile').disabled=true;clear();};
$('wrFile').onchange=async()=>{
 const f=$('wrFile').files[0];clear();const token=epoch;
 try{
  if(!f||f.size>8000000||!$('wrConsent').checked)throw Error('파일 및 이용조건 확인');
  const p=JSON.parse(await f.text());if(token!==epoch||!$('wrConsent').checked)return;
  const r=reviewWarningCohort(p,{consent:true,asOf:new Date().toISOString()});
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
 }catch(e){if(token===epoch)$('wrStatus').textContent='등록 보류: '+e.message;}
};
clear();

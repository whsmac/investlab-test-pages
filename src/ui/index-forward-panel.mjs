import {researchObservationPeriod} from './phase2-research-display.mjs';
import {initIndexOperations,renderReadiness} from './index-operations-panel.mjs';
import {initIndexForwardHistory} from './index-forward-history-panel.mjs';
import {validateIndexForwardSummary} from '../analysis/index-forward-summary.mjs';
const $=id=>document.getElementById(id);
const names={historical:'단순 과거 통계',price:'가격형',technical:'기술형',joint:'두 지수 연계형',jointRestricted:'연계형 (시장환경 공통 후보)',jointMacro:'시장환경형'};
const fmt=(v,d=2)=>Number.isFinite(v)?v.toFixed(d):'—';
const ratio=(a,b)=>b?fmt(100*a/b,1)+'%':'—';
export async function initIndexForwardPanel(){
 const status=$('indexForwardStatus'),counts=$('indexForwardCounts'),body=$('forwardMetrics'),bars=$('forwardBars');
 const controls=['forwardIndex','forwardWindow','forwardHorizon','forwardThreshold','forwardCohort'].map($);controls.forEach(x=>x.disabled=true);
 try{
  const res=await fetch('./research/index-forward-summary.json',{credentials:'omit',cache:'no-store',redirect:'error'});if(!res.ok)throw Error('미게시');
  const raw=await res.text();if(raw.length>150000)throw Error('size');const d=validateIndexForwardSummary(JSON.parse(raw));
  status.textContent='사전 고정 기록 '+d.recordCount+'회 · 최신 기준일 '+(d.latestSession??'없음')+' · 실제 경보 비활성';
  for(const h of [5,10,20]){const box=document.createElement('div'),a=document.createElement('span'),b=document.createElement('strong');box.className='metric';a.textContent=researchObservationPeriod(h)+' 만기 / 비중복';b.textContent=d.horizons[h].matured+' / '+d.horizons[h].nonoverlap;box.append(a,b);counts.append(box);}
  const draw=()=>{body.replaceChildren();bars.replaceChildren();
   const [k,w,h,t,cohort]=controls.map(x=>x.value),s=d.horizons[h].series[k][w],macro=cohort==='macro',n=macro?s.macroPaired:s.paired,models=macro?s.macroModels:s.models,events=models.historical.risk[t].tp+models.historical.risk[t].fn;
   $('forwardSample').textContent='공통 비중복 표본 '+n+'건 · 실제 하락 '+events+'건 · '+(n<30||events<10?'표본 부족 · 우수 모델 선정 보류':'초기 표본 기준 충족 · 별도 성능 승인 필요');
   const max=Math.max(0,...Object.values(models).map(m=>m.mae??0));
   for(const [key,m] of Object.entries(models)){
    const r=m.risk[t],tr=document.createElement('tr');
    for(const v of [names[key],fmt(m.mae),fmt(r.brier,4),ratio(r.tp,r.tp+r.fn),ratio(r.fp,r.fp+r.tn)]){const td=document.createElement('td');td.textContent=v;tr.append(td);}body.append(tr);
    if(n&&max>0){const row=document.createElement('div'),title=document.createElement('p'),track=document.createElement('div'),bar=document.createElement('div');title.className='muted';title.style.margin='8px 0 3px';title.textContent=names[key]+' · '+fmt(m.mae)+' %p';track.style.cssText='height:9px;background:#25354d;border-radius:4px;overflow:hidden';bar.style.cssText='height:100%;background:#80b6ff;width:'+100*m.mae/max+'%';track.append(bar);row.append(title,track);bars.append(row);}
   }
   renderReadiness(d,k,w,h,t,macro);
   if(!n)bars.textContent='아직 평가가 완료된 공통 표본이 없어 오차 그래프를 표시하지 않습니다.';
  };
  controls.forEach(x=>{x.disabled=false;x.onchange=draw;});draw();
 }catch{status.textContent='미게시 또는 검증 자료 조회 실패 · 기존 연구 화면은 정상 사용 가능';$('forwardSample').textContent='평가 결과 없음';}
}

initIndexForwardHistory();

initIndexOperations();

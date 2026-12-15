import {readLaborReadiness,MAX_LABOR_READINESS_BYTES} from '../analysis/phase2-labor-sector-readiness-review.mjs';
const $=id=>document.getElementById(id);
const panel=$('laborReadinessStudy'),consent=$('lrConsent'),file=$('lrFile'),root=$('lrOutput'),status=$('lrStatus');
const tab=panel.closest('[role=tabpanel]');
const add=(p,t,v)=>{const e=document.createElement(t);e.textContent=String(v??'');p.append(e);return e;};
let epoch=0;
const reasonLabels={'labor:no-prior-publication':'이전 실업률 발표 없음','labor:edition-gap-or-order':'실업률 발표판 누락·순서 오류','labor:availability-missing-or-late':'실업률 가용일 미확인·지연','labor:availability-order':'실업률 가용일 순서 오류','labor:missing-value':'실업률 수치 결측','joint:base-excluded':'기준 업종 또는 연구창 제외','joint:rate-missing-or-late':'금리 자료 결측·지연','joint:rate-numeric-range':'금리 수치 범위 오류','missing-or-late':'업종 자료 결측·지연','numeric-range':'업종 수치 범위 오류'};
function clear(message='자료 미연결'){++epoch;file.value='';root.replaceChildren();status.textContent=message;file.disabled=!consent.checked||tab.hidden;}
function reset(){consent.checked=false;clear();}
function render(r){
 add(root,'p',(r.classification==='synthetic'?'합성 예시 자료':'사용자 제공 미검증 자료')+' · 독립 실증 0건 · 원본 및 최초 가용시점 미검증');
 add(root,'p','연구 기준일 '+r.cutoff+' · 비교지수 '+r.benchmarkId+' · '+(r.returnBasis==='price'?'가격 수익률':'총수익률')+' · 월간 실업률 시차 '+r.monthLag+'개월');
 add(root,'p','비교 업종 '+r.sectorIds.length+'개: '+r.sectorIds.join(' · '));
 add(root,'p','전체 계획 '+r.plannedCount+'건 · 기간 내 '+r.periods.reduce((s,p)=>s+p.plannedAnchors,0)+'건 · 경계 이탈 '+r.crossBoundaryAnchors.length+'건 · 지정기간 외 '+r.outsidePeriodAnchors.length+'건');
 add(root,'p','전체 유효 분석 사례 '+r.periods.reduce((s,p)=>s+p.includedAnchors,0)+'건 · 기간 내 제외 '+r.periods.reduce((s,p)=>s+p.plannedAnchors-p.includedAnchors,0)+'건');
 add(root,'p','집단별 고유 월간 기간쌍 최소 '+r.minUniqueLaborPairsPerGroup+'건 (연구계획 지정값, 통계적 충분성 아님)');
 for(const p of r.periods){
  const a=add(root,'article','');add(a,'h3',p.id+' · '+p.start+' ~ '+p.end);
  add(a,'p','계획 '+p.plannedAnchors+'건 · 유효 '+p.includedAnchors+'건 · 제외 '+(p.plannedAnchors-p.includedAnchors)+'건');
  add(a,'p','고유 월간 기간쌍 '+p.uniqueLaborPairs+'건 · 반복 기준일 '+p.repeatedLaborAnchors+'건 · 두 집단 공통 월간 기간쌍 '+p.sharedLaborPairsBetweenGroups+'건');
  for(const [key,name] of [['peak-signal','명목금리 고점 신호군'],['control','대조군']]){
   const g=p.groups[key];add(a,'p',name+' · 기준일 '+g.anchors+'건 · 고유 월간 기간쌍 '+g.uniqueLaborPairs+'건 · 반복 '+g.repeatedAnchors+'건 · '+(g.declaredMinimumMet?'지정 최소 충족':'지정 최소 미충족'));
  }
  add(a,'p',p.declaredMinimumsMet?'두 집단 지정 최소 충족 (실증 미검증)':'두 집단 지정 최소 미충족');
  const d=add(a,'details','');add(d,'summary','자료 제외 사유');
  add(d,'p','기준 자료 제외 '+(p.coverage['base-excluded']??0)+'건 · 공통 관측창 제외 '+(p.coverage['incomplete-common-window']??0)+'건');
  for(const [k,v] of Object.entries(p.exclusionReasonCounts))add(d,'p',reasonLabels[k]+' '+v+'건');
  for(const [sid,rs] of Object.entries(p.sectorExclusionCounts))for(const [k,v] of Object.entries(rs))add(d,'p',sid+' · '+reasonLabels[k]+' '+v+'건');
 }
 const d=add(root,'details','');add(d,'summary','기간 경계 및 지정기간 외 기준일');
 add(d,'p','경계 이탈: '+(r.crossBoundaryAnchors.join(' · ')||'없음'));add(d,'p','지정기간 외: '+(r.outsidePeriodAnchors.join(' · ')||'없음'));
 status.textContent='개인 로컬 집계 표시 · 전달 형식 검사만 통과 · 실제 실증 및 모델 적용 아님';
}
consent.addEventListener('change',()=>{if(!consent.checked)reset();else clear('자료 충족도 JSON을 선택하세요');});
$('lrClear').addEventListener('click',reset);
file.addEventListener('change',async()=>{const f=file.files[0];clear('자료 검토 중');const n=epoch;try{
 if(!consent.checked||tab.hidden||!f||!f.size||f.size>MAX_LABOR_READINESS_BYTES)throw Error('invalid');
 const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
 if(n!==epoch||!consent.checked||tab.hidden)return;
 render(readLaborReadiness(raw,{consent:true}));
 }catch{if(n===epoch){root.replaceChildren();status.textContent='표시 보류: 자료 형식, 분모, 이용조건 또는 파일 크기를 확인하세요.';}}
});
// A hide followed by a synchronous show still invalidates an in-flight read.
new MutationObserver(records=>{if(tab.hidden||records.some(r=>r.oldValue===null))reset();}).observe(tab,{attributes:true,attributeFilter:['hidden'],attributeOldValue:true});
window.addEventListener('pagehide',reset);reset();

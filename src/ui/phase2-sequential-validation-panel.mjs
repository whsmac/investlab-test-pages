import {researchIndexLabel} from './phase2-research-display.mjs';
import {validateSequential} from '../analysis/phase2-sequential-validation.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인',pct=x=>Number.isFinite(x)?fmt(100*x)+'%':'미확인';
let data=null,epoch=0;
function clear(){++epoch;$('svFile').value='';$('svOutput').replaceChildren();$('svStatus').textContent=data?'지수 자료 연결 · 검증 조건 파일 선택':'지수 자료 미연결';}
export function setSequentialData(next){data=next;clear();$('svConsent').checked=false;$('svConsent').disabled=!data;$('svFile').disabled=true;}
function table(root,headers){const w=add(root,'div');w.className='wave-scroll';const t=add(w,'table'),h=add(add(t,'thead'),'tr');for(const s of headers)add(h,'th',s);return add(t,'tbody');}
function row(t,values){const tr=add(t,'tr');for(const x of values)add(tr,'td',String(x));}
function draw(r){
 const root=$('svOutput');add(root,'p',researchIndexLabel(r.ticker)+' · '+r.start+' ~ '+r.end+' · 분리일 '+r.split+' · '+r.horizon+' 입력 관측점 · '+(r.outcome==='decline'?'하락':'상승')+' '+r.thresholdPct+'% · '+(r.hikeRestricted?'선언 금리 인상 후 조건군':'전체 입력 관측 구간'));
 add(root,'p','기준 원수치 조건 '+r.rules[0].indicatorId+' '+r.rules[0].direction+' · 복합 조건 '+r.rules.map(x=>x.indicatorId+' '+x.direction).join(' + '));
 if(r.hikeRestricted){
  add(root,'p','분리일 00시(UTC) 전 발표된 인상은 후행 검증에서 제외합니다. 같은 인상의 여러 구간은 독립 사건으로 세지 않습니다.');
  for(const p of r.partitions)add(root,'p',(p.part==='development'?'개발':'후행 검증')+' · 공통 평가 '+p.paired+'구간 · 서로 다른 인상 '+p.pairedHikeCount+'건 · 분리 전 발표 제외 '+p.excludedHikes.carryover+'구간 · 최초 영향일 전 제외 '+p.excludedHikes.pending+'구간');
 }
 if(r.hikeRestricted){
  const pp=v=>v===null?'미산출':fmt(100*v)+'%p';
  add(root,'p','복합 조건의 정확도에서 기준 정확도를 뺀 값입니다. 인상별로 먼저 평균을 내면 관측 구간이 많은 인상의 영향이 줄어듭니다. 한 건씩 뺀 범위는 신뢰구간이 아닙니다.');
  for(const p of r.partitions){
   const a=p.byHike,range=a.omissionRange;
   add(root,'p',(p.part==='development'?'개발':'후행 검증')+' · 구간별 차이 '+pp(p.deltaAccuracy)+' · 인상별 동일 비중 '+pp(a.delta)+' · 한 건씩 제외 '+(range?range.map(pp).join(' ~ '):'미산출'));
   if(!a.events.length)continue;
   const details=add(root,'details');
   add(details,'summary','인상별 오경보 감소와 추가 미탐 '+a.events.length+'건');
   const body=table(details,['인상','구간','정확도 차이','줄어든 오경보','추가 미탐','놓친 평균 선행 관측점','제외 신호 평균 수익률 %','제외 신호 평균 MDD %']);
   for(const e of a.events)row(body,[e.id,e.n,pp(e.delta),e.avoided,e.missed,fmt(e.lostLead),fmt(e.droppedReturn),fmt(e.droppedDrawdown)]);
  }
 }
 const t=table(root,['구간','방식','전체 구간','결과 미확인','신호 미확인','공통 평가 표본','적중 TP','오경보 FP','정상 TN','미탐 FN','정확도','정밀도','탐지율','오경보율','미탐률','적중 평균 선행 관측점','적중 평균 선행 달력일','신호군 평균 기간수익률 %','신호군 평균 MDD %']);
 for(const p of r.partitions){for(const [key,label] of [['baseline','기준 조건'],['combined','복합 조건']]){const m=p[key];row(t,[p.part==='development'?'개발 구간':'후행 검증 구간',label,p.total,p.incomplete,p.unknownSignal,p.paired,m.tp,m.fp,m.tn,m.fn,pct(m.accuracy),pct(m.precision),pct(m.recall),pct(m.falseAlarmRate),pct(m.missRate),fmt(m.meanLeadObservations),fmt(m.meanLeadCalendarDays),fmt(m.meanReturnPct),fmt(m.meanDrawdownPct)]);}add(root,'p',(p.part==='development'?'개발':'후행 검증')+' 복합−기준 정확도 변화 '+(p.deltaAccuracy===null?'미확인':fmt(100*p.deltaAccuracy)+'%p')+' · 오경보율 변화 '+(p.deltaFalseAlarmRate===null?'미확인':fmt(100*p.deltaFalseAlarmRate)+'%p'));}
 const d=add(root,'details');add(d,'summary','구간별 검증 상세 '+r.rows.length+'건');const b=table(d,['구간','기준일','종료일','인상 참조','확보 관측점','결과','기준 신호','복합 신호','조건별 일치','선행 관측점','기간수익률 %','MDD %']);const state=x=>x===null?'미확인':x?'충족':'미충족';for(const x of r.rows)row(b,[x.part==='development'?'개발':'후행',x.date,x.endDate??'미확인',x.hikeId??'—',x.observed,state(x.outcome),state(x.baseline),state(x.combined),x.states.map(state).join(' / '),fmt(x.leadObservations),fmt(x.returnPct),fmt(x.maxDrawdownPct)]);
 $('svStatus').textContent='로컬 순차 검증 계산 · 실자료/거래일/사전등록/독립성 미검증 · 모델 및 경보 반영 금지';
}
$('svConsent').onchange=()=>{clear();$('svFile').disabled=!data||!$('svConsent').checked;};$('svClear').onclick=()=>{clear();$('svConsent').checked=false;$('svFile').disabled=true;};$('svFile').onchange=async()=>{const f=$('svFile').files[0];clear();const n=epoch;try{if(!f||f.size>4000000||!data||!$('svConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!data||!$('svConsent').checked)return;draw(validateSequential(p,data,{consent:true,asOf:new Date().toISOString()}));}catch(e){if(n===epoch)$('svStatus').textContent='검증 보류: '+e.message;}};setSequentialData(null);

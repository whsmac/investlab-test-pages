import {reviewSavedPatterns,MAX_PATTERN_REVIEWS,MAX_REVIEW_BYTES} from '../analysis/phase2-pattern-performance.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {showAuditRows} from './directional-audit-list.mjs';

const get=id=>document.getElementById(id);
const consent=get('savedPatternConsent'),input=get('savedPatternFiles'),date=get('savedPatternThrough');
const output=get('savedPatternResults'),status=get('savedPatternStatus');
const labels={none:'유사 사례 없음',few:'유사 사례 부족 (3건 미만)','no-path':'최초 중앙 경로 없음',
 missing:'조회일 내 후속 기록 없음',partial:'후속 관측 진행 중','observed-gap':'관측 공백',overlap:'앞선 평가 기간과 중복',included:'비교 포함'};
const number=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:4});
const today=()=>new Date().toISOString().slice(0,10);
const add=(root,tag,value)=>{
 const node=document.createElement(tag);node.textContent=value;root.append(node);return node;
};
let generation=0,archives=null;
function clear(){
 generation++;archives=null;input.value='';input.disabled=!consent.checked;
 date.value=date.max=today();date.disabled=!consent.checked;
 output.replaceChildren();status.textContent='개인 연구기록 미연결';
}
function openFromResearch(){
 if(location.hash!=='#savedPatternReview')return;
 const panel=get('savedPatternReview');
 panel.open=true;
 panel.querySelector('summary').focus();
}
openFromResearch();
window.addEventListener('hashchange',openFromResearch);

function showTrajectory(item,points){
 if(!points.length)return;
 const label=add(item,'label','후속 관측일 선택 ');
 const select=add(label,'select','');
 const result=add(item,'p','');
 result.setAttribute('aria-live','polite');
 for(const point of points)add(select,'option',point.step+'번째 · '+point.date).value=String(point.step);
 select.selectedIndex=points.length-1;
 const refresh=()=>{
  const x=points[select.selectedIndex];
  const where={below:'하단 이탈',within:'범위 안',above:'상단 이탈'}[x.position];
  result.textContent=x.date+' · 최초 중앙값 '+number(x.median)+'% · 관측 '+number(x.actual)+'% · 차이 '+number(x.actual-x.median)+'%p · 과거 사례 10~90백분위 '+number(x.p10)+'% ~ '+number(x.p90)+'% ('+where+')';
 };
 select.onchange=refresh;
 refresh();
 add(item,'small','기준일 대비 누적 변동입니다. 관측일을 바꿔도 종료일 집계는 유지됩니다.');
}
function draw(){
 output.replaceChildren();
 if(!archives)return;
 try{
  if(!date.value||date.value>today())throw Error('오늘까지의 조회 종료일을 선택하세요.');
  const r=reviewSavedPatterns(archives,{through:date.value,consent:consent.checked});
  const c=r.config;
  status.textContent=researchIndexLabel(c.ticker)+' · 관측 '+c.window+'일 · 후속 '+c.horizon+'일 · 파일 '+r.archiveFiles+'개 / 연구 '+r.rows.length+'건 중 비교 '+r.eligible+'건';
  const counts=new Map();
  for(const row of r.rows)counts.set(row.status,(counts.get(row.status)??0)+1);
  add(output,'p',[...counts].map(([k,n])=>labels[k]+' '+n+'건').join(' · '));
  if(r.conflicts.length){
   status.textContent+=' · 합산 보류';
   add(output,'p','예측력 판단 보류 · 같은 과거 구간의 경로가 파일마다 다릅니다. 개별 오차만 표시합니다.');
   const details=add(output,'details','');
   add(details,'summary','경로 불일치 '+r.conflicts.length+'건 · 연구 기준일 대조');
   showAuditRows(details,r.conflicts,'경로 불일치',(root,x)=>{
    const reason=x.reason==='source-path-changed'?'사례 가격 경로':'후속 경로 또는 종료일';
    add(root,'p',x.previous+' / '+x.anchor+' · 과거 구간 '+x.start+' ~ '+x.end+' · '+reason);
   });
  }else if(!r.eligible)add(output,'p','예측력 판단 보류 · 완료된 비중복 표본이 없습니다.');
  else{
   add(output,'p','종료일 평균 절대오차 · 최초 중앙 경로 '+number(r.mae)+'%p · 보합 '+number(r.flatMae)+'%p · 방향 일치 '+r.matched+'/'+r.eligible+'건');
   add(output,'p',r.comparison==='lower'?'이 표본에서 보합보다 오차가 작습니다. 예측력은 독립 검증 전입니다.':
    '예측력 근거 부족 · 이 표본에서 보합 대비 오차가 '+(r.comparison==='equal'?'같습니다.':'더 큽니다.'));
  }
  showAuditRows(output,r.rows,'개인 패턴 연구',(root,row)=>{
   const item=add(root,'details','');
   add(item,'summary',row.anchor+' · 사례 '+row.count+'건 · '+labels[row.status]);
   add(item,'p','연구 구간 '+row.start+' ~ '+row.anchor+' · 후속 '+row.observed+'/'+c.horizon+'개 관측');
   if(row.archiveVersions>1)add(item,'p','원래 연구와 이전 기록이 모두 일치하는 이어쓰기 판본 '+row.archiveVersions+'개 · 연구는 한 건만 집계');
   if(row.asOf)add(item,'p','저장 기록 기준일 '+row.asOf+' · 최종 관측일 '+row.through);
   showTrajectory(item,row.trajectory);
   if(row.score){
    const x=row.score;
    add(item,'p','최초 중앙 수익률 '+number(x.median)+'% · 관측 수익률 '+number(x.actual)+'%');
    add(item,'p','절대오차 '+number(x.error)+'%p · 보합 오차 '+number(x.flatError)+'%p · 방향 '+(x.direction?'일치':'불일치'));
   }
  });
 }catch(e){output.replaceChildren();status.textContent='대조 보류 · '+e.message;}
}
consent.onchange=clear;
get('savedPatternClear').onclick=()=>{consent.checked=false;clear();};
date.onchange=draw;
input.onchange=async()=>{
 const token=++generation,files=Array.from(input.files);
 archives=null;output.replaceChildren();status.textContent='연구기록 확인 중';
 try{
  if(!consent.checked||!files.length||files.length>MAX_PATTERN_REVIEWS||files.reduce((n,f)=>n+f.size,0)>MAX_REVIEW_BYTES)throw Error('파일 1~30개, 합계 12MB 이하를 확인하세요.');
  const packets=[];
  for(const file of files){
   const bytes=await file.arrayBuffer();
   if(token!==generation||!consent.checked)return;
   packets.push(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  }
  archives=packets;draw();
 }catch{if(token===generation)status.textContent='대조 보류 · 개인 연구기록 JSON 1~30개, 합계 12MB 이하를 확인하세요.';}
};
clear();

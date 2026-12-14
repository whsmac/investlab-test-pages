import {readForecastReview} from '../analysis/phase2-forecast-review.mjs';
import {pairedForecastReview} from '../analysis/phase2-forecast-paired.mjs';
import {forecastView,forecastDateDetail} from '../analysis/phase2-forecast-view.mjs';
const $=id=>document.getElementById(id);
let packet=null,data=null,epoch=0,asOf=null,chosen=new Set(),view=null;
const colors=['#7cb8ff','#f1b866','#74d5b4','#d6a0ff','#ff8e98','#a6d66e'];
const labels={A:'기술적 분석 (A)',B:'거시경제 결합 (B)',C:'파동 분석 결합 (C)',D:'종합 분석 (D)'};
const model=id=>labels[id]??id+' (명칭 확인 필요)';
const statuses={'baseline-unconfirmed':'기준 지수 미확인','local-target-comparison':'목표일 로컬 비교','pending-target':'목표일 미종료','missing-target-observation':'목표일 관측 미확보'};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확보';
const line=(root,tag,text)=>{const n=document.createElement(tag);n.textContent=text;root.append(n);return n;};
const svg=(tag,attrs={},text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;};
const options=(id,values,prior)=>{$(id).replaceChildren(...values.map(v=>new Option(v,v)));if(values.includes(prior))$(id).value=prior;$(id).disabled=!values.length;};
function clear(){++epoch;packet=null;data=null;view=null;chosen.clear();$('fvFile').value='';$('fvStatus').textContent='자료 미연결 · 검증된 실제 예측 0건';$('fvControls').hidden=true;$('fpFrom').value='';$('fpTo').value='';$('fpStatus').textContent='';for(const id of ['fvChart','fvLegend','fvRows','fvDetail','fvModels','fpMetrics','fpTrend','fpAudit'])$(id).replaceChildren();}
function subset(){return data?.series.filter(a=>a[0].ticker===$('fvTicker').value&&a[0].mode===$('fvMode').value)??[];}
function resetDates(resetBase=true){
 const a=subset();
 if(resetBase)options('fvBase',[...new Set(a.map(x=>x[0].baseDate))].sort().reverse(),$('fvBase').value);
 const b=a.filter(x=>x[0].baseDate===$('fvBase').value);
 options('fvTarget',[...new Set(b.map(x=>x[0].targetDate))].sort(),$('fvTarget').value);
 resetModels();
}
function resetModels(){
 const a=subset().filter(x=>x[0].baseDate===$('fvBase').value&&x[0].targetDate===$('fvTarget').value);
 const ids=[...new Set(a.map(x=>x[0].modelId))].sort();chosen=new Set(ids.slice(0,6));
 const root=$('fvModels');root.replaceChildren();
 for(const id of ids){const l=line(root,'label','');const c=document.createElement('input');c.type='checkbox';c.checked=chosen.has(id);c.onchange=()=>{if(c.checked){if(chosen.size>=6){c.checked=false;return;}chosen.add(id);}else chosen.delete(id);render();};l.append(c,document.createTextNode(' '+model(id)));}
 $('fvFrom').value=$('fvBase').value;$('fvTo').value=$('fvTarget').value;
 for(const k of ['fvFrom','fvTo']){$(k).min=$('fvBase').value;$(k).max=$('fvTarget').value;}
 const targets=subset().map(x=>x[0].targetDate).sort();$('fpFrom').value=targets[0]??'';$('fpTo').value=targets.at(-1)??'';
 render();
}
function chart(v){
 const root=$('fvChart'),legend=$('fvLegend');root.replaceChildren();legend.replaceChildren();
 const series=v.series.filter(s=>s.visiblePoints.length);
 const all=[...v.observed.map(p=>p.value),...series.flatMap(s=>s.visiblePoints.map(p=>p.predicted))];
 if(!all.length){line(root,'p','선택한 날짜 범위의 자료 없음');return;}
 // Do not invent intermediate forecast points. Connecting supplied points is only a visual guide.
 const minT=Date.parse($('fvFrom').value),maxT=Date.parse($('fvTo').value);
 const lo=Math.min(...all),hi=Math.max(...all),pad=Math.max((hi-lo)*.08,hi*.001);
 const x=d=>minT===maxT?177:51+278*(Date.parse(d)-minT)/(maxT-minT),y=n=>170-145*(n-(lo-pad))/(hi-lo+2*pad);
 const g=svg('svg',{viewBox:'0 0 350 205',role:'img','aria-label':'입력 지수 실선 및 예측 점선·목표점'});
 for(let i=0;i<4;i++){const value=lo-pad+(hi-lo+2*pad)*i/3,yy=y(value);g.append(svg('line',{x1:51,x2:329,y1:yy,y2:yy,stroke:'#526784',opacity:.6}),svg('text',{x:46,y:yy+3,'text-anchor':'end','font-size':10,fill:'#b2bfd5'},fmt(value)));}
 g.append(svg('text',{x:51,y:192,'font-size':10,fill:'#b2bfd5'},$('fvFrom').value),svg('text',{x:329,y:192,'font-size':10,fill:'#b2bfd5','text-anchor':'end'},$('fvTo').value));
 if(v.observed.length){
  const p=v.observed;
  if(p.length>1)g.append(svg('polyline',{points:p.map(r=>x(r.date)+','+y(r.value)).join(' '),stroke:'#edf2ff','stroke-width':3,fill:'none','data-fv-observed':'true'}));
  for(const r of p)g.append(svg('circle',{cx:x(r.date),cy:y(r.value),r:p.length===1?4:2,fill:'#edf2ff','data-fv-observation-date':r.date}));
  line(legend,'p','━ 입력 관측지수 (독립 검증 전)');
 }
 series.forEach((s,i)=>{
  const c=colors[i%colors.length],p=s.visiblePoints;
  if(p.length>1)g.append(svg('polyline',{points:p.map(r=>x(r.date)+','+y(r.predicted)).join(' '),stroke:c,'stroke-width':1.7,'stroke-dasharray':'5 4',fill:'none','data-fv-forecast':s.seriesId+'|'+s.version}));
  for(const r of p){const dot=svg('circle',{cx:x(r.date),cy:y(r.predicted),r:3.5,fill:c,'data-fv-point':r.date});dot.append(svg('title',{},r.date+' · '+fmt(r.predicted)));g.append(dot);}
  const l=line(legend,'p','┄ '+model(s.modelId)+' · '+s.seriesId+' · v'+s.version);l.style.color=c;
 });
 root.append(g);line(root,'p','점은 입력값만 표시합니다. 점선·실선은 관측된 입력점 사이의 시각적 연결이며 중간 날짜 수치를 생성하지 않습니다.').className='muted';
}
function details(){
 const root=$('fvDetail');root.replaceChildren();if(!view||!view.dates.includes($('fvDate').value))return;
 const d=forecastDateDetail(view,$('fvDate').value);line(root,'p',d.date+' · 입력 관측지수 '+fmt(d.observed));
 for(const r of d.forecasts)line(root,'p',model(r.modelId)+' · v'+r.version+' · 예측 '+fmt(r.predicted)+' · 오차 '+fmt(r.errorPoints)+' 포인트 / '+fmt(r.errorReturnPctPoints)+' %p');
}

function paired(){
 const root=$('fpMetrics'),trend=$('fpTrend'),audit=$('fpAudit');
 for(const n of [root,trend,audit])n.replaceChildren();
 if(!packet||!$('fvBase').value||!$('fvTarget').value||chosen.size<2||$('fvVersion').value==='all'){
  $('fpStatus').textContent='비교 모델 2개 이상 및 최초 또는 최신 버전 선택 필요';return;
 }
 try{
  const r=pairedForecastReview(packet,{consent:true,asOf,ticker:$('fvTicker').value,mode:$('fvMode').value,version:$('fvVersion').value,models:[...chosen],horizonDays:(Date.parse($('fvTarget').value)-Date.parse($('fvBase').value))/86400000,from:$('fpFrom').value,to:$('fpTo').value});
  $('fpStatus').textContent='동일 표본 '+r.n+'/'+r.candidateCount+'건 · '+r.horizonDays+' 달력일 · '+(r.minimumSampleMet?'로컬 기술통계':'표본 부족 (임시 기준 50건)')+' · 독립 검증 0건';
  for(const m of r.metrics){
   line(root,'h4',model(m.modelId)+' · '+(m.modelVersion??'버전 비교 보류'));
   line(root,'p',m.stableConfiguration?'평균 절대오차 '+fmt(m.maePctPoints)+' %p · 평균 편향 '+fmt(m.meanSignedErrorPctPoints)+' %p · 방향 일치 '+fmt(m.directionRate===null?null:m.directionRate*100)+'% · 보합 대비 오차 감소 '+fmt(m.improvementPctPoints)+' %p':'모델 설정 변경 혼재 · 합산 보류');
  }
  if(r.n)line(root,'p','동일 표본 단순 보합 평균 절대오차 '+fmt(r.metrics.find(m=>m.stableConfiguration)?.flatMaePctPoints??null)+' %p');
  const stable=r.metrics.filter(m=>m.stableConfiguration);
  if(r.n&&stable.length){
   const dates=r.paired.map(p=>p.targetDate),max=Math.max(1,...r.paired.flatMap(p=>p.errors.filter(e=>stable.some(m=>m.modelId===e.modelId)).map(e=>Math.abs(e.errorPctPoints))));
   const start=Date.parse(dates[0]),end=Date.parse(dates.at(-1)),x=d=>start===end?180:43+286*(Date.parse(d)-start)/(end-start),y=v=>145-120*v/max;
   const g=svg('svg',{viewBox:'0 0 350 180',role:'img','aria-label':'공통 표본 누적 평균 절대오차 추이'});
   for(let i=0;i<3;i++){const n=max*i/2;g.append(svg('line',{x1:43,x2:329,y1:y(n),y2:y(n),stroke:'#526784'}),svg('text',{x:39,y:y(n)+3,'text-anchor':'end','font-size':10,fill:'#b2bfd5'},fmt(n)));}
   stable.forEach((m,i)=>{
    let sum=0;const pts=r.paired.map((p,j)=>{sum+=Math.abs(p.errors.find(e=>e.modelId===m.modelId).errorPctPoints);return {date:p.targetDate,value:sum/(j+1)};});
    const color=colors[i%colors.length];
    if(pts.length>1)g.append(svg('polyline',{points:pts.map(p=>x(p.date)+','+y(p.value)).join(' '),fill:'none',stroke:color,'stroke-width':2}));
    for(const p of pts)g.append(svg('circle',{cx:x(p.date),cy:y(p.value),r:3,fill:color,'data-fp-point':p.date}));
    const l=line(trend,'p',model(m.modelId)+' · 누적 평균 절대오차');l.style.color=color;
   });
   g.append(svg('text',{x:43,y:165,'font-size':10,fill:'#b2bfd5'},dates[0]),svg('text',{x:329,y:165,'text-anchor':'end','font-size':10,fill:'#b2bfd5'},dates.at(-1)));
   trend.prepend(g);
  }
  const status={'paired':'포함','duplicate':'중복 예측','missing-model':'일부 모델 누락','different-cutoff':'기준/발행/자료 시점 불일치','incomplete':'결과 미확정','overlap':'기간 중복'};
  for(const a of r.audit.slice(0,100))line(audit,'p',a.baseDate+' → '+a.targetDate+' · '+status[a.status]);
  if(r.audit.length>100)line(audit,'p','최초 100건 표시 · 평가기간을 좁혀 조회');
 }catch(e){$('fpStatus').textContent='비교 보류: '+e.message;}
}

function render(){
 $('fvChart').replaceChildren();$('fvLegend').replaceChildren();$('fvRows').replaceChildren();$('fvDetail').replaceChildren();view=null;
 paired();
 if(!packet||!$('fvBase').value||!$('fvTarget').value){$('fvStatus').textContent='선택 조건의 입력 예측 없음 · 실제 검증 0건';options('fvDate',[]);return;}
 try{
  const opts={consent:true,asOf,ticker:$('fvTicker').value,mode:$('fvMode').value,baseDate:$('fvBase').value,targetDate:$('fvTarget').value,version:$('fvVersion').value,from:$('fvFrom').value,to:$('fvTo').value,models:[...chosen]};
  const v=forecastView(packet,opts);
  if(v.series.length>30||v.observed.length+v.series.reduce((n,s)=>n+s.visiblePoints.length,0)>6000)throw Error('표시 범위를 좁혀 주세요 (30개 버전 / 6,000점 이하)');
  view=v;$('fvStatus').textContent='로컬 비교 '+v.series.length+'개 버전 · 독립 검증 0건 · 실제 예측성과 아님';
  chart(v);options('fvDate',v.dates,$('fvDate').value||v.dates.at(-1));details();
  for(const s of v.series){const a=line($('fvRows'),'details','');line(a,'summary',model(s.modelId)+' · v'+s.version+' · '+statuses[s.status]);
   line(a,'p','예측 기준 '+s.baseDate+' · 목표 '+s.targetDate+' · 발행 입력 '+s.issuedAt+' · 기록 입력 '+s.recordedAt);
   line(a,'p',s.targetInView?'목표 오차 '+fmt(s.finalErrorPoints)+' 포인트 / '+fmt(s.finalErrorReturnPctPoints)+' %p · 방향 '+(s.directionMatch===null?'미확인':s.directionMatch?'일치':'불일치')+' · 단순 보합 오차 '+fmt(s.flatBaselineErrorPoints)+' 포인트':'목표일이 조회범위 밖이므로 최종 성과 표시 보류');
   line(a,'p','모델 버전 '+s.modelVersion+' · 입력 해시 '+s.inputHash+' · 설정 해시 '+s.parametersHash);
  }
 }catch(e){$('fvStatus').textContent='조회 보류: '+e.message;options('fvDate',[]);}
}
$('fvConsent').onchange=()=>{clear();$('fvFile').disabled=!$('fvConsent').checked;};
$('fvClear').onclick=()=>{$('fvConsent').checked=false;$('fvFile').disabled=true;clear();};
$('fvFile').onchange=async()=>{const f=$('fvFile').files[0];clear();const token=epoch;try{if(!f||f.size>6000000||!$('fvConsent').checked)throw Error('파일 및 이용조건 확인');const raw=JSON.parse(await f.text());if(token!==epoch||!$('fvConsent').checked)return;asOf=new Date().toISOString();data=readForecastReview(raw,{consent:true,asOf});packet=raw;$('fvControls').hidden=false;resetDates();}catch(e){if(token===epoch)$('fvStatus').textContent='등록 보류: '+e.message;}};
for(const k of ['fvTicker','fvMode','fvBase'])$(k).onchange=()=>resetDates(k!=='fvBase');
$('fvTarget').onchange=resetModels;for(const k of ['fvFrom','fvTo','fvVersion'])$(k).onchange=render;$('fvDate').onchange=details;for(const k of ['fpFrom','fpTo'])$(k).onchange=paired;
clear();

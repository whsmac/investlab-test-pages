import {validateResearchDataset} from '../analysis/pattern-research-view.mjs';
import {drawdownEpisodes,eventWindow} from '../analysis/market-inflection-events.mjs';
import {loadPublicHistory} from './phase2-price-chart.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
const $=id=>document.getElementById(id);let data=null,generation=0;
function reset(message){$('status').textContent=message;$('results').hidden=true;$('detail').hidden=true;$('events').replaceChildren();$('chart').replaceChildren();}
function render(){
 reset('자료 확인 중');const ticker=$('ticker').value,s=data?.series[ticker];
 if(s?.status!=='ok'){reset(ticker+' 연구용 시세 미확보');return;}
 const events=drawdownEpisodes(s.rows);$('status').textContent=ticker+' · '+s.first+' ~ '+s.last+' · 공개 연구용 시세 / 달력 프록시 · 실제 경보 아님';
 $('results').hidden=false;$('summary').textContent='관측 범위 내 후보 사례 '+events.length+'개 · 미회복 '+events.filter(e=>!e.recovery).length+'개 · 고점이 관측 시작 경계 '+events.filter(e=>e.peakAtDataBoundary).length+'개';
 function show(e){
  $('detail').hidden=false;$('title').textContent=e.trigger.date+' 사례 · 관측 최대 하락 '+e.maxDrawdownPct.toFixed(1)+'%';
  $('dates').textContent='고점 '+e.peak.date+' / T=0 '+e.trigger.date+' / 관측 저점 '+e.trough.date+' / '+(e.recovery?'회복 '+e.recovery.date:'관측 종료까지 미회복');
  $('stages').textContent=Object.entries(e.thresholds).map(([k,p])=>'-'+k+'% 최초 관측 '+p.date).join(' · ');
  const w=eventWindow(s.rows,e);$('limits').textContent=(e.peakAtDataBoundary?'고점이 자료 시작 경계 · ':'')+(w.beforeTruncated?'사전 관측 일부 부족 · ':'')+(w.afterTruncated?'사후 관측 미완료 또는 부족 · ':'')+'저점·회복은 사후 관측이며 당시 예측 가능성을 의미하지 않습니다.';
  drawTrackerChart($('chart'),w.rows,[{key:'value',label:'사례 고점 대비 변화율 (%)',changeUnit:'%p',relativePercent:false}],{title:'실제 관측 경로 · T=0 '+e.trigger.date,digits:1,researchDates:true,selectedIndex:w.rows.findIndex(r=>r.sessionOffset===0),markers:[{date:e.peak.date,label:'고점',color:'#61d7a8'},{date:e.trigger.date,label:'T=0',color:'#e9b66e'},{date:e.trough.date,label:'저점',color:'#f38b9e'},...(e.recovery?[{date:e.recovery.date,label:'회복',color:'#61d7a8'}]:[])]});
 }
 for(const e of [...events].reverse()){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=e.trigger.date+' · -'+e.maxDrawdownPct.toFixed(1)+'%';b.onclick=()=>show(e);$('events').append(b);}
 if(events.length)show(events.at(-1));
}
$('ticker').onchange=()=>{if(data)render();};
$('load').onclick=async()=>{const token=++generation;data=null;reset('공개 연구 시세 읽는 중');try{const d=await loadPublicHistory();if(token===generation){data=d;render();}}catch{if(token===generation)reset('공개 연구 시세 미게시 또는 검증 실패');}};
$('file').onchange=async()=>{const token=++generation;data=null;reset('파일 검사 중');try{const f=$('file').files[0];if(!f||f.size>5_000_000)throw Error('size');const d=validateResearchDataset(JSON.parse(await f.text()));if(token===generation){data=d;render();}}catch{if(token===generation)reset('연구용 JSON 형식 또는 자료 검증 실패');}};

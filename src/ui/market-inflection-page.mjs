import {eventWindow} from '../analysis/market-inflection-events.mjs';
import {surgeWindow} from '../analysis/market-inflection-extensions.mjs';
import {loadInflectionHistory,validateInflectionHistory,MAX_INFLECTION_BYTES} from './market-inflection-history.mjs';
import {eventAnchorPacket} from '../analysis/market-event-anchors.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
import {localInflectionHistory,segmentedEvents,segmentedWeekly} from './local-inflection-history.mjs';
const $=id=>document.getElementById(id);let data=null,generation=0;
function reset(message){$('exportAnchors').disabled=true;$('status').textContent=message;$('results').hidden=true;$('detail').hidden=true;$('events').replaceChildren();$('chart').replaceChildren();}
const methods={decline:'후보 기준: 관측 고점 대비 -10% 최초 도달일을 T=0. -15/-20/-30%는 같은 사건. 고점 회복 또는 미회복으로 구분.',surge:'후보 기준: 직전 20 관측일 대비 +10% 이상인 연속 구간. +15/+20/+30%는 같은 사건. +10% 미만으로 종료. 거래일 달력 미검증.',weekly:'후보 기준: 주별 최종 관측 종가와 연속 200주 평균. 다음 관측 주가 시작되면 이전 주를 닫음. 마지막 주 제외, 누락 주는 초기화. 실제 거래일·주 마감 확인 미검증.'};
function sourceLabel(s){return data.local?'개인 기기 자료 · 결측 '+s.missing+'일 · 연속 구간 '+s.segments.length+'개 · 결측에서 사건 종료/초기화 · 출처/달력 미검증 · 실제 경보 아님':'공개 연구용 시세 / 달력 프록시 · 실제 경보 아님';}
function render(){
 const mode=$('mode').value;$('method').textContent=methods[mode];$('resultHeading').textContent=mode==='decline'?'관측된 하락 사례':mode==='surge'?'관측된 상승 사례':'200주 이동평균 교차 후보';
 reset('자료 확인 중');const ticker=$('ticker').value,s=data?.series[ticker];
 if(s?.status!=='ok'){reset(ticker+' 연구용 시세 미확보');return;}
 $('exportAnchors').disabled=!!data.local;
 if(mode!=='decline'){renderExtension(s,mode,ticker);return;}
 const items=segmentedEvents(s,'decline'),events=items.map(x=>x.event);$('status').textContent=ticker+' · '+s.first+' ~ '+s.last+' · '+sourceLabel(s);
 $('results').hidden=false;$('summary').textContent='관측 범위 내 후보 사례 '+events.length+'개 · 미회복 '+events.filter(e=>!e.recovery).length+'개 · 고점이 관측 시작 경계 '+events.filter(e=>e.peakAtDataBoundary).length+'개';
 function show(e,rows){
  $('detail').hidden=false;$('title').textContent=e.trigger.date+' 사례 · 관측 최대 하락 '+e.maxDrawdownPct.toFixed(1)+'%';
  $('dates').textContent='고점 '+e.peak.date+' / T=0 '+e.trigger.date+' / 관측 저점 '+e.trough.date+' / '+(e.recovery?'회복 '+e.recovery.date:'관측 종료까지 미회복');
  $('stages').textContent=Object.entries(e.thresholds).map(([k,p])=>'-'+k+'% 최초 관측 '+p.date).join(' · ');
  const w=eventWindow(rows,e);$('limits').textContent=(e.peakAtDataBoundary?'고점이 자료 시작 경계 · ':'')+(w.beforeTruncated?'사전 관측 일부 부족 · ':'')+(w.afterTruncated?'사후 관측 미완료 또는 부족 · ':'')+'저점·회복은 사후 관측이며 당시 예측 가능성을 의미하지 않습니다.';
  drawTrackerChart($('chart'),w.rows,[{key:'value',label:'사례 고점 대비 변화율 (%)',changeUnit:'%p',relativePercent:false}],{title:'실제 관측 경로 · T=0 '+e.trigger.date,digits:1,researchDates:true,selectedIndex:w.rows.findIndex(r=>r.sessionOffset===0),markers:[{date:e.peak.date,label:'고점',color:'#61d7a8'},{date:e.trigger.date,label:'T=0',color:'#e9b66e'},{date:e.trough.date,label:'저점',color:'#f38b9e'},...(e.recovery?[{date:e.recovery.date,label:'회복',color:'#61d7a8'}]:[])]});
 }
 for(const {event:e,rows} of [...items].reverse()){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=e.trigger.date+' · -'+e.maxDrawdownPct.toFixed(1)+'%';b.onclick=()=>show(e,rows);$('events').append(b);}
 if(items.length)show(items.at(-1).event,items.at(-1).rows);
}
function renderExtension(s,mode,ticker){
 $('status').textContent=ticker+' · '+s.first+' ~ '+s.last+' · '+sourceLabel(s);$('results').hidden=false;
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.onclick=fn;$('events').append(b);};
 if(mode==='surge'){
  const items=segmentedEvents(s,'surge'),events=items.map(x=>x.event);$('summary').textContent='상승 후보 '+events.length+'개 · 진행 중 '+events.filter(e=>!e.end).length+'개 · 시작 경계 '+events.filter(e=>e.leftCensored).length+'개';
  const show=(e,rows)=>{const w=surgeWindow(rows,e);$('detail').hidden=false;$('title').textContent=e.trigger.date+' · 최대 20 관측일 상승률 +'+e.maxRollingGainPct.toFixed(1)+'%';$('dates').textContent='T=0 '+e.trigger.date+' / 최초 기준일 '+e.base.date+' / 최대 상승률 관측 '+e.strongest.date+' / '+(e.end?'종료 '+e.end.date:'관측 종료까지 진행 중');$('stages').textContent=Object.entries(e.thresholds).map(([k,p])=>'+'+k+'% 최초 관측 '+p.date).join(' · ');$('limits').textContent=(e.leftCensored?'시작 경계 · ':'')+(w.beforeTruncated?'사전 관측 부족 · ':'')+(w.afterTruncated?'사후 관측 부족 · ':'')+'20 관측일 이동 수익률, 누적 상승률 아님. 최대값은 사후 관측.';drawTrackerChart($('chart'),w.rows,[{key:'value',label:'20 관측일 변화율 (%)',changeUnit:'%p',relativePercent:false}],{researchDates:true,title:'상승 사례',selectedIndex:w.rows.findIndex(r=>r.sessionOffset===0),markers:[{date:e.trigger.date,label:'T=0'},{date:e.strongest.date,label:'최대 상승률'},...(e.end?[{date:e.end.date,label:'종료'}]:[])]});};
  for(const {event:e,rows} of [...items].reverse())button(e.trigger.date+' · +'+e.maxRollingGainPct.toFixed(1)+'%',()=>show(e,rows));if(items.length)show(items.at(-1).event,items.at(-1).rows);return;
 }
 const result=segmentedWeekly(s),ready=result.ready;$('summary').textContent='200주 평균 산출 '+ready+'개 · 교차 후보 '+result.events.length+'개 · 마지막 관측 주 제외';
 if(!ready){$('summary').textContent+=' · 연속 200주 자료 부족';return;}
 const show=(e,x)=>{$('detail').hidden=false;$('title').textContent=e?e.observationDate+' · '+(e.direction==='below'?'하향 교차':'상향 교차'):'200주 평균 관측 추세';$('dates').textContent=e?'주별 관측일 '+e.observationDate+' / 다음 주 관측 확인일 '+e.confirmationDate:'주별 최종 관측일 기준';$('stages').textContent=e?'종가 '+e.close.toFixed(1)+' / 200주 평균 '+e.ma.toFixed(1):'교차 후보 없음';$('limits').textContent='거래일 달력 및 최초 정보 가용성 미검증. 확인일 이후 예측 성과를 의미하지 않음.';const i=e?x.series.findIndex(r=>r.date===e.observationDate):x.series.length-1;const a=Math.max(0,i-60),b=Math.min(x.series.length,i+61);drawTrackerChart($('chart'),x.series.slice(a,b),[{key:'close',label:'주별 관측 종가 (지수 포인트)'},{key:'ma',label:'200주 평균 (지수 포인트)'}],{researchDates:true,title:'200주 평균 연구',selectedIndex:i-a,markers:e?[{date:e.observationDate,label:'교차 관측'}]:[]});};
 for(const {event:e,group} of [...result.events].reverse())button(e.observationDate+' · '+(e.direction==='below'?'하향':'상향'),()=>show(e,group));const last=result.events.at(-1);if(last)show(last.event,last.group);else show(null,[...result.groups].reverse().find(g=>g.series.some(r=>Number.isFinite(r.ma))));
}
$('mode').onchange=()=>{if(data)render();else $('method').textContent=methods[$('mode').value];};
$('ticker').onchange=()=>{if(data)render();};
$('load').onclick=async()=>{const token=++generation;data=null;reset('공개 연구 시세 읽는 중');try{const d=await loadInflectionHistory();if(token===generation){data=d;render();}}catch{if(token===generation)reset('공개 연구 시세 미게시 또는 검증 실패');}};
$('file').onchange=async()=>{const token=++generation;data=null;reset('파일 검사 중');try{const f=$('file').files[0];if(!f||f.size>MAX_INFLECTION_BYTES)throw Error('size');const raw=JSON.parse(await f.text());const d=raw?.format==='INVESTLAB_LOCAL_WAVE_INPUT_V1'?localInflectionHistory(raw,{consent:$('localConsent').checked}):validateInflectionHistory(raw);if(token===generation){data=d;if(d.local)$('ticker').value=raw.ticker;render();}}catch{if(token===generation)reset('연구용 JSON 형식 또는 자료 검증 실패');}};

$('localConsent').onchange=()=>{if(!$('localConsent').checked){++generation;if(data?.local){data=null;reset('개인 자료 사용 해제');}$('file').value='';}};
$('exportAnchors').onclick=()=>{if(data?.local)return;try{const packet=eventAnchorPacket(data,$('ticker').value,$('mode').value);const blob=new Blob([JSON.stringify(packet,null,2)+'\n'],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='INVESTLAB-event-anchors-'+packet.ticker+'-'+packet.mode+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{$('status').textContent='기준일 내보내기 실패';}};

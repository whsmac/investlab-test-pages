import {MARKET_INDEX_NAMES} from '../analysis/market-overview.mjs';
import {drawHistoricalEventMarkers} from './historical-event-overlay.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
import {readLongResearchEventContext,openLongResearchEventPopup,subscribeLongResearchEvents,readExpandedWaveCandidateContext} from './phase2-long-history-panel.mjs';
import {MAX_WAVE_FILE,sampleWaveInput,waveView} from './wave-view.mjs';
const $=id=>document.getElementById(id),svgNS='http://www.w3.org/2000/svg';
let packet=null,mode=null,generation=0,refreshWaveEvents=null,refreshExpandedWaveEvents=null,expandedWaveEpoch=0;
subscribeLongResearchEvents(()=>{refreshWaveEvents?.();refreshExpandedWaveEvents?.();});
const status=s=>{$('waveStatus').textContent=s;};
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const svg=(tag,attrs)=>{const e=document.createElementNS(svgNS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
const num=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
const bool=v=>v===null||v===undefined?'미확인':v?'조건 해당':'조건 미해당';
function table(head,rows){const t=node('table'),thead=node('thead'),tr=node('tr');head.forEach(v=>tr.append(node('th',v)));thead.append(tr);t.append(thead);const body=node('tbody');for(const row of rows){const r=node('tr');row.forEach(v=>r.append(node('td',String(v??'미확인'))));body.append(r);}t.append(body);return t;}
function chart(v){
 const root=$('waveChart');root.replaceChildren();clearChartEvents();
 if(!v.visible.length){root.append(node('p','표시할 완료 봉 없음'));return;}
 mountEventRange(root,v.visible,[],{},{
  coordinateLabel:'완료 봉 (결측 포함)',
  description:'최근 최대 240개 완료 봉의 표시기간만 변경합니다. 전체 파동 연구·확정일·지표·사건 목록 및 입력 기준일은 유지합니다.',
  renderChart:(surface,shown)=>drawWave(v,shown,surface)
 });
}
function clearChartEvents(){refreshWaveEvents=null;refreshExpandedWaveEvents=null;expandedWaveEpoch++;$('waveExpandedEvents').hidden=true;$('waveExpandedEventList').replaceChildren();$('waveMarketEvents').hidden=true;$('waveMarketEventList').replaceChildren();}
function drawWave(v,shown,root){
 root.replaceChildren();clearChartEvents();const valid=shown.filter(r=>r.close!==null),fullValid=new Set(v.visible.filter(r=>r.close!==null).map(r=>r.date));
 const lo=valid.length?Math.min(...valid.map(r=>r.close)):null,hi=valid.length?Math.max(...valid.map(r=>r.close)):null,span=valid.length?Math.max(hi-lo,Math.abs(hi)*.001,.001):null,x=i=>shown.length===1?367:42+i*650/(shown.length-1),y=p=>190-(p-lo)/span*145;
 const s=svg('svg',{viewBox:'0 0 740 230',role:'img','aria-label':'종가와 확정 고점·저점, 발생일 기준. 미래 경로 없음.'});
 if(valid.length)for(let i=0;i<4;i++){const p=lo+span*i/3,yy=y(p);s.append(svg('line',{x1:42,y1:yy,x2:692,y2:yy,stroke:'#536785','stroke-opacity':.45}));const t=svg('text',{x:38,y:yy+4,'text-anchor':'end',fill:'#b2bfd5','font-size':10});t.textContent=num(p);s.append(t);}
 let path='',started=false;
 shown.forEach((r,i)=>{if(r.close===null){started=false;return;}path+=(started?'L':'M')+x(i)+' '+y(r.close)+' ';started=true;});
 for(let i=0;i<shown.length;i++)if(shown[i].close!==null&&(i===0||shown[i-1].close===null)&&(i===shown.length-1||shown[i+1].close===null))s.append(svg('circle',{cx:x(i),cy:y(shown[i].close),r:3.5,fill:'#80b6ff','data-wave-isolated-date':shown[i].date}));
 if(valid.length)s.append(svg('path',{'data-wave-price-path':'true',d:path,stroke:'#80b6ff','stroke-width':2,fill:'none'}));else{const t=svg('text',{x:367,y:110,'text-anchor':'middle',fill:'#b2bfd5','font-size':17});t.textContent='표시기간 유효 종가 없음';s.append(t);}
 const ix=new Map(shown.map((r,i)=>[r.date,i]));
 for(const p of v.pivots){if(!ix.has(p.date)||!valid.some(r=>r.date===p.date))continue;const c=svg('circle',{cx:x(ix.get(p.date)),cy:y(p.close),r:3.5,fill:p.kind==='HIGH'?'#f2bd68':'#86efac'}),title=svg('title',{});title.textContent=p.date+' / 확인 '+p.confirmedDate;c.append(title);s.append(c);}
 if(v.provisional&&ix.has(v.provisional.date)&&valid.some(r=>r.date===v.provisional.date)){const p=v.provisional;s.append(svg('circle',{cx:x(ix.get(p.date)),cy:y(p.close),r:5,fill:'none',stroke:'#edf2ff','stroke-width':2}));}
 for(const [i,anchor] of (shown.length===1?[[0,'middle']]:[[0,'start'],[shown.length-1,'end']])){const t=svg('text',{x:x(i),y:215,'text-anchor':anchor,fill:'#b2bfd5','font-size':11});t.textContent=shown[i].date;s.append(t);}
 const layer=svg('g',{'data-wave-event-layer':v.frame}),expandedLayer=svg('g',{'data-wave-expanded-event-layer':v.frame});s.append(layer,expandedLayer);
 const viewport=node('div');viewport.className='wave-chart-viewport';viewport.tabIndex=0;viewport.setAttribute('role','region');viewport.setAttribute('aria-label','완료 봉 파동 그래프');viewport.append(s);root.append(viewport);
 if(mode==='local'&&v.asOf){const exactValid=new Set(valid.map(r=>r.date));$('waveMarketEvents').hidden=false;refreshWaveEvents=()=>{layer.replaceChildren();const list=$('waveMarketEventList');list.replaceChildren();const context=readLongResearchEventContext(v.ticker,v.visible,v.asOf);$('waveMarketEventStatus').textContent=context.packetCount?'현재 '+v.frame+' 완료 봉 연구범위 사건 후보 '+context.total+'건 · 같은 날짜의 유효 종가가 있는 봉만 점으로 표시'+(context.nextDate?' · '+context.events.length+'건 표시 · 다음 사건 표시 시작일 '+context.nextDate:''):'상단 장기 지수 그래프의 사건 자료 미연결';for(const e of context.events){const button=node('button',e.date+' · '+({decline:'급락 후보',surge:'급등 후보',weekly_below:'주봉 하향 교차',weekly_above:'주봉 상향 교차'})[e.kind]+' · '+(fullValid.has(e.date)?(exactValid.has(e.date)?'일치 관측 봉':'연구범위 일치 · 현재 표시 밖'):'동일 날짜 유효 봉 미확보 · 목록만'));button.type='button';button.dataset.waveEventRef=e.key;button.onclick=()=>openLongResearchEventPopup(e);list.append(button);}drawHistoricalEventMarkers(layer,context.markers.filter(e=>exactValid.has(e.date)),d=>exactValid.has(d)?x(ix.get(d)):null,26,190,(e,group)=>openLongResearchEventPopup(e,group));};refreshWaveEvents();
 $('waveExpandedEvents').hidden=false;
 refreshExpandedWaveEvents=async()=>{
  const epoch=++expandedWaveEpoch,source=packet,list=$('waveExpandedEventList'),status=$('waveExpandedEventStatus');
  expandedLayer.replaceChildren();list.replaceChildren();status.textContent='완료 봉 기준일·일봉 관측자료 지문 비교 중…';
  try{
   const context=await readExpandedWaveCandidateContext(v.ticker,source.rows,v.asOf,v.visible);if(epoch!==expandedWaveEpoch||source!==packet||!expandedLayer.isConnected)return;
   const labels={'no-reference':'상단 확장 후보 참조 미연결','index-unavailable':'참조 지수 없음','record-after-cutoff':'참조 종료일이 완료 봉 기준일 이후 · 표시 보류','prefix-unavailable':'전체 일봉 접두부 미확보','prefix-mismatch':'일봉 입력 지문 불일치','observed-prefix-match':'일봉 관측 접두부 일치','stale':'참조 변경됨'};
   status.textContent=labels[context.status]+' · 현재 '+v.frame+' 연구범위 '+context.total+'개 후보 · 탐색조건·출처·가용성 미검증';
   for(const e of context.events){const d=node('details');d.dataset.waveExpandedRef=e.key;d.append(node('summary',e.number+'. '+e.date+' · '+e.kind+' · '+(e.exactBar?'일치 완료 봉':'일치 완료 봉 없음 · 목록만')),node('p','후보 ID '+e.id+' · 방향 '+e.direction+' · 기록 종료일 '+e.recordThrough+' · 참조 지문 '+e.recordDigest+' · 탐색조건 지문 '+e.profileDigest));list.append(d);}
   if(context.total>100)list.append(node('p','최근 100건 표시'));
   drawHistoricalEventMarkers(expandedLayer,context.markers.filter(e=>exactValid.has(e.date)),d=>exactValid.has(d)?x(ix.get(d)):null,50,190,(e,group)=>{const keys=new Set(group.map(x=>x.key));const ds=[...list.querySelectorAll('details')].filter(n=>keys.has(n.dataset.waveExpandedRef));$('waveExpandedEvents').querySelector('details').open=true;for(const d of ds)d.open=true;ds.find(n=>n.dataset.waveExpandedRef===e.key)?.querySelector('summary')?.focus({preventScroll:true});});
  }catch(e){if(epoch===expandedWaveEpoch&&source===packet)status.textContent='참조 비교 보류: '+e.message;}
 };refreshExpandedWaveEvents();}
}
function render(){
 if(!packet)return;
 try{
 const v=waveView(packet,$('waveFrame').value,Number($('waveThreshold').value));$('waveResults').hidden=false;
 status((mode==='sample'?'가상 자료 · 실제 시장 아님':'로컬 자료 · 출처 및 거래일 미검증')+' / '+MARKET_INDEX_NAMES[v.ticker]+' ('+v.ticker+') / 입력 기준일 '+v.inputAsOf+' / 완료 봉 기준일 '+(v.asOf??'없음'));
 $('waveCoverage').textContent='전체 '+v.barCount+'봉 · 누락 '+v.missingCount+'봉 · 최근 최대 240봉 표시. 실제 예측·경보 비활성.';
 chart(v);const f=v.features;
 const pairs=[['상승폭 비율',num(f?.upComparison?.amplitudeRatio)],['상승 속도 비율',num(f?.upComparison?.speedRatio)],['하락폭 비율',num(f?.downComparison?.amplitudeRatio)],['하락 속도 비율',num(f?.downComparison?.speedRatio)],['RSI 하락 다이버전스',bool(f?.highDivergence?.rsi?.divergence)],['MACD 하락 다이버전스',bool(f?.highDivergence?.macd?.divergence)],['상승 쐐기 후보',bool(f?.risingWedgeCandidate?.risingConvergence)],['상승 지지선 이탈',bool(v.support?.below)],['마지막 확정 파동 되돌림 (%)',num(f?.retracement?100*f.retracement.ratio:null)]];
 $('waveMetrics').replaceChildren(table(['연구 지표','관측값'],pairs));
 $('wavePivots').replaceChildren(table(['구분','발생일','확인일','종가'],v.pivots.slice(-20).reverse().map(p=>[p.kind==='HIGH'?'고점':'저점',p.date,p.confirmedDate,num(p.close)])));
 $('waveImpulse').replaceChildren(v.impulses.length?table(['방향','확정 파동 수','확인일','후보 상태','무효화 기준'],v.impulses.map(c=>[c.direction==='UP'?'상승':'하락',c.completedLegs,c.availableDate,({INVALIDATED:'무효화',COMPLETED_STRUCTURE:'구조 완료',CONDITIONAL:'조건부'})[c.status],c.invalidationBoundary?(c.invalidationBoundary.comparison==='AT_OR_BELOW'?'이하 ':'이상 ')+num(c.invalidationBoundary.close):'없음'])):node('p','조건을 충족하는 일반 충격파 후보 없음 / 자료 부족 가능'));
 $('waveEvents').replaceChildren(v.events.length?table(['발생일','조건','기준 확인일'],v.events.map(e=>[e.date,({REJECTED_BELOW_RESISTANCE:'고점 돌파 실패',FAILED_BREAKOUT:'돌파 후 하락',RISING_SUPPORT_BREAK:'상승 지지선 이탈',BELOW_SUPPORT_AT_FIRST_OBSERVATION:'최초 관측부터 지지선 아래'})[e.kind]??e.kind,e.referenceConfirmedDate])):node('p','관측된 조건 없음 — 위험 없음으로 해석하지 않음'));
 }catch{reset('분석 불가 — 자료 형식 또는 범위 확인');}
}
function reset(message='자료 없음 — 위험판단 불가'){generation++;packet=null;mode=null;refreshWaveEvents=null;refreshExpandedWaveEvents=null;expandedWaveEpoch++;$('waveExpandedEvents').hidden=true;$('waveExpandedEventList').replaceChildren();$('waveExpandedEventStatus').textContent='';$('waveMarketEvents').hidden=true;$('waveMarketEventList').replaceChildren();$('waveMarketEventStatus').textContent='';$('waveResults').hidden=true;$('waveFile').value='';$('waveConsent').checked=false;for(const id of ['waveChart','waveMetrics','wavePivots','waveImpulse','waveEvents'])$(id).replaceChildren();$('waveCoverage').textContent='';status(message);}
$('waveSample').addEventListener('click',()=>{reset();packet=sampleWaveInput($('waveTicker').value);mode='sample';render();});
$('waveClear').addEventListener('click',()=>reset());
for(const id of ['waveFrame','waveThreshold'])$(id).addEventListener('change',render);
$('waveTicker').addEventListener('change',()=>{if(mode==='sample'){packet=sampleWaveInput($('waveTicker').value);render();}else reset();});
$('waveConsent').addEventListener('change',()=>{if(!$('waveConsent').checked)reset();});
$('waveFile').addEventListener('change',async()=>{const f=$('waveFile').files[0],consent=$('waveConsent').checked,ticker=$('waveTicker').value;reset();if(!f)return;if(!consent||f.size>MAX_WAVE_FILE){status('로컬 연구 이용권한 확인 및 2MB 이하 파일 필요');return;}const g=generation;$('waveConsent').checked=true;try{const p=JSON.parse(await f.text());if(g!==generation)return;if(p.ticker!==ticker)throw Error();packet=p;mode='local';render();}catch{if(g===generation)reset('분석 불가 — 자료 형식 또는 지수 확인');}});

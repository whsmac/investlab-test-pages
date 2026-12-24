import {statementTracker} from './phase2-statement-dates.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {MARKET_INDEX_NAMES} from '../analysis/market-overview.mjs';
import {eventAnchorKey} from '../analysis/phase2-forecast-events.mjs';
import {eventMarkerStyle} from '../analysis/phase2-display-range.mjs';
import {setEventDiscoveryData} from './phase2-event-discovery-panel.mjs';
import {parseManualEventCsv,describeManualVolumeCoverage} from '../analysis/phase2-manual-event-csv.mjs';
import {eventWindow} from '../analysis/market-inflection-events.mjs';
import {surgeWindow} from '../analysis/market-inflection-extensions.mjs';
import {loadInflectionHistory,validateInflectionHistory,MAX_INFLECTION_BYTES} from './market-inflection-history.mjs';
import {setCurrentMarketEvents} from './common-market-event-review-panel.mjs';
import {eventAnchorPacket} from '../analysis/market-event-anchors.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
import {localInflectionHistory,segmentedEvents,segmentedWeekly} from './local-inflection-history.mjs';
import {readResearchBundle,eventEnvironment,BUNDLE_FORMAT} from '../analysis/local-research-bundle.mjs';
const $=id=>document.getElementById(id);let data=null,generation=0,bundle=null;
let linkedEvent=null;
function readEventLink(){
 const p=new URLSearchParams(location.hash.slice(1)),ticker=p.get('ticker'),id=p.get('event'),mode=p.get('mode');
 if(!p.has('event'))return;
 const invalidKeys=[...p.keys()].some(k=>!['ticker','mode','event'].includes(k))||['ticker','mode','event'].some(k=>p.getAll(k).length!==1);
 const prefixes={decline:'DD-',surge:'UP-',weekly:'MA-'},prefix=Object.hasOwn(prefixes,mode)?prefixes[mode]:null;
 if(invalidKeys||!['NDX','SPX'].includes(ticker)||!prefix||!id.startsWith(prefix)||!/^\d{4}-\d{2}-\d{2}$/.test(id.slice(3))||!Number.isFinite(Date.parse(id.slice(3)))||new Date(Date.parse(id.slice(3))).toISOString().slice(0,10)!==id.slice(3)){
  linkedEvent={invalid:true};$('linkedEventClear').hidden=false;$('linkedEventStatus').textContent='사건 연결 식별자 오류 · 자동 선택하지 않습니다';return;
 }
 linkedEvent={ticker,mode,id};$('ticker').value=ticker;$('mode').value=mode;$('linkedEventStatus').textContent='연결 요청 '+researchIndexLabel(ticker)+' · '+id+' · 동일 공개 연구자료를 직접 불러오세요 (자동 수집 없음)';$('linkedEventClear').hidden=false;
}
function clearEventLink(){linkedEvent=null;$('linkedEventStatus').textContent='';$('linkedEventClear').hidden=true;}
function selectLinked(items,show,normal){
 if(!linkedEvent){normal();return;}
 const e=linkedEvent;
 if(e.invalid)return;
 if(data?.local||$('ticker').value!==e.ticker||$('mode').value!==e.mode){$('linkedEventStatus').textContent='연결 대상 '+e.id+' · 자료 유형 또는 지수 불일치 · 자동 선택 보류';return;}
 const item=items.find(x=>x.event.id===e.id);
 if(!item){$('linkedEventStatus').textContent='연결 대상 '+e.id+' · 입력 자료에서 미확보 · 다른 사건으로 대체하지 않습니다';return;}
 show(item);$('linkedEventStatus').textContent='연결 대상 '+e.id+' · 동일 식별자 후보 표시 (원본 버전 및 독립 검증 별도) · 사건 참조 '+eventAnchorKey(e.ticker,e.id);
}
$('linkedEventClear').onclick=()=>{clearEventLink();if(data)render();};
readEventLink();
function showEnvironment(cutoff){const root=$('eventEnvironment');root.replaceChildren();if(!bundle||!cutoff)return;const rows=eventEnvironment(bundle,cutoff);const h=document.createElement('h3');h.textContent='사건 이전 거시환경 · 기준일 '+cutoff;root.append(h);const p=document.createElement('p');p.className='muted';p.textContent='각 기준일 이전 거래일 금리·VIX와 당시 M2 발표 후보. 최신 수정 및 공개시점 미검증 · 실제 선행신호 아님.';root.append(p);if(!rows.length){root.append('동일 M2 정의 구간 자료 없음');return;}const t=document.createElement('table');const header=document.createElement('tr');for(const v of ['기준일','금리 %','VIX','M2 증가율 %','M2 발표 후보일']){const th=document.createElement('th');th.textContent=v;header.append(th);}t.append(header);const offsets=[60,40,20,5,0];for(const offset of offsets){const r=rows[rows.length-1-offset];if(!r)continue;const tr=document.createElement('tr');for(const v of [r.date,r.yieldPct,r.vix,r.m2YoyPct,r.m2DocumentDate]){const td=document.createElement('td');td.textContent=v===null?'미확인':typeof v==='number'?v.toFixed(2):v;tr.append(td);}t.append(tr);}root.append(t);}
function reset(message){setCurrentMarketEvents(null);$('exportAnchors').disabled=true;$('status').textContent=message;$('results').hidden=true;$('detail').hidden=true;$('events').replaceChildren();$('chart').replaceChildren();$('eventEnvironment').replaceChildren();}
const methods={decline:'후보 기준: 관측 고점 대비 -10% 최초 도달일을 T=0. -15/-20/-30%는 같은 사건. 고점 회복 또는 미회복으로 구분.',surge:'후보 기준: 직전 20 관측일 대비 +10% 이상인 연속 구간. +15/+20/+30%는 같은 사건. +10% 미만으로 종료. 거래일 달력 미검증.',weekly:'후보 기준: 주별 최종 관측 종가와 연속 200주 평균. 다음 관측 주가 시작되면 이전 주를 닫음. 마지막 주 제외, 누락 주는 초기화. 실제 거래일·주 마감 확인 미검증.'};
function sourceLabel(s){return data.local?'개인 기기 자료 · '+(data.manual?'수동 CSV · 출처 '+s.source+' · ':'')+'결측 '+s.missing+'일 · 연속 구간 '+s.segments.length+'개 · 결측에서 사건 종료/초기화 · 출처/달력 미검증 · 실제 경보 아님':'공개 연구용 시세 / 달력 프록시 · 실제 경보 아님';}
// Only the displayed slice changes; anchor, event identity, calculations and evidence remain full-window.
function drawSpecialistRange(root,rows,series,options){
 const anchorDate=rows[options.selectedIndex]?.date??null;
 const ticker=$('ticker').value;
 const relative=series[0].key==='value';
 const source=data.series[ticker];
 const prices=relative?(source.rows??source.segments.flat()):rows;
 return mountEventRange(root,rows,series,options,{
  coordinateLabel:'사례 입력 관측점',
  description:'사례의 표시기간만 조절합니다. 사건 기준일·전체 사례 수·고점/저점·회복 및 연구조건은 유지합니다. 기준일이 표시 밖이면 마지막 표시 관측점을 선택합니다.',
  renderChart:(surface,shown,keys,opts)=>{
   const anchor=shown.findIndex(r=>r.date===anchorDate);
   const points=relative?shown.map(r=>({date:r.date,actual:r.value})):shown;
   const onPlot=statementTracker(points,{ticker,prices,returnChart:relative});
   drawTrackerChart(surface,shown,keys,{...opts,onPlot,selectedIndex:anchor<0?null:anchor});
  }
 });
}
function render(){
 const mode=$('mode').value;$('method').textContent=methods[mode];$('resultHeading').textContent=mode==='decline'?'관측된 하락 사례':mode==='surge'?'관측된 상승 사례':'200주 이동평균 교차 후보';
 reset('자료 확인 중');const ticker=$('ticker').value,s=data?.series[ticker];
 if(s?.status!=='ok'){reset(MARKET_INDEX_NAMES[ticker]+' ('+ticker+') 연구용 시세 미확보');if(linkedEvent&&!linkedEvent.invalid)$('linkedEventStatus').textContent='연결 대상 '+linkedEvent.id+' · 해당 지수 자료 미확보';return;}
 $('exportAnchors').disabled=!!data.local;
 if(!data.local){
  const source=data;
  setCurrentMarketEvents({
   label:researchIndexLabel(ticker)+' · '+({decline:'하락',surge:'상승',weekly:'주봉 교차'})[mode]+' · '+s.last,
   read:()=>eventAnchorPacket(source,ticker,mode)
  });
 }
 if(mode!=='decline'){renderExtension(s,mode,ticker);return;}
 const items=segmentedEvents(s,'decline'),events=items.map(x=>x.event);$('status').textContent=MARKET_INDEX_NAMES[ticker]+' ('+ticker+') · '+s.first+' ~ '+s.last+' · '+sourceLabel(s);
 $('results').hidden=false;$('summary').textContent='관측 범위 내 후보 사례 '+events.length+'개 · 미회복 '+events.filter(e=>!e.recovery).length+'개 · 고점이 관측 시작 경계 '+events.filter(e=>e.peakAtDataBoundary).length+'개';
 function show(e,rows){showEnvironment(e.trigger.date);
  $('detail').hidden=false;$('title').textContent=e.trigger.date+' 사례 · 관측 최대 하락 '+e.maxDrawdownPct.toFixed(1)+'%';
  $('dates').textContent='고점 '+e.peak.date+' / T=0 '+e.trigger.date+' / 관측 저점 '+e.trough.date+' / '+(e.recovery?'회복 '+e.recovery.date:'관측 종료까지 미회복');
  $('stages').textContent=Object.entries(e.thresholds).map(([k,p])=>'-'+k+'% 최초 관측 '+p.date).join(' · ');
  const w=eventWindow(rows,e);$('limits').textContent=(e.peakAtDataBoundary?'고점이 자료 시작 경계 · ':'')+(w.beforeTruncated?'사전 관측 일부 부족 · ':'')+(w.afterTruncated?'사후 관측 미완료 또는 부족 · ':'')+'저점·회복은 사후 관측이며 당시 예측 가능성을 의미하지 않습니다.';
  drawSpecialistRange($('chart'),w.rows,[{key:'value',label:'사례 고점 대비 변화율 (%)',changeUnit:'%p',relativePercent:false}],{title:'실제 관측 경로 · T=0 '+e.trigger.date,digits:1,researchDates:true,selectedIndex:w.rows.findIndex(r=>r.sessionOffset===0),markers:[{date:e.peak.date,label:'고점',color:'#61d7a8'},{date:e.trigger.date,...eventMarkerStyle([{kind:'decline'}]),label:'T=0'},{date:e.trough.date,label:'저점',color:'#f38b9e'},...(e.recovery?[{date:e.recovery.date,label:'회복',color:'#61d7a8'}]:[])]});
 }
 for(const {event:e,rows} of [...items].reverse()){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=e.trigger.date+' · -'+e.maxDrawdownPct.toFixed(1)+'%';b.onclick=()=>{clearEventLink();show(e,rows);};$('events').append(b);}
 selectLinked(items,x=>show(x.event,x.rows),()=>{if(items.length)show(items.at(-1).event,items.at(-1).rows);});
}
function renderExtension(s,mode,ticker){
 $('status').textContent=MARKET_INDEX_NAMES[ticker]+' ('+ticker+') · '+s.first+' ~ '+s.last+' · '+sourceLabel(s);$('results').hidden=false;
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.onclick=()=>{clearEventLink();fn();};$('events').append(b);};
 if(mode==='surge'){
  const items=segmentedEvents(s,'surge'),events=items.map(x=>x.event);$('summary').textContent='상승 후보 '+events.length+'개 · 진행 중 '+events.filter(e=>!e.end).length+'개 · 시작 경계 '+events.filter(e=>e.leftCensored).length+'개';
  const show=(e,rows)=>{showEnvironment(e.trigger.date);const w=surgeWindow(rows,e);$('detail').hidden=false;$('title').textContent=e.trigger.date+' · 최대 20 관측일 상승률 +'+e.maxRollingGainPct.toFixed(1)+'%';$('dates').textContent='T=0 '+e.trigger.date+' / 최초 기준일 '+e.base.date+' / 최대 상승률 관측 '+e.strongest.date+' / '+(e.end?'종료 '+e.end.date:'관측 종료까지 진행 중');$('stages').textContent=Object.entries(e.thresholds).map(([k,p])=>'+'+k+'% 최초 관측 '+p.date).join(' · ');$('limits').textContent=(e.leftCensored?'시작 경계 · ':'')+(w.beforeTruncated?'사전 관측 부족 · ':'')+(w.afterTruncated?'사후 관측 부족 · ':'')+'20 관측일 이동 수익률, 누적 상승률 아님. 최대값은 사후 관측.';drawSpecialistRange($('chart'),w.rows,[{key:'value',label:'20 관측일 변화율 (%)',changeUnit:'%p',relativePercent:false}],{researchDates:true,title:'상승 사례',selectedIndex:w.rows.findIndex(r=>r.sessionOffset===0),markers:[{date:e.trigger.date,...eventMarkerStyle([{kind:'surge'}]),label:'T=0'},{date:e.strongest.date,label:'최대 상승률'},...(e.end?[{date:e.end.date,label:'종료'}]:[])]});};
  for(const {event:e,rows} of [...items].reverse())button(e.trigger.date+' · +'+e.maxRollingGainPct.toFixed(1)+'%',()=>show(e,rows));selectLinked(items,x=>show(x.event,x.rows),()=>{if(items.length)show(items.at(-1).event,items.at(-1).rows);});return;
 }
 const result=segmentedWeekly(s),ready=result.ready;$('summary').textContent='200주 평균 산출 '+ready+'개 · 교차 후보 '+result.events.length+'개 · 마지막 관측 주 제외';
 if(!ready){$('summary').textContent+=' · 연속 200주 자료 부족';if(linkedEvent)$('linkedEventStatus').textContent='연결 대상 '+linkedEvent.id+' · 연속 200주 자료 부족';return;}
 const show=(e,x)=>{showEnvironment(e?.confirmationDate);$('detail').hidden=false;$('title').textContent=e?e.observationDate+' · '+(e.direction==='below'?'하향 교차':'상향 교차'):'200주 평균 관측 추세';$('dates').textContent=e?'주별 관측일 '+e.observationDate+' / 다음 주 관측 확인일 '+e.confirmationDate:'주별 최종 관측일 기준';$('stages').textContent=e?'종가 '+e.close.toFixed(1)+' / 200주 평균 '+e.ma.toFixed(1):'교차 후보 없음';$('limits').textContent='거래일 달력 및 최초 정보 가용성 미검증. 확인일 이후 예측 성과를 의미하지 않음.';const i=e?x.series.findIndex(r=>r.date===e.observationDate):x.series.length-1;const a=Math.max(0,i-60),b=Math.min(x.series.length,i+61);drawSpecialistRange($('chart'),x.series.slice(a,b),[{key:'close',label:'주별 관측 종가 (지수 포인트)'},{key:'ma',label:'200주 평균 (지수 포인트)'}],{researchDates:true,title:'200주 평균 연구',selectedIndex:i-a,markers:e?[{date:e.observationDate,...eventMarkerStyle([{kind:'weekly_'+e.direction}]),label:'교차 관측'}]:[]});};
 for(const {event:e,group} of [...result.events].reverse())button(e.observationDate+' · '+(e.direction==='below'?'하향':'상향'),()=>show(e,group));selectLinked(result.events,x=>show(x.event,x.group),()=>{const last=result.events.at(-1);if(last)show(last.event,last.group);else show(null,[...result.groups].reverse().find(g=>g.series.some(r=>Number.isFinite(r.ma))));});
}
$('mode').onchange=()=>{clearEventLink();if(data)render();else $('method').textContent=methods[$('mode').value];};
$('ticker').onchange=()=>{clearEventLink();if(data)render();};
$('method').textContent=methods[$('mode').value];
// Same static Phase 1 artifact as the existing reader. Never fetch an upstream quote.
const published=document.createElement('p');
published.id='eventPublished';published.className='muted';published.setAttribute('role','status');
$('load').parentElement.after(published);
function manualInput(){
 published.textContent='';
 if(!data)reset('수동 자료 선택');
 return ++generation;
}
async function openPublished(automatic){
 const token=++generation;
 data=null;bundle=null;
 if(!automatic)setEventDiscoveryData(null);
 reset('공개 연구 시세 읽는 중');
 published.textContent='1단계 게시 이력 연결 중';
 try{
  const signal=AbortSignal.timeout(20000);
  const d=await loadInflectionHistory((url,opts)=>fetch(url,{...opts,signal}));
  if(token!==generation)return;
  const available=['NDX','SPX'].filter(k=>d.series[k]?.status==='ok');
  if(!available.length)throw Error('no index');
  if(automatic){
   if(!available.includes($('ticker').value))$('ticker').value=available[0];
   $('edScopeMonths').value='36';
  }
  data=d;render();setEventDiscoveryData(data,null);
  const ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'}).format(new Date());
  const dates=['NDX','SPX'].map(k=>{
   const last=d.series[k]?.last;
   if(!available.includes(k))return k+' 미확보';
   const age=(Date.parse(ny)-Date.parse(last))/86400000;
   return k+' '+last+(age>7?' (7일 초과 경과)':age<0?' (현재일 이후 자료)':'');
  });
  published.textContent='1단계 게시 이력 · '+(automatic?'자동 연결':'직접 연결')+' · 마지막 종가일 '+dates.join(' / ')+' · 실시간 시세 아님';
 }catch{
  if(token!==generation)return;
  data=null;bundle=null;setEventDiscoveryData(null);
  reset('공개 연구 시세 미게시 또는 검증 실패');
  published.textContent='1단계 게시 이력을 열 수 없습니다. 다시 읽거나 로컬 JSON·CSV를 선택하세요.';
 }
}
$('load').onclick=()=>openPublished(false);
$('file').onchange=async()=>{const token=manualInput();data=null;bundle=null;setEventDiscoveryData(null);reset('파일 검사 중');try{const f=$('file').files[0];if(!f||f.size>MAX_INFLECTION_BYTES)throw Error('size');const raw=JSON.parse(await f.text());const b=raw?.format===BUNDLE_FORMAT?readResearchBundle(raw,{consent:$('localConsent').checked}):null;const d=b?localInflectionHistory(b.packet,{consent:true}):raw?.format==='INVESTLAB_LOCAL_WAVE_INPUT_V1'?localInflectionHistory(raw,{consent:$('localConsent').checked}):validateInflectionHistory(raw);if(token===generation){data=d;bundle=b;if(d.local)$('ticker').value=b?.packet.ticker??raw.ticker;render();setEventDiscoveryData(data,bundle);}}catch{if(token===generation)reset('연구용 JSON 형식 또는 자료 검증 실패');}};

$('localConsent').onchange=()=>{if(!$('localConsent').checked){if(!data)manualInput();else ++generation;if(data?.local&&!data?.manual){data=null;bundle=null;setEventDiscoveryData(null);reset('개인 자료 사용 해제');}$('file').value='';}};
$('exportAnchors').onclick=()=>{if(data?.local)return;try{const packet=eventAnchorPacket(data,$('ticker').value,$('mode').value);const blob=new Blob([JSON.stringify(packet,null,2)+'\n'],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='INVESTLAB-event-anchors-'+packet.ticker+'-'+packet.mode+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{$('status').textContent='기준일 내보내기 실패';}};

// Manual CSV is independent of public or bundle inputs; no browser storage/network write.
$('edCsvConsent').onchange=()=>{if(!data)manualInput();else ++generation;$('edCsvFile').disabled=!$('edCsvConsent').checked;$('edCsvFile').value='';if(!$('edCsvConsent').checked&&data?.manual){data=null;bundle=null;setEventDiscoveryData(null);reset('수동 자료 사용 해제');$('edCsvStatus').textContent='수동 자료 연결 해제';}};
$('edCsvFile').onchange=async()=>{const token=data?++generation:manualInput();const file=$('edCsvFile').files[0],ticker=$('edCsvTicker').value,source=$('edCsvSource').value,volumeDefinition=$('edCsvVolumeDefinition').value,volumeUnit=$('edCsvVolumeUnit').value;try{if(!file||file.size>4000000||!$('edCsvConsent').checked)throw Error('본인 자료 및 크기 확인 필요');const next=parseManualEventCsv(await file.text(),{ticker,source,volumeDefinition,volumeUnit,consent:true});if(token!==generation||!$('edCsvConsent').checked)return;
 published.textContent='';const old=data?.manual?data.series:{};data={...next,series:{...old,...next.series}};data.asOf=Object.values(data.series).map(s=>s.last).sort().at(-1);bundle=null;$('ticker').value=ticker;const v=describeManualVolumeCoverage(next.series[ticker]);$('edCsvStatus').textContent=researchIndexLabel(ticker)+' · '+next.series[ticker].first+' ~ '+next.series[ticker].last+' · '+next.series[ticker].count+' 관측값 · 서버 전송 없음'+(v?' · 입력 '+v.suppliedRows+'행: 종가·거래량 '+v.paired+' · 종가만 '+v.priceOnly+' · 거래량만 '+v.volumeOnly+' · 둘 다 결측 '+v.bothMissing+' · 동시 가용 중 거래량 0 '+v.zeroVolumePaired+' (공식 거래일 미검증)':' · 거래량 미제공');render();setEventDiscoveryData(data,bundle);
 }catch(e){if(token===generation)$('edCsvStatus').textContent='등록 중단: '+e.message;}finally{if(token===generation)$('edCsvFile').value='';}};

$('specialistShowMarkers').onchange=()=>{$('chart').classList.toggle('event-detail-markers-hidden',!$('specialistShowMarkers').checked);};

 // Mobile-only disclosure of existing routes. No persistence or data changes.
const marketMenuToggle=$('eventMarketMenuToggle'),marketMenu=$('eventMarketMenu'),compactMarketMenu=matchMedia('(max-width:650px)');
function setMarketMenu(open){marketMenu.hidden=!open;marketMenuToggle.setAttribute('aria-expanded',String(open));marketMenuToggle.textContent=open?'시장예측 메뉴 접기':'시장예측 메뉴 펼치기';}
function syncMarketMenu(){setMarketMenu(!compactMarketMenu.matches);}
marketMenuToggle.onclick=()=>setMarketMenu(marketMenu.hidden);
compactMarketMenu.addEventListener('change',syncMarketMenu);syncMarketMenu();

// A linked event must wait for the user's matching source, including invalid links.
if(!linkedEvent&&!location.hash&&/^https?:$/.test(location.protocol))void openPublished(true);

import {discoverMoves,eventCountMatrix,movingAverageEvents,monthlyFiveMA,eventPeriodStart,splitEventRows} from '../analysis/phase2-event-discovery.mjs';
import {discoverMAStructure,MA_STRUCTURE_KINDS} from '../analysis/phase2-ma-structure-events.mjs';
import {discoverPeakRebound,PEAK_REBOUND_DEFAULTS} from '../analysis/phase2-peak-rebound.mjs';
import {RISK_DOMAINS,describeLegacyMarketEvidence} from '../analysis/phase2-core-indicators.mjs';
import {eventEnvironment} from '../analysis/local-research-bundle.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
const $=id=>document.getElementById(id),fmt=n=>Number.isFinite(n)?n.toFixed(2):'미확인';
let data=null,bundle=null,visible=[],offset=0;
const append=(root,tag,value)=>{const e=document.createElement(tag);e.textContent=String(value);root.append(e);return e;};
const tr=(root,values)=>{const r=document.createElement('tr');for(const v of values)append(r,'td',v);root.append(r);};
const indexLabel=t=>t==='NDX'?'나스닥100':'S&P500';
const from=(through,months)=>[eventPeriodStart(through,months),'2000-01-01'].sort().at(-1);
const peakLabels={'first-decline':'초기 조정 관측','rebound-observed':'반등 관측','near-peak-deceleration':'전고점 접근 탄력 둔화','rebound-failure-candidate':'반등 실패 가능성','prior-low-broken':'직전 저점 이탈 확인','peak-recovered':'전고점 회복 (대조 사례)','rolling-breakout':'전고점 돌파 (대조 사례)','observation-expired':'관찰기간 종료'};
const peakEvent=e=>Object.hasOwn(peakLabels,e.kind);
const peakNote=e=>peakLabels[e.kind]+' · 이전 관측 고점 '+e.peakDate+' ('+fmt(e.peakClose)+') · 고점 대비 '+fmt(e.peakDistancePct)+'% · 반등 회복률 '+fmt(e.recoveryPct)+'% · 관측일 종가 '+fmt(e.close)+' · 가격 기반 연구 후보, 미래 하락이나 실제 경보 확정 아님';
const structural=e=>MA_STRUCTURE_KINDS.includes(e.kind);
const orderLabel=o=>({bullish:'정배열',bearish:'역배열',mixed:'혼조'})[o]??'미확인';
const directionLabel=d=>({up:'상승·상향',down:'하락·하향',flat:'횡보·혼조'})[d]??'미확인';
const typeLabel=e=>peakEvent(e)?peakLabels[e.kind]:e.kind==='move'?'변동폭':e.kind==='daily-ma'?e.period+'일선':e.kind==='monthly-ma'?'5개월선':({'ma-pair':e.period+'·'+e.longPeriod+'일선 교차','ma-sequence':'복수 이평선 연속 돌파','ma-failure':e.period+'일선 돌파 실패','ma-slope':e.period+'일선 기울기 전환','ma-order':'이평선 배열 전환','ma-gap':e.period+'일선 이격 확대'})[e.kind]??'미확인';
const valueLabel=e=>peakEvent(e)?fmt(e.peakDistancePct)+'% 고점 대비':e.kind==='move'?fmt(e.strongestReturnPct)+'%':e.kind==='monthly-ma'?'월말 관측 교차':e.kind==='ma-slope'?fmt(e.slopePct)+'% 기울기':e.kind==='ma-order'?orderLabel(e.order):e.kind==='ma-sequence'?e.periods.join('·')+'일선':fmt(e.gapPct)+'% 이격';
const structureNote=e=>({ 'ma-pair':e.direction==='up'?'단기선의 장기선 상향 교차 (골든크로스 후보)':'단기선의 장기선 하향 교차 (데드크로스 후보)','ma-sequence':'최초 돌파 '+e.firstCrossDate+' · '+e.sequenceSessions+' 관측일 내 '+(e.periods??[]).join('·')+'일선 돌파 후보','ma-failure':'최초 '+e.firstCrossDate+' · '+e.elapsedSessions+' 관측일 뒤 반대편 진입 확인','ma-slope':directionLabel(e.previousDirection)+' → '+directionLabel(e.direction)+' · '+e.slopeSessions+' 관측일 변화 '+fmt(e.slopePct)+'%','ma-order':orderLabel(e.previousOrder)+' → '+orderLabel(e.order),'ma-gap':'이격률 '+fmt(e.gapPct)+'% · 탐색 후보 기준 '+e.threshold+'%'})[e.kind]+' · 연구 후보, 실제 추세/원인/예측능력 미검증';
const groups=s=>(s?.segments??(s?.rows?[s.rows]:[])).flatMap(splitEventRows);
// Insert a null separator between known disjoint segments; do not bridge a declared missing session.
function joined(s){const a=[];for(const g of groups(s)){if(a.length){const prior=a.at(-1).date,next=g[0].date,d=new Date(Date.parse(prior)+86400000).toISOString().slice(0,10);if(d<next)a.push({date:d,close:null});else{throw Error('분리된 거래일 자료의 경계 오류');}}a.push(...g);}return a;}
function clearDetail(){$('edDetail').hidden=true;$('edHits').replaceChildren();$('edFollow').replaceChildren();$('edRiskRows').replaceChildren();$('edRiskIndicators').replaceChildren();$('edDetailChart').replaceChildren();$('edRiskStatus').textContent='';}
function clear(){clearDetail();visible=[];offset=0;$('edRows').replaceChildren();$('edCountRows').replaceChildren();$('edChart').replaceChildren();$('edMonthlyStatus').textContent='';$('edSummary').textContent='';$('edScope').textContent='';$('edListStatus').textContent='';$('edPrev').disabled=$('edNext').disabled=true;}
export function setEventDiscoveryData(next,localBundle=null){data=next;bundle=localBundle;clear();$('edStatus').textContent=next?'자료 연결 · 탐색 조건 선택':'자료 미연결';$('edRun').disabled=!data;for(const id of ['edIndex','edScopeMonths','edChartMonths','edListMonths','edDirection','edThreshold','edKind','edWindow','edMA'])$(id).disabled=!data;if(data)render();}
function renderList(){const root=$('edRows');root.replaceChildren();for(const e of visible.slice(offset,offset+50)){
 const r=document.createElement('tr'),td=document.createElement('td'),b=append(td,'button',e.date);b.type='button';b.onclick=()=>show(e);r.append(td);
 for(const v of [indexLabel(e.ticker),typeLabel(e),directionLabel(e.direction),valueLabel(e)])append(r,'td',v);root.append(r);}
 $('edListStatus').textContent=visible.length?'조회 '+(offset+1)+'~'+Math.min(offset+50,visible.length)+' / '+visible.length+'건':'선택한 목록 기간의 후보 없음 (자료범위 확인 필요)';
 $('edPrev').disabled=offset===0;$('edNext').disabled=offset+50>=visible.length;
}
function show(e){const s=data?.series[e.ticker],g=groups(s).find(x=>x.some(r=>r.date===e.date));if(!g)return;const i=g.findIndex(r=>r.date===e.date),a=Math.max(0,i-60),z=Math.min(g.length,i+61);
 $('edDetail').hidden=false;$('edDetailTitle').textContent=e.id+' · '+indexLabel(e.ticker)+' · '+e.date;
 $('edDetailNote').textContent=e.kind==='move'?'동일 방향의 겹치는 수익률 구간을 묶은 후보입니다. 최초 충족일 '+e.date+' · 최종 충족일 '+e.lastDate+' · 최대 변동 '+fmt(e.strongestReturnPct)+'% ('+e.strongestDate+') · 원인·독립성 미검증':e.kind==='daily-ma'?'최초 관측 '+e.date+' · '+e.period+'일선 '+fmt(e.ma)+' · 종가 '+fmt(e.close)+' · 3/5일 확인은 사후 정보':peakEvent(e)?peakNote(e):structural(e)?structureNote(e):'월말 종가 후보 '+e.date+' · 다음 달 관측 확인 '+e.confirmationDate+' · 달력 검증 전';
 const hits=$('edHits');hits.replaceChildren();if(peakEvent(e)){tr(hits,[e.peakDate,'기준 고점','종가',fmt(e.peakClose)]);if(e.troughDate)tr(hits,[e.troughDate,'관측 저점','종가',fmt(e.troughClose)]);if(e.reboundHighDate)tr(hits,[e.reboundHighDate,'반등 고점','종가',fmt(e.reboundHigh)]);if(e.momentum){tr(hits,[e.date,e.momentum.sessions+'관측일 수익률','직전 동일기간',fmt(e.momentum.previousPct)+'%']);tr(hits,[e.date,e.momentum.sessions+'관측일 수익률','현재',fmt(e.momentum.currentPct)+'%']);}for(const [n,v] of Object.entries(e.returns))tr(hits,[e.date,n+'일 수익률','관측',fmt(v)+'%']);for(const [n,v] of Object.entries(e.averages))tr(hits,[e.date,n+'일 이동평균','종가',fmt(v)]);}if(structural(e)){tr(hits,[e.date,typeLabel(e),'관측 기준',valueLabel(e)]);for(const x of e.crosses??[])tr(hits,[x.date,x.period+'일선','선행 돌파','관측']);if(e.kind==='ma-failure')tr(hits,[e.firstCrossDate,e.period+'일선','최초 돌파',directionLabel(e.failedDirection)]);}for(const h of e.hits??[])tr(hits,[h.date,h.window+'일',fmt(h.threshold)+'%',fmt(h.returnPct)+'%']);for(const c of e.confirm??[])tr(hits,[c.date??'미확인',c.sessions+'일 유지','—',{confirmed:'유지',failed:'실패','not-observed':'미확보'}[c.status]]);
 $('edFollow').replaceChildren();for(const f of e.follow??[])tr($('edFollow'),[f.months?f.months+'개월':f.sessions+'일',f.date??'미확인',fmt(f.returnPct),fmt(f.maxDrawdownPct),f.status==='observed'?'사후 관측':'미확보']);
 
 drawTrackerChart($('edDetailChart'),g.slice(a,z).map(r=>({date:r.date,close:r.close})),[{key:'close',label:'지수 종가'}],{title:'사건 전후 관측 종가 (사후 포함)',researchDates:true,markers:[{date:e.date,label:'최초 관측'}]});
 const candidates=bundle?.packet?.ticker===e.ticker?eventEnvironment(bundle,e.date):[],legacy=describeLegacyMarketEvidence(candidates.at(-1));const state={ 'descriptive-unverified':'원자료 후보 · 최초 가용성 미검증','related-metric-only':'관련 지표만 확보 (정의 다름)','not-connected':'미연결'};
 $('edRiskStatus').textContent='사건 이전 16개 위험분야 / 40개 핵심지표 · 독립 검증 0개 · 미연결을 정상으로 판단하지 않음 · 위험점수 없음';
 $('edRiskRows').replaceChildren();for(const d of RISK_DOMAINS){const items=legacy.indicators.filter(x=>x.domainId===d.id);tr($('edRiskRows'),[d.label,items.filter(x=>x.status==='descriptive-unverified').length+' / '+items.length,items.some(x=>x.status==='related-metric-only')?'관련 지표 별도':'—','판단 보류']);}
 $('edRiskIndicators').replaceChildren();for(const x of legacy.indicators)tr($('edRiskIndicators'),[x.label,x.observationDate??'—',state[x.status],x.source]);
 $('edDetail').scrollIntoView({block:'start'});
}
function render(){
 clear();if(!data)return;
 try{
 const list=$('edIndex').value==='both'?['NDX','SPX']:[$('edIndex').value],scope=Number($('edScopeMonths').value),chartMonths=Number($('edChartMonths').value),listMonths=Number($('edListMonths').value),kind=$('edKind').value,dir=$('edDirection').value;
 let all=[],statuses=[],summaries=[];const chartRoot=$('edChart');const structureSelected=kind==='structure'||MA_STRUCTURE_KINDS.includes(kind),peakSelected=kind==='peak-rebound';$('edMA').disabled=structureSelected||peakSelected;
 for(const ticker of list){
  const s=data.series[ticker];if(s?.status!=='ok'){statuses.push(indexLabel(ticker)+' 자료 미확보');continue;}
  const rows=joined(s),to=s.last,start=from(to,scope),chartFrom=from(to,chartMonths),listFrom=from(to,listMonths);
  const windows=$('edWindow').value==='all'?[1,3,5,10,20]:[Number($('edWindow').value)],thresholds=$('edThreshold').value==='both'?[3,5]:[Number($('edThreshold').value)],periods=peakSelected?[5,20,60,120]:structureSelected?[20,50,120,200]:$('edMA').value==='core'?[20,60,120,240]:[Number($('edMA').value)];
  const move=kind==='all'||kind==='move'?discoverMoves(rows,{ticker,from:start,to,windows,thresholds,direction:dir}):null;
  const ma=kind==='all'||kind==='daily-ma'?movingAverageEvents(rows,{ticker,from:[start,chartFrom].sort()[0],to,periods}):null;
  const monthly=kind==='all'||kind==='monthly-ma'?monthlyFiveMA(rows,{ticker,from:start,to}):null;
  const structure=structureSelected?discoverMAStructure(rows,{ticker,from:start,to,periods,kinds:kind==='structure'?MA_STRUCTURE_KINDS:[kind]}):null;
  const peak=peakSelected?discoverPeakRebound(rows,{ticker,from:start,to}):null;
  const items=[...(peak?.events??[]),...(structure?.events??[]),...(move?.events??[]),...(ma?.events??[]).filter(e=>e.date>=start),...(monthly?.events??[])].filter(e=>dir==='both'||e.direction===dir);
  all.push(...items.filter(e=>e.date>=listFrom));
  statuses.push(indexLabel(ticker)+' 실제 확보 '+s.first+' ~ '+s.last+(data.manual?' · '+s.source:'')+' · 탐색 '+start+' ~ '+to+' (자료 마지막 관측일 기준)');
  summaries.push(indexLabel(ticker)+' 변동 기준 충족 '+(move?.hits.length??'미선택')+'건 / 시간구간 묶음 '+(move?.events.length??'미선택')+'건 · 일봉 교차 '+(ma?ma.events.filter(e=>e.date>=start&&(dir==='both'||e.direction===dir)).length:'미선택')+'건 · 월봉 교차 '+(monthly?monthly.events.filter(e=>dir==='both'||e.direction===dir).length:'미선택')+'건'+(structure?' · 이평 구조 후보 '+items.length+'건 (복수 조건 중복 포함) · 관측 조합 '+Object.values(structure.coverage).reduce((a,b)=>a+b,0)+'건':'')+(peak?' · 고점·반등 관측 후보 '+items.length+'건 · 관측 가능 '+peak.coverage.eligible+'일 · 에피소드 '+peak.episodes.length+'개 (중복/의존성 및 실증 검증 전)':''));
  const area=document.createElement('section');append(area,'h3',indexLabel(ticker)+' · '+chartMonths+'개월 조회');const root=document.createElement('div');area.append(root);chartRoot.append(area);
  const source=ma?.series??movingAverageEvents(rows,{ticker,from:chartFrom,to,periods}).series;
  const byDate=new Map(source.map(r=>[r.date,r]));const priceRows=rows.filter(r=>r.date>=chartFrom&&r.date<=to).map(r=>({date:r.date,close:r.close,...Object.fromEntries(periods.map(n=>['ma'+n,byDate.get(r.date)?.ma[n]??null]))}));
  const markers=items.filter(e=>e.date>=chartFrom),byDay=new Map();for(const e of markers)byDay.set(e.date,(byDay.get(e.date)??0)+1);
  drawTrackerChart(root,priceRows,[{key:'close',label:'종가'},...periods.map(n=>({key:'ma'+n,label:n+'일선'}))],{researchDates:true,title:indexLabel(ticker)+' 장기 관측 종가',markers:[...byDay].map(([date,n])=>({date,label:'이벤트 후보 '+n+'건'}))});
  if(monthly){const mr=document.createElement('div');append(area,'h3',indexLabel(ticker)+' · 월봉 5개월 이동평균선');area.append(mr);drawTrackerChart(mr,monthly.series.filter(r=>r.date>=chartFrom),[{key:'close',label:'월말 관측 종가'},{key:'ma',label:'5개월선'}],{researchDates:true,title:'완료 관측 월봉 · 달력 독립 검증 전',markers:monthly.events.filter(e=>e.date>=chartFrom).map(e=>({date:e.date,label:e.direction==='up'?'상향 교차':'하향 교차'}))});
   if(monthly.pending.length){const p=monthly.pending.at(-1);append($('edMonthlyStatus'),'p',indexLabel(ticker)+' 마지막 월 '+p.date+' · 월말 미확인 (확정 교차 제외) · 잠정 5개월선 '+fmt(p.ma)+' · '+({above:'상회',below:'하회',equal:'동일'}[p.direction]??'자료 부족'));}}
  for(const r of eventCountMatrix(rows,{ticker,through:to}))tr($('edCountRows'),[indexLabel(ticker),r.months/12+'년',r.window+'일 ±'+r.threshold+'%',r.observedWindows,r.up,r.down,r.clusters]);
 }
 $('edStatus').textContent=statuses.join(' / ');$('edSummary').textContent=summaries.join(' / ')||'분석할 지수 자료 미확보';$('edScope').textContent='집중연구 '+scope+'개월 · 그래프 '+chartMonths+'개월 · 목록 '+listMonths+'개월 · 기준 충족 건수는 시간구간 묶음과 다르며, 동일 원인 사건 수로 단정하지 않습니다.'+(structureSelected?' 구조 연구: 20·50·120·200일선, 단·장기선 20/50·50/200 조합, 5관측일 비교 및 이격률 후보 기준. 검증된 경보 기준 아님.':'')+(peakSelected?' 고점·반등 연구: '+PEAK_REBOUND_DEFAULTS.lookback+'관측일 고점, 조정 '+PEAK_REBOUND_DEFAULTS.correctionPct+'%, 근접 '+PEAK_REBOUND_DEFAULTS.nearPeakPct+'%, 회복 '+PEAK_REBOUND_DEFAULTS.reboundPct+'%, 반등 고점 대비 후퇴 '+PEAK_REBOUND_DEFAULTS.retreatPct+'%의 미검증 후보 설정. 가격만 이용하며 실제 경보 없음.':'');
 visible=all.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));renderList();
 }catch(e){clear();$('edStatus').textContent='탐색 중단: '+e.message;}
}
$('edRun').onclick=render;$('edPrev').onclick=()=>{offset=Math.max(0,offset-50);renderList();};$('edNext').onclick=()=>{offset+=50;renderList();};
for(const id of ['edIndex','edScopeMonths','edChartMonths','edListMonths','edDirection','edThreshold','edKind','edWindow','edMA'])$(id).onchange=render;

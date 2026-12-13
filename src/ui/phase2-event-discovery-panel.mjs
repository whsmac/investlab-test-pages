import {discoverMoves,eventCountMatrix,movingAverageEvents,monthlyFiveMA,eventPeriodStart,splitEventRows} from '../analysis/phase2-event-discovery.mjs';
import {RISK_DOMAINS,describeLegacyMarketEvidence} from '../analysis/phase2-core-indicators.mjs';
import {eventEnvironment} from '../analysis/local-research-bundle.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
const $=id=>document.getElementById(id),fmt=n=>Number.isFinite(n)?n.toFixed(2):'미확인';
let data=null,bundle=null,visible=[],offset=0;
const append=(root,tag,value)=>{const e=document.createElement(tag);e.textContent=String(value);root.append(e);return e;};
const tr=(root,values)=>{const r=document.createElement('tr');for(const v of values)append(r,'td',v);root.append(r);};
const indexLabel=t=>t==='NDX'?'나스닥100':'S&P500';
const from=(through,months)=>[eventPeriodStart(through,months),'2000-01-01'].sort().at(-1);
const groups=s=>(s?.segments??(s?.rows?[s.rows]:[])).flatMap(splitEventRows);
// Insert a null separator between known disjoint segments; do not bridge a declared missing session.
function joined(s){const a=[];for(const g of groups(s)){if(a.length){const prior=a.at(-1).date,next=g[0].date,d=new Date(Date.parse(prior)+86400000).toISOString().slice(0,10);if(d<next)a.push({date:d,close:null});else{throw Error('분리된 거래일 자료의 경계 오류');}}a.push(...g);}return a;}
function clearDetail(){$('edDetail').hidden=true;$('edHits').replaceChildren();$('edFollow').replaceChildren();$('edRiskRows').replaceChildren();$('edRiskIndicators').replaceChildren();$('edDetailChart').replaceChildren();$('edRiskStatus').textContent='';}
function clear(){clearDetail();visible=[];offset=0;$('edRows').replaceChildren();$('edCountRows').replaceChildren();$('edChart').replaceChildren();$('edMonthlyStatus').textContent='';$('edSummary').textContent='';$('edScope').textContent='';$('edListStatus').textContent='';$('edPrev').disabled=$('edNext').disabled=true;}
export function setEventDiscoveryData(next,localBundle=null){data=next;bundle=localBundle;clear();$('edStatus').textContent=next?'자료 연결 · 탐색 조건 선택':'자료 미연결';$('edRun').disabled=!data;for(const id of ['edIndex','edScopeMonths','edChartMonths','edListMonths','edDirection','edThreshold','edKind','edWindow','edMA'])$(id).disabled=!data;if(data)render();}
function renderList(){const root=$('edRows');root.replaceChildren();for(const e of visible.slice(offset,offset+50)){
 const r=document.createElement('tr'),td=document.createElement('td'),b=append(td,'button',e.date);b.type='button';b.onclick=()=>show(e);r.append(td);
 for(const v of [indexLabel(e.ticker),e.kind==='move'?'변동폭':e.kind==='daily-ma'?e.period+'일선':'5개월선',e.direction==='up'?'상승·상향':'하락·하향',e.kind==='move'?fmt(e.strongestReturnPct)+'%':e.kind==='daily-ma'?fmt(e.gapPct)+'% 이격':'월말 관측 교차'])append(r,'td',v);root.append(r);}
 $('edListStatus').textContent=visible.length?'조회 '+(offset+1)+'~'+Math.min(offset+50,visible.length)+' / '+visible.length+'건':'선택한 목록 기간의 후보 없음 (자료범위 확인 필요)';
 $('edPrev').disabled=offset===0;$('edNext').disabled=offset+50>=visible.length;
}
function show(e){const s=data?.series[e.ticker],g=groups(s).find(x=>x.some(r=>r.date===e.date));if(!g)return;const i=g.findIndex(r=>r.date===e.date),a=Math.max(0,i-60),z=Math.min(g.length,i+61);
 $('edDetail').hidden=false;$('edDetailTitle').textContent=e.id+' · '+indexLabel(e.ticker)+' · '+e.date;
 $('edDetailNote').textContent=e.kind==='move'?'동일 방향의 겹치는 수익률 구간을 묶은 후보입니다. 최초 충족일 '+e.date+' · 최종 충족일 '+e.lastDate+' · 최대 변동 '+fmt(e.strongestReturnPct)+'% ('+e.strongestDate+') · 원인·독립성 미검증':e.kind==='daily-ma'?'최초 관측 '+e.date+' · '+e.period+'일선 '+fmt(e.ma)+' · 종가 '+fmt(e.close)+' · 3/5일 확인은 사후 정보':'월말 종가 후보 '+e.date+' · 다음 달 관측 확인 '+e.confirmationDate+' · 달력 검증 전';
 const hits=$('edHits');hits.replaceChildren();for(const h of e.hits??[])tr(hits,[h.date,h.window+'일',fmt(h.threshold)+'%',fmt(h.returnPct)+'%']);for(const c of e.confirm??[])tr(hits,[c.date??'미확인',c.sessions+'일 유지','—',{confirmed:'유지',failed:'실패','not-observed':'미확보'}[c.status]]);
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
 let all=[],statuses=[],summaries=[];const chartRoot=$('edChart');
 for(const ticker of list){
  const s=data.series[ticker];if(s?.status!=='ok'){statuses.push(indexLabel(ticker)+' 자료 미확보');continue;}
  const rows=joined(s),to=s.last,start=from(to,scope),chartFrom=from(to,chartMonths),listFrom=from(to,listMonths);
  const windows=$('edWindow').value==='all'?[1,3,5,10,20]:[Number($('edWindow').value)],thresholds=$('edThreshold').value==='both'?[3,5]:[Number($('edThreshold').value)],periods=$('edMA').value==='core'?[20,60,120,240]:[Number($('edMA').value)];
  const move=kind==='all'||kind==='move'?discoverMoves(rows,{ticker,from:start,to,windows,thresholds,direction:dir}):null;
  const ma=kind==='all'||kind==='daily-ma'?movingAverageEvents(rows,{ticker,from:[start,chartFrom].sort()[0],to,periods}):null;
  const monthly=kind==='all'||kind==='monthly-ma'?monthlyFiveMA(rows,{ticker,from:start,to}):null;
  const items=[...(move?.events??[]),...(ma?.events??[]).filter(e=>e.date>=start),...(monthly?.events??[])].filter(e=>dir==='both'||e.direction===dir);
  all.push(...items.filter(e=>e.date>=listFrom));
  statuses.push(indexLabel(ticker)+' 실제 확보 '+s.first+' ~ '+s.last+(data.manual?' · '+s.source:'')+' · 탐색 '+start+' ~ '+to+' (자료 마지막 관측일 기준)');
  summaries.push(indexLabel(ticker)+' 변동 기준 충족 '+(move?.hits.length??'미선택')+'건 / 시간구간 묶음 '+(move?.events.length??'미선택')+'건 · 일봉 교차 '+(ma?ma.events.filter(e=>e.date>=start&&(dir==='both'||e.direction===dir)).length:'미선택')+'건 · 월봉 교차 '+(monthly?monthly.events.filter(e=>dir==='both'||e.direction===dir).length:'미선택')+'건');
  const area=document.createElement('section');append(area,'h3',indexLabel(ticker)+' · '+chartMonths+'개월 조회');const root=document.createElement('div');area.append(root);chartRoot.append(area);
  const source=ma?.series??movingAverageEvents(rows,{ticker,from:chartFrom,to,periods}).series;
  const byDate=new Map(source.map(r=>[r.date,r]));const priceRows=rows.filter(r=>r.date>=chartFrom&&r.date<=to).map(r=>({date:r.date,close:r.close,...Object.fromEntries(periods.map(n=>['ma'+n,byDate.get(r.date)?.ma[n]??null]))}));
  const markers=items.filter(e=>e.date>=chartFrom),byDay=new Map();for(const e of markers)byDay.set(e.date,(byDay.get(e.date)??0)+1);
  drawTrackerChart(root,priceRows,[{key:'close',label:'종가'},...periods.map(n=>({key:'ma'+n,label:n+'일선'}))],{researchDates:true,title:indexLabel(ticker)+' 장기 관측 종가',markers:[...byDay].map(([date,n])=>({date,label:'이벤트 후보 '+n+'건'}))});
  if(monthly){const mr=document.createElement('div');append(area,'h3',indexLabel(ticker)+' · 월봉 5개월 이동평균선');area.append(mr);drawTrackerChart(mr,monthly.series.filter(r=>r.date>=chartFrom),[{key:'close',label:'월말 관측 종가'},{key:'ma',label:'5개월선'}],{researchDates:true,title:'완료 관측 월봉 · 달력 독립 검증 전',markers:monthly.events.filter(e=>e.date>=chartFrom).map(e=>({date:e.date,label:e.direction==='up'?'상향 교차':'하향 교차'}))});
   if(monthly.pending.length){const p=monthly.pending.at(-1);append($('edMonthlyStatus'),'p',indexLabel(ticker)+' 마지막 월 '+p.date+' · 월말 미확인 (확정 교차 제외) · 잠정 5개월선 '+fmt(p.ma)+' · '+({above:'상회',below:'하회',equal:'동일'}[p.direction]??'자료 부족'));}}
  for(const r of eventCountMatrix(rows,{ticker,through:to}))tr($('edCountRows'),[indexLabel(ticker),r.months/12+'년',r.window+'일 ±'+r.threshold+'%',r.observedWindows,r.up,r.down,r.clusters]);
 }
 $('edStatus').textContent=statuses.join(' / ');$('edSummary').textContent=summaries.join(' / ')||'분석할 지수 자료 미확보';$('edScope').textContent='집중연구 '+scope+'개월 · 그래프 '+chartMonths+'개월 · 목록 '+listMonths+'개월 · 기준 충족 건수는 시간구간 묶음과 다르며, 동일 원인 사건 수로 단정하지 않습니다.';
 visible=all.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));renderList();
 }catch(e){clear();$('edStatus').textContent='탐색 중단: '+e.message;}
}
$('edRun').onclick=render;$('edPrev').onclick=()=>{offset=Math.max(0,offset-50);renderList();};$('edNext').onclick=()=>{offset+=50;renderList();};
for(const id of ['edIndex','edScopeMonths','edChartMonths','edListMonths','edDirection','edThreshold','edKind','edWindow','edMA'])$(id).onchange=render;

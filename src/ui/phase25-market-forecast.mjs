import {observeDip,observeRebound} from '../phase25/rebound-observations.mjs';
import {observationTiming,observeFloor} from '../phase25/alert-observations.mjs';
import {periodLabel} from '../analysis/forecast-periods.mjs';
import {briefingLink} from '../phase25/public-news.mjs';
import {axisFont,axisTicks,levelScale} from '../phase25/chart-axis.mjs';
import {linkIndex,pointControls,chartPointer} from '../phase25/ui.mjs';
import {watchModel} from '../phase25/model-window.mjs';
import {monitor} from '../phase25/monitor.mjs';
import {ruleKey,checkTrade} from '../phase25/trade-alerts.mjs';
import {alertKey,decide} from '../phase25/alerts.mjs';
import {briefingItems,publishedNews} from '../phase25/news.mjs';
import {recordBatch,readStoredIssues,settleIssues,issueBlock,pendingMaturities} from '../phase25/records.mjs';
import {selection,periodHeaders,priorityLabel} from '../phase25/selection.mjs';
import {forecast,focusModel,candidates,horizons,basis,models,currentVersions,proposal,readForecast} from '../analysis/phase25-market-forecast.mjs';

const $ = selector => document.querySelector(selector);
const chart = $('#chart'), probe = $('#probe'), ticker = $('#ticker');
const format = value => value.toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2});
const label = point => point.date ?? '+'+point.session+'거래일';
const kind = point => point.date ? '보고' : '추정';
let points, boundary, step, marker, cursor, guide, left;
const styles=[
  {color:'var(--gold)',dash:'none'},
  {color:'#54e6bd',dash:'9 5'},
  {color:'#ef9aff',dash:'2 4'}
];
let comparison=[];
const legend=document.createElement('div');
legend.className='path-legend';
chart.closest('.plot').after(legend);
function renderLegend(){
  legend.replaceChildren();
  legend.hidden=!comparison.length;
  if(!comparison.length)return;
  const heading=document.createElement("b");
  heading.textContent=periodLabel(choice.horizon)+" 전망값 · 추정";
  legend.append(heading);
  for(const {model,estimates,color,dash} of comparison){
    const row=document.createElement('div');
    const sample=document.createElementNS(chart.namespaceURI,'svg');
    sample.setAttribute('viewBox','0 0 32 6');
    sample.setAttribute('aria-hidden','true');
    const stroke=document.createElementNS(chart.namespaceURI,'line');
    stroke.setAttribute('x2',32);
    stroke.setAttribute('y1',3);
    stroke.setAttribute('y2',3);
    stroke.setAttribute('stroke',color);
    stroke.setAttribute('stroke-width',3);
    stroke.setAttribute('stroke-dasharray',dash);
    sample.append(stroke);
    const name=document.createElement('span');
    name.textContent=models[model];
    const value=document.createElement('strong');
    value.style.color=color;
    value.textContent=estimates.length?format(estimates.at(-1).close):'보류';
    row.append(sample,name,value);
    legend.append(row);
  }
}
const periodKey='phase25.historyPeriod';
const buttons=[...document.querySelectorAll('#historyPeriod button')];

function svg(tag,attrs,text='') {
  const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  node.textContent = text;
  chart.append(node);
  return node;
}

const sync=pointControls($('#reading'),i=>inspect(i,true));
function inspect(index,highlight=false) {
  sync(index,points.length-1,boundary);
  probe.value = index;
  const point = points[index];
  const multi=comparison.length>0&&index>boundary;
  const reading = label(point)+' · '+kind(point)+' · '+(multi?
    comparison.map(f=>models[f.model]+' '+(f.estimates.length?format(f.estimates[index-boundary-1].close):'보류')).join(' · '):
    format(point.close));
  marker.setAttribute('visibility',multi?'hidden':'visible');
  $('#reading').textContent = reading;
  probe.setAttribute('aria-valuetext',reading);
  cursor.setAttribute('x1',point.x);
  cursor.setAttribute('x2',point.x);
  marker.setAttribute('cx',points[index].x);
  marker.setAttribute('cy',points[index].y);
  const color=index>boundary?'var(--gold)':'var(--blue)';
  marker.setAttribute('fill',color);
  guide.setAttribute('y1',point.y);
  guide.setAttribute('y2',point.y);
  guide.setAttribute('visibility',highlight&&!multi?'visible':'hidden');
  const tip=$('#pointLabel');
  tip.hidden=!highlight||multi;
  if(multi)return;
  if(highlight){
    tip.textContent=reading;
    tip.style.borderColor=color;
    tip.style.left=Math.max(0,Math.min(chart.clientWidth-tip.offsetWidth,point.x-tip.offsetWidth/2))+'px';
    tip.style.top=(point.y<tip.offsetHeight+14?point.y+12:point.y-tip.offsetHeight-12)+'px';
  }
}

const ruler=document.createElement('canvas').getContext('2d');
const measure=text=>ruler.measureText(text).width;
function draw() {
  if(!points || !chart.clientWidth) return;
  chart.style.font=ruler.font=axisFont(chart.clientWidth);
  const right = chart.clientWidth-7, bottom = chart.clientHeight-32;
  const scale=levelScale([...points,...comparison.flatMap(f=>f.estimates)].map(p=>p.close),bottom-12);
  left=Math.ceil(Math.max(...scale.ticks.map(v=>measure(scale.format(v))))+10);
  probe.style.marginLeft=(left-8)+'px';
  probe.style.width=(right-left+15)+'px';
  step=(right-left)/Math.max(1,points.length-1);
  const y=value=>12+(bottom-12)*scale.ratio(value);
  points.forEach((p,i)=>{p.x=left+i*step; p.y=y(p.close);});
  chart.replaceChildren();
  const base = points[boundary];
  if(boundary<points.length-1) {
    svg('rect',{x:base.x,y:12,width:right-base.x,height:bottom-12,fill:'#ffca7612'});
    svg('line',{x1:base.x,x2:base.x,y1:12,y2:bottom,stroke:'#889ab2','stroke-dasharray':'3 4'});
  }
  for(const tick of axisTicks(points.map(label),i=>points[i].x,left,right,measure,boundary)){
    const x=points[tick.i].x;
    svg('line',{x1:x,x2:x,y1:12,y2:bottom,stroke:'#829bbc28'});
    svg('text',{x:tick.start,y:bottom+22},tick.text);
  }
  for(const value of scale.ticks) {
    svg('line',{x1:left,x2:right,y1:y(value),y2:y(value),stroke:'#32435c'});
    svg('text',{x:left-6,y:y(value)+4,'text-anchor':'end'},scale.format(value));
  }
  function line(path,color,dash) {
    svg('polyline',{points:path.map(p=>[p.x,p.y].join(',')).join(' '),
      stroke:color,'stroke-width':2.6,'stroke-linejoin':'round','stroke-dasharray':dash,fill:'none'});
  }
  const actual=points.slice(0,boundary+1);
  const gradient=svg('linearGradient',{id:'historyFill',x2:0,y2:1});
  for(const [offset,opacity] of [[0,.19],[1,.01]]){
    const stop=document.createElementNS(chart.namespaceURI,'stop');
    stop.setAttribute('offset',offset);
    stop.setAttribute('stop-color','var(--blue)');
    stop.setAttribute('stop-opacity',opacity);
    gradient.append(stop);
  }
  svg('polygon',{fill:'url(#historyFill)',points:[left+','+bottom,...actual.map(p=>p.x+','+p.y),base.x+','+bottom].join(' ')});
  line(actual,'var(--blue)','none');
  if(step>=9)for(const p of actual.slice(0,-1)){
    svg('circle',{cx:p.x,cy:p.y,r:2.5,fill:'var(--blue)'});
  }
  if(comparison.length){
    for(const {estimates,color,dash} of comparison){
      if(!estimates.length)continue;
      const path=estimates.map((p,i)=>({x:points[boundary+i+1].x,y:y(p.close)}));
      line([base,...path],color,dash);
      svg('circle',{cx:right,cy:path.at(-1).y,r:3.5,fill:color});
    }
  }else if(boundary<points.length-1){
    line(points.slice(boundary),'var(--gold)','6 4');
    const end=points.at(-1);
    svg('circle',{cx:end.x,cy:end.y,r:4,fill:'var(--gold)'});
  }
  guide=svg('line',{x1:left,x2:right,stroke:'#deecff88','stroke-dasharray':'3 4'});
  cursor=svg('line',{y1:12,y2:bottom,stroke:'#deecffa8','stroke-width':1});
  svg('circle',{cx:base.x,cy:base.y,r:4,fill:'var(--blue)'});
  marker = svg('circle',{r:5,stroke:'#fff','stroke-width':2});
  inspect(probe.valueAsNumber);
}

let stopWindow;
function show(rows,items,inputIssues,expired=false) {
  stopWindow?.();
  stopWindow=watchModel(choice.model,()=>show(rows,items,inputIssues,true));
  const result=compare(rows,items);
  const {actual,estimates,matches,coverage} = result;
  const latest = actual.at(-1);
  // Only the displayed history changes. Keep the forecast, evidence and issue date fixed.
  const history=rows.slice(-120);
  const start=history.findLastIndex((r,i)=>r.breakBefore||i>0&&Date.parse(r.date)-Date.parse(history[i-1].date)>7*86400000);
  const available=history.slice(Math.max(0,start));
  const saved=Number(sessionStorage.getItem(periodKey));
  let period=buttons.some(b=>Number(b.value)===saved)?saved:20;
  function display(){
   const visible=available.slice(-period);
   boundary=visible.length-1;
   const end=estimates.at(-1);
   $('#model').classList.toggle('combined',!!comparison.length);
   $('#forecastEnd').textContent=comparison.length?periodLabel(choice.horizon):end?periodLabel(choice.horizon)+' · '+format(end.close):'';
   points=[...visible,...estimates].map(p=>({...p}));
   for(const button of buttons){
    button.disabled=Number(button.value)>available.length;
    button.setAttribute('aria-pressed',Number(button.value)===period);
   }
   $('tbody').replaceChildren(...points.flatMap((point,i)=>{
     if(comparison.length&&i>boundary)return comparison.map(f=>{
       const row=document.createElement('tr');
       const observation=f.estimates[i-boundary-1];
       for(const value of [label(point),models[f.model]+' · 추정',observation?format(observation.close):'보류'])row.insertCell().textContent=value;
       return row;
     });
     const row = document.createElement('tr');
     for(const value of [label(point),kind(point),format(point.close)]) row.insertCell().textContent=value;
     return row;
   }));
   probe.max=points.length-1;
   probe.value=boundary;
   draw();
  }
  for(const button of buttons)button.onclick=()=>{period=Number(button.value);sessionStorage.setItem(periodKey,button.value);display();};
  if(period>available.length)period=Number(buttons.filter(b=>Number(b.value)<=available.length).at(-1)?.value??20);
  $('#level').textContent = format(latest.close);
  $('#asOf').textContent = latest.date+' 기준 · 보고';
  $('#source').textContent = latest.date+' 기준 · Yahoo Finance · 종가(보고)';
  $('#model').hidden = !estimates.length;
  $('#missing').hidden = !!estimates.length;
  $('#missing').textContent=coverage?.hold??'비교할 관측 자료가 부족해 모델 전망을 보류합니다.';
  const family=['bufferedRelease','marginHistory','segmentAgreement','creditPrecision','creditHistory','releasePersistence','relativeLeadership','h6Release','pairedMoves','confirmedMoves','memoryConfirmation','jointDecline','datedValuation','rollingFollow','rollingDecline'].includes(result.model)?'rollingRelease':result.model;
  $('#method').textContent=models[result.model]+' · 검증 중인 후보 · '+basis[result.model]+' Yahoo Finance 보고 종가 · 중복 없는 사례 '+matches+'건 · 이후 '+periodLabel(choice.horizon)+' 추정. 각 기간별로 사례를 다시 선정합니다.';
  if(coverage)for(const warning of new Set(Object.values(inputIssues)))$('#method').textContent+=' '+warning+'.';
  if(coverage&&estimates.length)$('#method').textContent+=' 트래커 '+coverage.used.length+'/47개 활용. 과거 사례의 지표 변화 방향 일치도에 따라 가중치를 0.5~1.5로 조정합니다. 입력이 2개 미만이면 보류합니다.';
  if(['rollingDecline','rollingFollow'].includes(result.model)&&estimates.length)$('#method').textContent+=' 제안 v93 · 후속 게시 자료만 사용하며 이전 검토판의 현재 신호는 이월하지 않습니다. '+(coverage.events.sparseFollow?'발표 직후 대조가 3일 미만이어서 발표 대응일과 직후 거래일을 제외한 비교군만 반영했습니다.':'발표 직후에도 두 지수와 금리의 방향 신호가 유지될 때만 발표 신호를 반영합니다.');
  if(['jointDecline','memoryConfirmation'].includes(result.model)&&estimates.length)$('#method').textContent+=' 제안 v99 · v90의 선행 배수 가정에 12/14와 12/29 동일 규격 현물 호가 대조를 적용합니다. 두 기간의 방향이 맞는 제품 비중으로 DRAM 신호 강도를 제한합니다. 12/29 미국 정규장 마감 전 한정입니다.';
  if(result.model==='datedValuation'&&estimates.length)$('#method').textContent+=' 제안 v90 · 12월 29일 XTB 보도 확인 후 미국 장 마감 전 한정 · NDX 선행 배수 확대를 두 지수 모두의 부담으로 가정합니다. 12월 28일 종가 당시에는 미확인입니다.';
  if(coverage?.cross?.downside&&estimates.length)$('#method').textContent+=' 제안 · 과거와 최근 18회 중 두 지수 동반 하락 여부가 다른 날의 비율만큼 사례 배율을 중립에 가깝게 조정합니다.';
  if(coverage?.cross?.compareMoves&&estimates.length)$('#method').textContent+=' 제안 v79 · 두 지수의 과거와 최근 일별 절대 등락률 중앙값을 비교합니다. 변동폭이 덜 비슷한 지수의 비율만큼만 상대 강세 효과를 유지합니다.';
  if(coverage?.h6Calendar&&estimates.length)$('#method').textContent+=' 제안 v73 · 1.5에 기록된 연준 H.6 발표일을 25거래일 대조에 포함합니다. M2 수치와 수정 이력은 전망에 사용하지 않습니다.';
  if(coverage?.cross?.leadership&&estimates.length)$('#method').textContent+=' 제안 v67 · 최근 18회와 과거 같은 구간에서 NDX·SPX 상대 강세가 일치한 비율로 금리·환율·유가 경로의 영향을 조정합니다. 마지막 등락은 제외합니다.';
  if(['releasePersistence','confirmedMoves','memoryConfirmation','jointDecline','datedValuation'].includes(result.model)&&estimates.length)$('#method').textContent+=' 제안 v63 · 25거래일 중 발표 대응일과 직후 거래일에 두 지수와 10년물의 방향 신호가 이어질 때만 발표 신호를 반영합니다. 다음 날도 발표일이거나 자료가 없으면 해당 신호는 중립입니다.';
  if(['creditHistory','releasePersistence','confirmedMoves','memoryConfirmation','jointDecline','datedValuation'].includes(result.model)&&estimates.length)$('#method').textContent+=' 제안 v59 · v54에 FINRA 13개월 보고를 연결해 직전 11회 절대 변동 중 최신 변화와 같은 방향의 비중만 신용잔고 신호에 적용합니다.';
  if(['creditPrecision','creditHistory','releasePersistence','confirmedMoves','memoryConfirmation','jointDecline','datedValuation'].includes(result.model)&&estimates.length)$('#method').textContent+=' 제안 v54 · 두 시점의 표시값이 반올림됐다고 가정해 CDX 변화폭에서 IG 0.10bp, HY 0.55bp까지 제외하고 남은 비율만 반영합니다.';
  if(coverage?.publicationDay)$('#method').textContent+=' 제안 v'+currentVersions[result.model]+' · '+coverage.publicationDay+' 게시 · 발표 대응 '+coverage.events.sessions.length+'일, 기타 '+coverage.events.other.length+'일, 표본 부족으로 제외 '+coverage.events.omitted+'일.';
  if(coverage?.rolling)$('#method').textContent+=' 유사 구간 거리로 가중치에 0.5~1배를 추가 적용합니다. '+(coverage.rolling==='history'?'이번 게시일은 검증된 이력만 사용하며 이전 검토판의 신호를 제외합니다.':'동일 검토판 신호를 함께 사용합니다.');
  if(['creditSample','rateEvents','memoryMix','breadthEvents','policyEvents','rollingBreadth','crossPath','releaseMix','jointStrength','sectorBreadth','flashSpot','weeklyClose','stockBreadth','releaseExcess','rollingRelease'].includes(family)&&coverage?.adjustment&&estimates.length)$('#method').textContent+=' 제안 · VIX와 CDX IG 보고·HY 환산 추정을 위험 신호 한 묶음으로 계산합니다. 실제 지수 호가와 다를 수 있습니다.';
  if(coverage?.used.some(v=>v.mix))$('#method').textContent+=' 제안 · 삼성전자 HBM 혼합 평균판매가격 전망의 방향만 메모리 묶음에 반영합니다. 동일 규격 계약단가 미확보.';
  if(coverage?.cross?.segmented)$('#method').textContent+=' 18회 등락을 6회씩 나눠 전체 일치 방향을 뒷받침한 구간의 비율만큼 가중치 변화를 반영합니다.';
  if(coverage?.cross&&estimates.length)$('#method').textContent+=' 제안 · '+coverage.cross.comparable+'개 과거 구간에서 지표 2종 이상의 일별 방향을 비교했습니다. 반대 방향이 많을수록 사례 비중을 줄입니다.';
  if(['weeklyClose','stockBreadth','releaseExcess','rollingRelease'].includes(family)&&coverage?.adjustment&&estimates.length)$('#method').textContent+=' 제안 · 연준 지급준비금과 TGA의 주평균 증감을 같은 주 수요일 잔액과 전주 평균의 차이로 대조합니다. 방향이 다르면 중립, 같은 방향이면 증감의 최대 100%까지 반영합니다.';
  if(['flashSpot','weeklyClose','stockBreadth','releaseExcess','rollingRelease'].includes(family)&&coverage?.adjustment&&estimates.length)$('#method').textContent+=' 제안 · 12월 29일 검토판에서 NAND 계약가 전망을 12월 21일 칩 현물 호가 4종의 방향으로 교체합니다. DRAM과 NAND는 각각 상승·하락 제품 수 차이를 전체 제품 수로 나눠 반영합니다. 웨이퍼·SSD는 제외합니다.';
  if(['sectorBreadth','flashSpot','weeklyClose','stockBreadth','releaseExcess','rollingRelease'].includes(family)&&estimates.length)$('#method').textContent+=' 제안 · 1.5의 11개 업종 ETF 중 지수와 같은 방향의 수에서 반대 방향의 수를 빼고 11로 나눈 비율을 곱합니다. 동률 또는 반대 우세는 0입니다. 업종은 47개 지표와 별도로 확인합니다.';
  if(['stockBreadth','releaseExcess','rollingRelease'].includes(family)&&estimates.length)$('#method').textContent+=' 제안 · 지수와 방향이 같은 ETF의 지지표는 해당 업종 대표 종목 중 같은 방향의 비율만 반영합니다. 반대 표는 유지합니다.';
  if(['releaseExcess','rollingRelease'].includes(family)&&coverage?.events?.sessions.length&&estimates.length)$('#method').textContent+=' 제안 · 발표 대응일에는 두 지수와 10년물 각각의 절대변동 중 기타 거래일 중앙값을 넘은 비율을 비교해 가장 작은 비율만큼 신호를 반영합니다.';
  if(['jointStrength','sectorBreadth','flashSpot','weeklyClose','stockBreadth','releaseExcess','rollingRelease'].includes(family)&&estimates.length)$('#method').textContent+=' 제안 · 두 지수와 미국 10년물의 절대 변동폭을 각각 공통 관측일 중앙값과 비교합니다. 가장 약한 움직임만큼만 반대 신호를 적용하며 최대 100%입니다.';
  if(coverage?.events?.releaseTypes)$('#method').textContent+=' 제안 · 발표 '+coverage.events.releaseTypes+'종의 반복 횟수에 반비례해 대응일 비중을 조정합니다. 같은 날 여러 발표가 있으면 비중을 평균합니다. 발표 수치는 쓰지 않습니다.';
  if(coverage?.events?.policy)$('#method').textContent+=' 제안 · 연준 목표금리 변경 효력일 '+coverage.events.policy.effective+'부터 발표 반응을 집계합니다. 금리 상·하한은 입력하지 않습니다.';
  if(coverage?.events?.other){
    const {sessions,other,factors,buffer}=coverage.events;
    if(buffer)$('#method').textContent+=' 다른 발표와 겹치지 않은 발표 직후 '+buffer.length+'거래일을 비교군에서 제외했습니다.';
    if(result.model==='marginHistory')$('#method').textContent+=' '+coverage.used.find(r=>r.id==='margin_debt').description+'.';
    $('#method').textContent+=' 제안 · 최근 '+(buffer||coverage.h6Calendar?25:20)+'거래일 중 두 지수와 10년물 금리를 함께 확인한 날만 사용합니다. '+
      (sessions.length?'확인한 발표 대응일 '+sessions.length+'일과 그 밖의 '+other.length+'일을 절반씩 반영합니다.':'발표 대조 조건이 충족되지 않아 그 밖의 '+other.length+'일만 반영합니다.')+
      ' 두 지수의 방향이 같고 금리가 반대일 때만 방향을 반영하며 마지막 날 변동폭의 '+format(100*factors.at(-1))+'%를 유지합니다.';
  }else if(coverage?.events?.breadth)$('#method').textContent+=' 제안 · 발표일에 NDX와 SPX가 같은 방향이고 미국 10년물 금리는 반대로 움직인 경우만 방향을 반영합니다. 같은 거래일의 발표는 한 번만 셉니다.';
  else if(coverage?.events?.paired)$('#method').textContent+=' 제안 · 발표일 지수와 미국 10년물 금리가 반대 방향일 때만 지수 방향을 사용합니다. 같은 방향과 보합은 중립입니다.';
  if(coverage?.events&&!coverage.events.other)$('#method').textContent+=' 제안 · 최근 20거래일 중 공식 발표에 대응하는 '+coverage.events.sessions.length+'일의 종가 등락을 사용합니다. 마지막 날 발표일 조정 전 변동폭의 '+format(100*coverage.events.factors.at(-1))+'%를 유지합니다. 발표 지표 수치는 제외합니다.';
  if(coverage?.balanced&&estimates.length)$('#method').textContent+=' 제안 · 과거 비교에서 '+coverage.groups+'개 축에 같은 비중을 둡니다. 두 축 미만은 보류합니다. 환율은 H.10만 사용하며 지표별 기준일은 11에서 확인할 수 있습니다.';
  if(coverage?.stability)$('#method').textContent+=' 제안 · 유사 구간 종료 연도를 하나씩 빼도 방향이 유지되는 비율만큼 추정 변동폭을 반영합니다. 10거래일째 '+format(100*coverage.stability.sessions.at(-1).factor)+'%입니다.';
  if(coverage?.agreement)$('#method').textContent+=' 제안 · 거래일별 상승·하락 사례의 가중 비중 차이만큼 중앙값 변동폭을 반영합니다. 마지막 날 방향 합의 반영 비율 '+format(100*coverage.agreement.at(-1))+'%는 적중 확률이 아닙니다.';
  if(coverage?.adjustment)$('#method').textContent+=' '+coverage.adjustment.reviewed+' 검토판 · 추가 '+coverage.adjustment.additional+'개는 현재 시장 여건으로만 사용합니다. 마지막 날 '+(coverage.rolling?'거리 가중 후':'v3')+' 변동폭의 '+format(100*coverage.adjustment.factors.at(-1))+'%를 유지합니다.';
  if(['sentimentPair','rolling','releaseDays','creditSample','rateEvents','memoryMix','breadthEvents','policyEvents','rollingBreadth','crossPath','releaseMix','jointStrength','sectorBreadth','flashSpot','weeklyClose','stockBreadth','releaseExcess','rollingRelease'].includes(family)&&coverage?.adjustment)$('#method').textContent+=' 제안 · CNN과 Alternative.me의 등락 방향을 한 묶음으로 반영합니다.';
  if(result.model==='scenario'&&coverage?.adjustment)$('#method').textContent+=' '+coverage.used.length+'개 중 4개는 일별 실측 대신 사용한 전망 시나리오입니다. 연말 수급 전망은 첫 거래일에만 반영합니다.';
  if(result.model==='earnings'&&coverage?.adjustment)$('#method').textContent+=' '+coverage.used.length+'개 중 5개는 전망 시나리오입니다. 연말 수급은 첫 거래일에만, S&P 500 연간 이익 전망은 두 지수의 공통 여건으로 반영합니다.';
  if(['spot','quarterly','sentimentPair','rolling','releaseDays','creditSample','rateEvents','memoryMix','breadthEvents','policyEvents','rollingBreadth','crossPath','releaseMix','jointStrength','sectorBreadth','flashSpot','weeklyClose','stockBreadth','releaseExcess','rollingRelease'].includes(family)&&coverage?.adjustment)$('#method').textContent+=' 제안 · DRAM 현물 호가 방향으로 계약가격 전망을 대체합니다. 개인 누적 순매수는 종료일 미확인 추정치이며 연말 수급은 첫 거래일에만 반영합니다.'+(['quarterly','sentimentPair','rolling','releaseDays','creditSample','rateEvents','memoryMix','breadthEvents','policyEvents','rollingBreadth','crossPath','releaseMix','jointStrength','sectorBreadth','flashSpot','weeklyClose','stockBreadth','releaseExcess','rollingRelease'].includes(family)?' 나스닥100은 분기 EPS 성장률만 부분 활용하며 순이익률은 미확인입니다.':'');
  if(['margin','spot','quarterly','sentimentPair','rolling','releaseDays','creditSample','rateEvents','memoryMix','breadthEvents','policyEvents','rollingBreadth','crossPath','releaseMix','jointStrength','sectorBreadth','flashSpot','weeklyClose','stockBreadth','releaseExcess','rollingRelease'].includes(family)&&coverage?.adjustment)$('#method').textContent+=' FINRA 월말 신용잔고의 전월 대비 방향을 개인 수급과 함께 반영합니다.';
  if(['retail','margin'].includes(result.model)&&coverage?.adjustment)$('#method').textContent+=' '+coverage.used.length+'개 중 전망 5개와 개인 누적 순매수 추정 1개를 사용했습니다. 누적 종료일은 미확인입니다. 연말 리밸런싱은 첫 거래일에만 반영합니다.';
  if(comparison.length){
    $('#method').textContent=comparison.map(f=>models[f.model]+' · '+basis[f.model]+' · '+(f.estimates.length?'중복 없는 사례 '+f.matches+'건':f.coverage?.hold??'자료 부족으로 보류')).join(' / ')+' · Yahoo Finance 보고 종가 기반 추정 · 검증 중';
  }
  renderLegend();
  chart.setAttribute('aria-label',ticker.selectedOptions[0].text+' 실제 흐름'+(estimates.length?'과 모델 전망(제안)':''));
  $('#panel').hidden = $('#method').closest('details').hidden = false;
  display();
  try {
    const now=new Date();
    const saves=expired?[]:recordBatch(ticker.value,rows,now,projections,inputIssues,items);
    if(saves.includes('beforeClose'))$('#method').textContent+=' 미국 장 마감 전 · 종가 확인까지 신규 발행 보류';
    if(saves.includes('expired'))$('#method').textContent+=' 다음 거래일 사전 발행 기한 경과 또는 달력 미확인 · 신규 발행 제외';
    if(saves.includes('recalculated')){
      $('#method').textContent+=' 같은 기준일의 최초 저장 전망과 재계산값이 다릅니다. 12 성과 검증에는 최초 저장 전망을 사용합니다.';
    }
  } catch { $("#status").textContent="이 기기에 전망을 보관하지 못했습니다."; $("#status").hidden=false; }
}

probe.oninput = () => points && inspect(probe.valueAsNumber,true);
function pick(event) {
  if(!points||!step||!marker)return;
  const index = Math.round((event.clientX-chart.getBoundingClientRect().left-left)/step);
  inspect(Math.max(0,Math.min(points.length-1,index)),true);
}
chartPointer(chart,pick);
chart.onpointerleave = event=>{
  if(event.pointerType==='mouse'&&points&&marker)inspect(probe.valueAsNumber);
};
probe.onblur=()=>{if(points&&marker)inspect(probe.valueAsNumber);};
new ResizeObserver(draw).observe(chart);

linkIndex(ticker);
const choice={};
selection(choice,$('#historyPeriod'),$('#algorithm'),false,true);
const explanation=document.createElement('details');
const heading=document.createElement('summary');
heading.textContent='검토 순위 상위 3개 · 데이터와 산출 방식';
explanation.append(heading);
for(const id of candidates){
 const line=document.createElement('p');
 const name=document.createElement('b');
 name.textContent=models[id];
 line.append(name,document.createElement('br'),basis[id]);explanation.append(line);
}
explanation.append('Yahoo Finance 보고 종가 · 목표 기간까지 관측된 사례만 기간별로 다시 선정합니다. 표시한 후보와 기간의 전망은 이 기기에 저장되며 전체 순위와 실제 성과는 12에서 확인합니다.');
$('#news').after(explanation);
const matrix=document.createElement('div');
matrix.className='candidate-grid';
$('#missing').after(matrix);
let cachedRows,projections;
function compare(rows,items){
 if(cachedRows!==rows){
  projections=candidates.flatMap(id=>horizons.map(days=>({...forecast(rows,id,items,false,days),days})));
  cachedRows=rows;
 }
 const base=rows.at(-1).close;
 matrix.replaceChildren();
 function cell(tag,text){
  const node=document.createElement(tag);node.textContent=text;matrix.append(node);return node;
 }
 cell('strong','후보 · 추정');
 periodHeaders(matrix);
 for(const f of projections){
  const n=f.days;
  if(n===horizons[0])cell('strong',priorityLabel(f.model));
  const end=f.estimates.at(-1);
  const b=cell('button',end?format(end.close):'보류');
  b.type='button';
  b.setAttribute('aria-pressed',String((choice.model==='all'||choice.model===f.model)&&choice.horizon===n));
  b.setAttribute('aria-label',models[f.model]+' '+periodLabel(n)+' '+b.textContent);
  if(end){
   const change=document.createElement('small');
   change.textContent=(end.close>=base?'+':'')+(100*(end.close/base-1)).toFixed(2)+'%';
   b.append(change);
  }
  b.onclick=()=>choice.choose(f.model,n);
 }
 const selected=projections.filter(f=>f.days===choice.horizon);
 comparison=choice.model==='all'?selected.map((f,i)=>({...f,...styles[i]})):[];
 // One available path provides the time axis only. No composite forecast is issued.
 return comparison.length?(selected.find(f=>f.estimates.length)||selected[0]):selected.find(f=>f.model===choice.model);
}
function marketAlerts(market,archive,settlements=[]){
 try{
  const conditions=JSON.parse(localStorage.getItem(alertKey)||'[]');
  if(!conditions.length)return;
  const news=conditions.some(c=>c.kind==='event')?briefingItems():[];
  const issues=archive??readStoredIssues(localStorage).records;
  let failed=false,delayed=false;
  const hits=conditions.filter(c=>{
   const result=decide(c,market,news,new Date(),issues,settlements,localStorage);
   if(result.reboundObservation||result.dipObservation)try{
    const first=(result.dipObservation?observeDip:observeRebound)(localStorage,result);
    if(first&&observationTiming(first.day,first.checked)==='지연 확인')delayed=true;
   }catch{failed=true;}
   if(result.observation)try{
    const first=observeFloor(localStorage,result);
    if(observationTiming(first.day,first.checked)==='지연 확인')delayed=true;
   }catch{failed=true;}
   return result.hit;
  });
  if(hits.length)$('#marketAlert').textContent='시장 알림 '+hits.length+'건 · '+[...new Set(hits.map(c=>({forecast:'사전 전망',pathFloor2:'세 모델 경로 하단 2거래일 연속 이탈',pathFloor:'세 모델 경로 하단 이탈',firstRankRecovery:'기간별 1위 하락 후 기준가 회복',firstRankDip:'기간별 1위 전망 중 기준가 하락',firstRankDue:'기간별 1위 다음 거래일 만기',firstRankDrop:'기간별 1위가 놓친 하락',fallReversal:'1위의 하락 시 모의 오차가 종가 유지보다 큼',behindBoth:'기간별 1위가 항상 상승 적중과 종가 유지 오차 모두 열세',jointShort:'v3 전체 지표군 동시 비교 건수 부족',partialCases:'v3 직접 입력 지표의 일부 사례 누락',weightRise:'v3 상승 전망 중 가중 후 하락 비중 증가',blockSplit:'기간별 1위가 최근 공통 표본 4위 이하',v3FallRisk:'v3 상승·보합 전망과 하락 오차 열세',outsidePool:'기간별 1위가 장기 모의 오차 4위 이하',missedAll:'1위 상승·보합 전망 중 모의 하락 적중 0건',windowSplit:'평가 구간별 상위 3위 차이',noFallCase:'1위 상승 전망에 하락 사례 없음',rankSplit:'기간별 1·2위 방향 엇갈림',pairLoss:'기간별 1·2위 모두 종가 유지보다 큰 오차',pairFall:'기간별 1·2위가 함께 놓친 하락',rankUpset:'동시 저장한 2위의 오차가 더 작음',windowLoss:'두 모의 구간 우세 후 실제 초과 오차',firstRankLoss:'전체 후보 중 기간별 1위의 초과 오차',leaderLoss:'세 후보 중 기간별 선두의 초과 오차',jointLoss:'세 모델 모두 종가 유지보다 큰 오차',jointRise:'세 모델 상승 예상 후 하락',rangeExit:'만기 전망 범위 이탈',spread:'세 모델 전망 차이',inputChange:'직접 입력 변경',groupLoss:'지표군 전체 제외',counterRise:'20거래일 하락 중 상승 전망',reboundDrop:'반등 전망 후 추가 하락',bullDrop:'상승 전망 후 하락',pathError:'만기 전 경로 이탈',issueBlock:'성과 대조 보류',revisionImpact:'만기 판정 변경',dueNext:'다음 거래일 만기',overshoot:'방향 적중 중 변동폭 과대 예측',excessError:'종가 유지 대비 초과 오차',maturity:'만기 오차',recovered:'상승 적중 전 중간 하락',holdLoss:'종가 유지보다 큰 오차 2건 연속',worstDrop:'누적 최대 하락 미포착',missedDrop:'예상 밖 하락',missedRise:'예상 밖 상승',regime:'국면 전환',event:'중요 이벤트',balanceRelease:'연준 H.4.1',release:'주요 발표',drop:'지수 하락',turn:'방향 전환'})[c.kind]??'신용'))].join(' · ')+' · 14 확인 →';
  if(delayed)$('#marketAlert').textContent+=' · 지연 확인 포함';
  if(failed)$('#marketAlert').textContent+=' · 경로 알림 기록 저장소 확인 필요';
 }catch{console.warn('시장 알림 조건 확인 불가');}
}
async function refresh(){
 $('#marketAlert').textContent='14 뉴스·기관 전망 →';
 $('#tradeAlert').hidden=true;
 $('#settlementAlert').hidden=true;
 $('#news').href='./news-briefing.html';
 $('#headline').textContent='뉴스 브리핑';
 $('#headline').removeAttribute('title');
 $('#news').removeAttribute('aria-label');
 try {
  const {indices,briefing,items,fx,inputIssues} = await readForecast({origin:location.href,context:true});
  if(briefing.current) $('#headline').textContent = briefing.current.slice(5)+' '+briefing.direction.replace('두 지수 방향·등락 혼재','두 지수 혼조')+' · 뉴스 브리핑';
  const story=publishedNews.find(r=>r.marketDay&&r.marketDay===briefing.current);
  if(story){
    $('#news').href=briefingLink(story.marketDay);
    $('#headline').textContent=story.title+' · '+story.source;
    $('#headline').title=story.date+' · '+story.title+' · '+story.source;
    $('#news').setAttribute('aria-label',story.title+' · 뉴스 브리핑으로 이동');
  }
  ticker.onchange = () => show(indices.get(ticker.value),items,inputIssues);
  choice.onSelection=()=>ticker.onchange();
  $('#status').hidden = true;
  ticker.onchange();
  let alertIssues,alertReceipts;
  const notice=$('#settlementAlert');
  try{
    const {records:issues,duplicates,rejected,conflicts,receiptError}=readStoredIssues(localStorage);
    if(receiptError)throw Error('만기 저장소 확인 필요');
    alertIssues=issues;
    const settled=settleIssues(localStorage,issues,indices);
    alertReceipts=settled;
    const revised=settled.filter(v=>v.status==='게시값 변경').length;
    const due=settled.filter(v=>v.status==='일치'&&v.date===indices.get(v.record.symbol)?.at(-1)?.date).length;
    const recorded=new Set(settled.map(v=>v.record));
    const next=pendingMaturities(issues.filter(r=>!recorded.has(r)),indices).filter(g=>g.remaining===1);
    const upcoming=next.reduce((n,g)=>n+g.models.size,0);
    const schedule=[...new Set(next.map(g=>g.symbol+' '+g.due))].join(' / ');
    const gaps=issues.filter(r=>!recorded.has(r)&&issueBlock(r,indices.get(r.symbol))).length;
    const held=settled.filter(v=>v.status==='재대조 보류').length;
    const changedPaths=settled.filter(v=>v.changedInterim).length;
    if(changedPaths||conflicts.length||due||revised||upcoming||gaps||held||duplicates||rejected){
      notice.textContent=[changedPaths&&'중간 경로 대조값 변경 '+changedPaths+'건',conflicts.length&&'발행값 불일치 보류 '+conflicts.length+'건',duplicates&&'중복·상충 발행 제외 '+duplicates+'건',rejected&&'발행 기록 확인 '+rejected+'건',upcoming&&'다음 거래일 만기 예정 '+upcoming+'건 · '+schedule,due&&'최근 거래일 만기 '+due+'건',revised&&'게시값 변경 '+revised+'건',gaps&&'연속 종가 확인 '+gaps+'건',held&&'만기 재대조 보류 '+held+'건','12 성과 확인 →'].filter(Boolean).join(' · ');
      notice.onclick=()=>{
        try{sessionStorage.setItem('phase25.maturityFocus',conflicts.length?'gap':changedPaths?'interim':duplicates||rejected?'issues':revised||held?'receipts':gaps?'gap':upcoming?'schedule':'receipts');}catch{}
      };
      notice.hidden=false;
    }
  }catch{
    notice.textContent='만기 기록 저장소 확인 필요 · 12 성과 확인 →';
    notice.hidden=false;
  }
  marketAlerts({indices},alertIssues,alertReceipts);
  try {
    const rules=JSON.parse(localStorage.getItem(ruleKey)||'[]');
    if(rules.length){
      const data=fx,last=indices.get('NDX').at(-1);
      const reached=rules.filter(rule=>checkTrade(rule,data,last));
      if(reached.length){
        $('#tradeAlert').hidden=false;
        const hit=reached.find(r=>r.model===focusModel)??reached[0];
        $('#tradeAlert').href='./phase25.html?'+new URLSearchParams({model:hit.model,symbol:hit.symbol})+'#10';
        $('#tradeAlert').textContent='행동 요청 · '+[...new Set(reached.map(r=>r.symbol))].join(' · ')+' 조건 도달 '+reached.length+'건 · 10 전략 확인 →';
      }
    }
  } catch { console.warn("알림 조건 확인 불가"); }
} catch(error) {
  stopWindow?.();
  ticker.onchange=null;
  marketAlerts(null);
  points=null;
  for(const button of buttons)button.onclick=null;
  $('#panel').hidden=$('details').hidden=true;
  $('#status').hidden=false;
  $('#status').textContent = '1.5 지수 자료를 확인할 수 없어 실제값과 전망을 표시하지 않습니다.';
  console.warn(error);
}

}
const watcher=monitor(refresh,()=>{
 try{return [ruleKey,alertKey].some(key=>JSON.parse(localStorage.getItem(key)||'[]').length);}
 catch{return false;}
});
await refresh();
watcher.started();
let stop=watcher.mount();
window.addEventListener('pagehide',()=>stop());
window.addEventListener('pageshow',event=>{if(event.persisted){stop=watcher.mount();void watcher.check();}});

import {moneySpec,moneyNumber,moneyLabel,moneyChangeLabel} from './phase15-scalar-chart.mjs';
import {contractsWithPublic,MICRON_INVENTORY,SUPPLIER_INVENTORY,PUBLIC_GAP_REFS,CFM_SERVER_CONTRACT_FORECAST,TF_SERVER_CONTRACT_SECONDARY,TF_SERVER_DEC31,serverContractDisplayRows,SAMSUNG_DS_INVENTORY} from '../market/phase15-public-gap-followup.mjs';
import {mountTrackerLayout,trackerJump} from './phase15-tracker-layout.mjs';
import {evidenceLines} from '../market/phase15-public-evidence.mjs';
import {MUSE_HANDOFF,inventoryReferences,pcCorroboration,inventoryOpen,leadTimeSource} from '../market/phase15-muse-b224-evidence.mjs';
import {H41_BASIS_REFERENCE as H41} from '../market/phase15-h41-basis-reference.mjs';
import {supplierReports,closeStory} from '../market/phase15-source-brief.mjs';
import {quantitySeries,quantityReport} from '../market/phase15-inventory-quantity.mjs';
import {topics,compareIndices,contractCharts,inventoryReports,pcRelease} from '../market/phase15-mobile.mjs';
import {DDR5_SOURCE} from '../market/phase15-server-ddr5-contract-local-report.mjs';
import {SEP_REUSE} from '../market/phase15-sep-reuse.mjs';
import {bars,contractQuarterBars,inventoryAmountBars,trajectory,sign,fmt,date,safe} from './phase15-mobile-charts.mjs';

const controls=[['home','브리핑','M3 4h18v16H3z M7 8h10M7 12h10M7 16h5'],
 ['market','시장 흐름','M2 20h20M3 16l6-7 4 3 8-9m-6 0h6v6'],
 ['chips','반도체','M5 5h14v14H5z M9 9h6v6H9z M8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3m14-8h3m-3 4h3m-3 4h3'],
 ['all','전체 지표','M4 4h5v5H4zM15 4h5v5h-5zM4 15h5v5H4zM15 15h5v5h-5z']];
const chipTabs=[['chips','계약가격'],['inventory','재고 현황'],['basis','출처와 기준']];
const btn=(key,label,cl='mb-link')=>'<button type="button" class="'+cl+'" data-page="'+key+'">'+label+'</button>';
const box=html=>'<div class="mb-box">'+html+'</div>';
const heading=(t,h='')=>'<div class="mb-line"><h2>'+t+'</h2><small>'+h+'</small></div>';
const link=(url,label)=>/^https:\/\//.test(url)?'<a target="_blank" rel="noopener noreferrer" href="'+safe(url)+'">'+safe(label)+' ↗</a>':'';
const list=entries=>box(entries.map(([to,title,desc,stamp])=>btn(to,(stamp?'<b>'+stamp+'</b>':'')+'<span>'+title+(desc?'<small>'+desc+'</small>':'')+'</span>','mb-entry')).join(''));
const names=['나스닥100','S&P 500'];
const comparisonColors=['#58e4c0','#87aeff'];
const comparisonLegend=()=>'<div class="summary-chart-legend" aria-label="비교 그래프 범례">'+names.map((name,i)=>'<span><i aria-hidden="true" style="background:'+comparisonColors[i]+'"></i>'+safe(name)+'</span>').join('')+'</div>';
const long=d=>Number(d.slice(5,7))+'월 '+Number(d.slice(8))+'일';
const change=(a,b)=>a>0&&b>0?'두 지수 동반 상승':a<0&&b<0?'두 지수 동반 하락':a===b?'두 지수 보합':'두 지수의 흐름이 엇갈렸습니다';
const PERIOD_NAMES={'1d':'1일','1w':'1주','1m':'1개월','6m':'6개월','1y':'1년','3y':'3년'};
const changeColor=v=>v>0?'summary-up':v<0?'summary-down':'summary-flat';
const periodPct=v=>Number.isFinite(v)?sign(v)+'%':'—';
const closeText=v=>Number.isFinite(v)?fmt(v):'—';
const summaryEvents=(news,start,end)=>start&&end?news.filter(r=>r.date>start&&r.date<=end).sort((a,b)=>b.date.localeCompare(a.date)):[];
const marketMove=(a,b)=>a>0&&b>0?'두 지수 동반 상승':a<0&&b<0?'두 지수 동반 하락':a===0&&b===0?'두 지수 보합':a*b<0?'두 지수 혼조':'두 지수 등락 차이';
function marketFacts(pair,rate){
 const [a]=pair.lines,spread=pair.spread;
 const rateAligned=rate?.view.latest?.date===pair.end&&rate?.view.baseline===pair.start&&Number.isFinite(rate.view.change?.value);
 return '<p>'+safe(Math.abs(spread)<.005?'기간 등락률 차이 0.01%p 미만':(spread>0?'나스닥100':'S&P 500')+' 상대 우위 '+fmt(Math.abs(spread))+'%p')+'</p>'+
  (rateAligned?'<p>동일 비교일 미 국채 10년물 금리 '+safe(sign(rate.view.change.value,1)+' '+rate.view.change.unit)+'</p>':'')+
  '<p>공통 종가 '+a.points.length+'개 · '+safe(pair.start)+' ~ '+safe(pair.end)+' · 시작일 대비 변화율. 저점 이후 반등률은 기간 변화율과 별도.</p>'+
  '<p>'+names.map((n,i)=>safe(n+' 저점 '+pair.lines[i].low+' 이후 '+periodPct(pair.lines[i].rebound))).join(' · ')+'</p>'+
  '<p>출처: Yahoo Finance (^NDX / ^GSPC) · 1단계 기존 종가 · 보고/관측</p>';
}
export function marketBrief(pair,rate,period,news=[],models=new Map()){
 const label=PERIOD_NAMES[period]||period;
 const metric=(name,value,delta,date,color)=>'<div class="summary-metric"><span class="summary-key"><i style="background:'+color+'"></i>'+name+'</span><strong class="'+changeColor(delta)+'">'+periodPct(delta)+'</strong><div class="summary-close">'+closeText(value)+' <small>pt</small></div><small>'+safe(date||'기준일 미확인')+'</small></div>';
 const ticks=[];
 if(pair){
  const [a,b]=pair.lines;
  const top='<div class="summary-topline"><h3>'+safe(marketMove(a.change,b.change))+'</h3><span>'+safe(label+' · '+pair.start+' ~ '+pair.end)+'</span></div>';
  const cards='<div class="summary-metrics">'+pair.lines.map((r,i)=>metric(names[i],r.last,r.change,pair.end,comparisonColors[i])).join('')+'</div>';
  const extrema='<div class="summary-extrema"><h3>기간 최고·최저 종가</h3>'+pair.lines.map((r,i)=>'<div class="summary-extreme"><strong>'+names[i]+'</strong><div><span>최고 <b>'+closeText(r.max)+'</b><small>'+safe(r.high)+'</small></span><span>최저 <b>'+closeText(r.min)+'</b><small>'+safe(r.low)+'</small></span></div></div>').join('')+'</div>';
  ticks.push(top+'<div class="summary-primary"><div class="summary-chart-card">'+cards+'<div class="summary-graph-title">시작일 종가 대비 변화율 <span>%</span></div>'+comparisonLegend()+trajectory(pair.lines,{tall:true})+'</div>'+extrema+'</div>');
 }else{
  // Never invent a cross-index return when common dates fail. Each valid
  // existing series keeps its own endpoint and comparison basis.
  const entries=['nasdaq100','sp500'].map((id,i)=>{
   const m=models.get(id),v=m?.view,pts=m?.points||[],last=v?.latest;
   const delta=v?.change?.unit==='%'?v.change.value:null;
   const continuous=pts.length>=2&&pts.every((p,j)=>Number.isFinite(p.value)&&p.value>0&&(!j||!p.breakBefore&&p.date>pts[j-1].date))&&v.baseline===pts[0].date&&last?.date===pts.at(-1).date;
   return '<div class="summary-chart-card">'+metric(names[i],last?.value,delta,last?.date,comparisonColors[i])+
    (continuous?trajectory([{points:pts.map(p=>({date:p.date,value:100*(p.value/pts[0].value-1)}))}],{tall:true,label:names[i]+' 기간 변화율',color:comparisonColors[i]}):'<p>연속 비교 자료 미확인</p>')+'</div>';
  });
  ticks.push('<div class="summary-topline"><h3>'+safe(label)+' 시장 흐름</h3><span>지수별 관측일 기준</span></div><div class="summary-primary summary-separate">'+entries.join('')+'</div>');
 }
 const events=summaryEvents(news,pair?.start,pair?.end);
 const unique=events.filter((r,i)=>i===events.findIndex(v=>v.to===r.to));
 // Preserve the established market/policy emphasis before filling the
 // remaining preview from the newest other topic. All events remain in details.
 const priority=['close','fed'].map(k=>unique.find(r=>r.to===k)).filter(Boolean);
 const visible=[...priority,...unique.filter(r=>!priority.includes(r))].slice(0,3);
 const eventHtml=visible.length?'<div class="summary-events"><h3>기간 주요 소식</h3><div class="summary-event-list">'+visible.map(r=>btn(r.to,'<time>'+safe(r.date.slice(5))+'</time><span>'+safe(r.title)+'</span>','summary-event')).join('')+'</div></div>':'';
 const detailed=events.length?'<h4>기간 주요 발표·보도</h4>'+events.map(r=>'<p>'+safe(r.date+' · '+r.title+' · '+(r.desc||''))+(r.url?' '+link(r.url,'원문'):'')+(r.text?'<small>'+safe(r.text)+'</small>':'')+'</p>').join(''):'<p>선택 기간에 연결된 별도 발표·보도 없음</p>';
 const note='<details class="tracker-details summary-evidence"><summary>기간 해석 · 주요 소식 출처 및 관측 기준</summary>'+(pair?marketFacts(pair,rate):'<p>공통 시작·종료일과 연속 이력이 일치할 때만 두 지수를 직접 비교합니다.</p>')+detailed+'</details>';
 return '<div class="summary-brief">'+ticks.join('')+eventHtml+note+'</div>';
}
export function brief(pair,rate,period,view,news){
 if(view==='home')return marketBrief(pair,rate,period,news);
 if(!pair)return heading('핵심 브리핑')+box('같은 구간의 두 지수 종가를 확인하고 있습니다.')+btn('il-brief','시장·연준 브리핑')+btn('all','전체 지표 보기');
 const {lines,start,end,spread}=pair,[a,b]=lines,home=view==='home',low=view==='low';
 const stamp=d=>start.slice(0,4)===end.slice(0,4)?long(d):date(d,true);
 const when=date(start,true)+' – '+date(end,true);
 const rally=a.low===b.low&&a.low>start&&a.low<end&&a.rebound>0&&b.rebound>0;
 const diff=Math.abs(spread)<.005?'두 지수의 등락률 차이는 0.01%p 미만입니다.':
  (spread>0?'나스닥100이 S&P 500을':'S&P 500이 나스닥100을')+' '+fmt(Math.abs(spread))+'%p 웃돌았습니다.';
 const pullback=a.high<end&&b.high<end&&a.change>0&&b.change>0;
 const tech=news.some(r=>r.date>start&&r.date<=end&&r.to==='close');
 const rising=rate?.view.change?.value>0;
 const headline=pullback?'기간 상승 유지, 후반 상승폭 반납'+(tech?' · 기술주 약세'+(rising?'·국채금리 상승':''):rising?' · 국채금리 상승 동반':''):rally?stamp(a.low)+' 저점에서 반등':change(a.change,b.change)+(tech?' · 기술주 약세 보도':'');
 const why=tech?'기술주 약세가 보도됐으며'+(rising?' 같은 기간 10년물 금리도 상승했습니다.':' 금리 방향은 주요 지수에서 확인하세요.'):'';
 let out=home?'<div class="mb-lead"><div class="mb-line"><em>핵심 브리핑</em><small>'+when+'</small></div><strong>'+headline+'</strong><p>'+diff+' '+why+'</p></div>':
  heading(low?'저점 이후 흐름':'두 지수 비교',when);
 const comparison='<div class="mb-pair">'+lines.map((r,i)=>'<span><small>'+names[i]+'</small>'+
  (home?'':'<strong>'+fmt(r.last)+'</strong>')+'<b>'+sign(r.change)+'%</b></span>').join('')+'</div>'+
  trajectory(lines,{tall:!home,low})+'<div class="mb-line"><small>시작일 종가 대비 등락률</small><em>'+(home?'상세 비교':low?'전체 구간':'저점 보기')+'  ›</em></div>';
 out+=btn(home?'market':low?'market':'low',comparison,'mb-box mb-comparison');
 if(!home){
  out+=heading('기간 해석')+lines.map((r,i)=>'<p>'+names[i]+' · '+stamp(r.low)+' 저점 이후 '+sign(r.rebound)+'%</p>').join('')+
   '<small>공통 관측일 기준 · 저점부터 종료일까지의 등락률입니다.</small>'+
   box('기준일과 출처<p>Yahoo Finance · ^NDX / ^GSPC · 1단계 자료</p><small>'+date(end,true)+' 종가 · 공통 '+a.points.length+'일</small>')+
   btn('home','기간 브리핑으로 돌아가기')+btn('id:us10y','미 국채 10년물 보기')+btn('id:sox','필라델피아 반도체 보기');
  return out;
 }
 const events=news.filter(r=>r.date>start&&r.date<=end).sort((x,y)=>y.date.localeCompare(x.date))
  .filter((r,i,all)=>i===all.findIndex(v=>v.to===r.to));
 const policy=events.find(r=>r.to==='fed');
 if(policy&&events.indexOf(policy)>1)events.splice(1,0,...events.splice(events.indexOf(policy),1));
 const highLow=[['market',(a.high===b.high?'두 지수 모두':'나스닥100')+' 기간 최고 종가',a.high.slice(0,4)+'년 · 나스닥100 '+fmt(a.max),date(a.high)],
  ['low',(a.low===b.low?'두 지수 모두':'나스닥100')+' 기간 최저 종가',a.low.slice(0,4)+'년 · 나스닥100 '+fmt(a.min),date(a.low)]];
 const close=events.find(r=>r.to==='close');
 if(close)out+='<details class="tracker-details"><summary>시장 변동 배경 및 보도 근거</summary><p>'+safe(close.text||closeStory.text)+'</p>'+link(close.url||closeStory.url,close.desc+' · '+close.date)+'</details>';
 const rows=events.map(e=>[e.to,safe(e.title),safe(e.desc),date(e.date,start.slice(0,4)!==end.slice(0,4))]);
 if(period==='1d')rows.push(['market',change(a.change,b.change),'Yahoo Finance · 직전 종가 비교',date(end)]);
 const longTerm=['6m','1y','3y'].includes(period);
 if(!longTerm||rows.length)out+=heading(rows.length?'기간 주요 소식':'기간 최고점과 저점',events.length?'발표·보도일 기준':'관측일 기준')+list(rows.length?rows.slice(0,2):highLow);
 if(longTerm)out+=heading('기간 최고점과 저점','관측일 기준')+list(highLow);
 return out+'<small class="mb-foot">종가 기준  ·  Yahoo Finance  /  InvestLab</small>';
}
function newEditions(updates){
  if(!updates.length)return '';
  return heading('추가 발표','TrendForce · 전분기 대비')+
   updates.map(r=>box((r.product==='SSD'?'기업용 SSD':'서버 DRAM')+' · '+r.quarter+
    '<p>'+r.lo+'~'+r.hi+'% · '+r.kind+'</p>'+link(r.url,'발표 '+r.published))).join('');
}
function chips(view,data,inventory,updates,series){
 const {server,enterprise,dram,nand}=data;
 if(view==='inventory'){
  return heading('재고는 어떻게 달라졌나')+box(heading('PC 제조사 DRAM 재고','2026년 · 보고')+
   '<p>분기 말과 다음 분기 초의 재고 주수</p>'+bars(pcRelease.rows,'주')+link(pcRelease.url,pcRelease.source+' · '+pcRelease.published)+'<p>'+link(pcCorroboration.url,pcCorroboration.source+' · '+pcCorroboration.publication)+' · '+safe(pcCorroboration.note)+'</p>')+
   '<p>밝은 구간은 보도된 범위입니다. 4분기 초 자료는 분기말 확정치가 아닙니다.</p>'+
   inventory.map(r=>box(safe(r.title)+'<p>'+safe(r.text)+'</p>'+link(r.url,r.source+' · '+r.date))).join('')+
   heading('추가 재고 참고','모집단별 별도 보고')+'<p>'+safe(MUSE_HANDOFF)+'</p>'+
   inventoryReferences.map(r=>box(safe(r.population)+'<p>'+safe(r.metric+' · '+r.value+' · '+r.kind)+'</p><small>'+safe(r.basis+' · '+r.publication+' · '+r.note)+'</small><p>'+link(r.url,r.source)+'</p>')).join('')+
   box('미확인 항목'+inventoryOpen.map(x=>'<p>'+safe(x)+'</p>').join('')+link(leadTimeSource,'리드타임 자료 (재고 아님)'))+
   heading('산업 재고 수량','원표 확인 중')+series.map(s=>box(heading('재고 수량 · '+s.name,s.kind+' · '+s.unit)+bars(s.rows,s.unit))).join('')+
   '<p>트래커와 동일한 분기별 재고량은 미확인입니다. 재고 주수와 제품 수량은 따로 봅니다.</p>'+btn('basis','출처와 기준');
 }
 if(view==='bands')return heading('분기별 발표 범위','전분기 대비 · %')+
  [dram,nand].map((a,i)=>box((i?'기업용 SSD → NAND 전체':'서버 DRAM → 일반 DRAM')+
   '<small>'+(i?'26.2Q부터 NAND 전체':'26.4Q부터 일반 DRAM')+'</small>'+bars(a))).join('')+
   '<p>품목이 바뀌는 지점 전후는 직접 비교하지 않습니다.</p>'+btn('il-chips','판본별 원자료와 용어 보기')+btn('chips','계약가격 그래프 보기');
 if(view==='basis')return heading('가격과 재고를 읽는 법')+box('서버 DRAM / DDR5<p>한 표의 보고·추정·전망을 구분합니다. 일반 DRAM과 합치지 않습니다.</p>'+
  link(DDR5_SOURCE.articleUrl,'TrendForce · '+DDR5_SOURCE.articlePublishedOn)+' '+link(DDR5_SOURCE.tableUrl,'공개표'))+
  box('기업용 SSD<p>전분기 대비 범위, 방향, 근삿값을 구분합니다.</p>'+enterprise.map(r=>r.source?'<p>'+link(r.source.url,r.quarter+' · TrendForce · '+(r.source.sourceDate||r.source.publishedOn))+'</p>':'').join(''))+
  box('기업용 SSD · 2026년 4분기<p>상승세가 빨라질 것이라는 전망입니다. 전분기 대비 구체적인 비율은 확인되지 않았습니다.</p>'+
   link('https://www.trendforce.com/presscenter/news/20260930-13258.html','TrendForce · 2026-09-30'))+
  box('산업 재고<p>공급사와 구매사, 재고로 수요를 감당할 수 있는 기간(주·일)과 제품 수량을 구분합니다.</p>'+link(pcRelease.url,pcRelease.source+' · '+pcRelease.published))+
  btn('il-chips','원자료와 반도체 용어')+btn('chips','계약가격 그래프 보기');
 const count=dram.concat(nand).filter(r=>Number.isFinite(r.lo)).length;
 const range=r=>r.lo+'~'+r.hi+'%';
 return newEditions(updates)+heading('2027년 1분기 계약가격 전망','공개 참고 · 기존 관측 별도')+
  evidenceLines('contracts_table').map(r=>box(safe(r.title)+'<p>'+safe(r.detail)+'</p>'+link(r.url,r.source))).join('')+
  heading('분기별 계약가격 변화','2026년 · 전분기 대비')+
  box(heading('서버 DRAM','DDR5 기준')+(server.length===4&&Number.isFinite(server[0].lo)&&Number.isFinite(server[3].lo)?'<p>1분기 '+range(server[0])+' 보고 → 4분기 '+range(server[3])+' 전망</p>':'')+bars(server))+
  box(heading('기업용 SSD','TrendForce')+(enterprise[2].near?'<p>3분기 계약가격은 전분기보다 '+enterprise[2].near+'% 가까이 상승</p>':'')+bars(enterprise))+
  '<small>밝은 띠는 발표 범위, 점선은 근사치, 화살표는 방향입니다.</small>'+btn('bands','품목별 계약가격 '+count+'개 범위 더 보기')+btn('inventory','재고 현황 보기');
}

// A display-only six-quarter projection. Restored product-specific observations
// always win; where absent, use the already-recorded product-specific forecast.
// NAND-wide numbers remain in the reference table, never on an enterprise SSD bar.
export const CONTRACT_QUARTERS=['2026-Q1','2026-Q2','2026-Q3','2026-Q4','2027-Q1','2027-Q2'];
const availableContract=r=>r&&(Number.isFinite(r.lo)||Number.isFinite(r.near)||r.direction);
export function contractPresentationRows(contracts){
 const serverRows=serverContractDisplayRows(contracts.server);
 const server=CONTRACT_QUARTERS.map(q=>serverRows.find(r=>r.quarter===q)||{quarter:q});
 const enterprise=CONTRACT_QUARTERS.map(q=>{
  const record=contracts.enterprise.find(r=>r.quarter===q);
  if(availableContract(record))return record;
  const forecast=CFM_SERVER_CONTRACT_FORECAST.enterprise.find(r=>r.quarter===q);
  return forecast?{...forecast,kind:'전망',label:'서버 eSSD',cfm:true,source:{sourceDate:CFM_SERVER_CONTRACT_FORECAST.published,url:CFM_SERVER_CONTRACT_FORECAST.url}}:record||{quarter:q};
 });
 return {server,enterprise};
}

export const mobileJump=trackerJump;
export function mountMobile(root,chartRows,period,releases,context,reset){
 const $=id=>document.getElementById(id),screen=$('mb-screen'),nav=$('mb-nav');
 if(!screen)return;
 nav.hidden=false;
 const models=new Map(chartRows.map(c=>[c.model.item.id,c.model]));
 const pair=compareIndices(models.get('nasdaq100'),models.get('sp500'));
 const qty=releases.filter(r=>r.format==='P15_INVENTORY_QUANTITY_1');
 const inventories=[...inventoryReports(releases),...supplierReports,...qty.map(quantityReport)].sort((a,b)=>b.date.localeCompare(a.date)),contracts=contractsWithPublic(contractCharts(context));
 const updates=releases.filter(r=>r.format==='P15_CONTRACT_RANGE_1');
 const news=inventories.map(r=>({...r,to:'inventory',desc:r.source+' · '+r.text.split(' · ')[0]}));
 for(const r of updates)news.push({date:r.published,to:'chips',title:(r.product==='SSD'?'기업용 SSD':'서버 DRAM')+' 가격 '+r.kind,desc:r.quarter+' · TrendForce · 전분기 대비 '+r.lo+'~'+r.hi+'%'});
 news.push({date:closeStory.marketDay,to:'close',title:closeStory.title,desc:'연합뉴스 · 미국장 마감 보도',url:closeStory.url,text:closeStory.text});
 news.push({date:'2026-12-29',to:'close',title:'미 국채금리 상승과 대형 기술주 약세',desc:'Associated Press · 미국장 마감 보도',url:'https://apnews.com/article/8073a570b4d5bb0bf674b10c9cfafad6',text:'미국 주식시장의 기술주 약세와 국채금리 상승이 동반됐습니다. 기간 수익률과 별개로 종료일의 변동 배경을 설명하는 보도입니다.'});
 news.push({date:pcRelease.published,to:'inventory',title:'PC 제조사 DRAM 재고 증가',desc:pcRelease.source});
 news.push({date:'2026-12-24',to:'hbm',title:'HBM 3사, 생산능력 확대',desc:'TrendForce · 2027년 시장 전망'});
 for(const r of releases.filter(r=>r.id==='hbm_price'&&r.kind==='보고'&&r.published)){
  news.push({date:r.published,to:'id:hbm_price',title:'HBM 가격 보도',desc:r.series});
 }
 const policy=models.get('fed_target_range')?.item.rows||[];
 const policyIndex=policy.findIndex(r=>r.effectiveDate==='2026-12-10');
 const current=policy[policyIndex],previous=policy[policyIndex-1];
 const decision=current?.effectiveDate==='2026-12-10'&&Number.isFinite(current.changeBp);
 const range=v=>fmt(v.lower)+'~'+fmt(v.upper)+'%';
 const fedTitle=decision?'연준, 기준금리 '+(current.changeBp?fmt(Math.abs(current.changeBp)/100)+'%p '+(current.changeBp>0?'인상':'인하'):'동결'):'연준, 경제전망 발표';
 news.push({date:SEP_REUSE.releaseDate,to:'fed',title:fedTitle,desc:decision?'FOMC · 목표범위 '+range(current.value):'FOMC · 경제전망 요약(SEP)'});
 const last=contracts.enterprise[2];
 if(last.near)news.push({date:last.source.publishedOn||last.source.sourceDate,title:'기업용 SSD 계약가격 상승',desc:'TrendForce · 3분기 약 '+last.near+'% 보고',to:'chips'});
 const start=pair?.start,end=pair?.end;
 const events=news.filter(r=>r.to==='fed'&&start&&end&&r.date>start&&r.date<=end);
 const policyRows=models.get('fed_target_range')?.view.points||[];
 const policyLatest=models.get('fed_target_range')?.view.latest;
 const read=(id)=>models.get(id),metric=(id)=>{const m=read(id),v=m?.view.latest?.value,d=m?.view.change?.value;return {v,d,date:m?.view.latest?.date};};
 const assets=metric('fed_assets'),reserves=metric('bank_reserves'),tga=metric('tga'),rrp=metric('on_rrp'),sofr=metric('sofr');
 const headline=Number.isFinite(assets.d)?'연준 총자산 '+(assets.d>0?'확대':assets.d<0?'축소':'보합')+(Number.isFinite(reserves.d)?' · 은행 지급준비금 '+(reserves.d>0?'증가':reserves.d<0?'감소':'보합'):''):'연준 총자산 확대 · 수요일 지급준비금 증가, 주간 평균 감소';
 const stockMoney=moneySpec('USD 백만'),rrpMoney=moneySpec('USD 백만',false,{id:'on_rrp'}),micronMoney=moneySpec('USD 백만',false,{id:'micron_inventory'});
 const rrpNote=(Number.isFinite(rrp.v)?rrp.v:PUBLIC_GAP_REFS.on_rrp.value)<1000?' · ON RRP 10억 달러 미만':'';
 const fallback=(id,m)=>Number.isFinite(m.v)?m:{v:PUBLIC_GAP_REFS[id].value,date:PUBLIC_GAP_REFS[id].asOf};
 const parts=[['총자산',fallback('fed_assets',assets)],['지급준비금(수요일)',fallback('bank_reserves',reserves)],['TGA(수요일)',fallback('tga',tga)],['ON RRP',fallback('on_rrp',rrp)],['SOFR',fallback('sofr',sofr)]].filter(([,m])=>Number.isFinite(m.v)).map(([name,m])=>name+' '+(name==='SOFR'?fmt(m.v,3)+'%':moneyLabel(m.v,name==='ON RRP'?rrpMoney:moneySpec('USD 백만',false,{value:m.v})))+' ('+m.date+')');
 const fedHtml='<div class="mb-lead"><strong>'+safe(headline+rrpNote)+'</strong><p>수요일 잔액과 주간 평균의 방향이 다를 수 있음 · 실제 관측 기준</p></div><details class="tracker-details"><summary>연준 발표·주간 평균 및 정책 근거</summary><p>'+safe(parts.join(' · '))+'</p>'+
  ('<p>H.4.1 주간 평균(12/23 종료) · 지급준비금 '+moneyLabel(H41.rows.bank_reserves.average,stockMoney)+' (전주 '+moneyChangeLabel(H41.rows.bank_reserves.averageWeeklyChange,stockMoney)+') · TGA '+moneyLabel(H41.rows.tga.average,stockMoney)+' (전주 '+moneyChangeLabel(H41.rows.tga.averageWeeklyChange,stockMoney)+') · 수요일 잔액과 별도 · '+link(H41.sourceUrl,'연준 12/28 발표 · 보고')+'</p>')+
  (policyLatest?.value&&Number.isFinite(policyLatest.value.lower)?'<p>기준금리 '+range(policyLatest.value)+' · '+safe(policyLatest.date)+'</p>':'')+
  (events.length?events.map(r=>'<p>'+safe(r.title)+' · '+safe(r.desc)+' · '+safe(r.date)+' '+link(SEP_REUSE.releaseUrl,'연준 발표')+'</p>').join(''):'<p>선택 기간 신규 정책 발표 요약 없음</p>')+'</details>';
 const qs=CONTRACT_QUARTERS;
 const actual=(arr,q)=>arr.find(r=>r.quarter===q);
 const srcNote=(r)=>r?.source?.url?' '+link(r.source.url,(r.source.sourceDate||r.source.publishedOn||'공개 발표')+' · 출처'):'';
 const formatQuarter=q=>q.slice(2,4)+'.'+q.at(-1)+'Q';
 const rows=contractPresentationRows(contracts);
 const contractValue=x=>Number.isFinite(x.lo)?(x.lo===x.hi?x.lo+'%':x.lo+'~'+x.hi+'%'):Number.isFinite(x.near)?'약 '+x.near+'%':x.direction;
 const compactCell=(r,broader,q)=>{
  const proxy=availableContract(broader)&&!availableContract(r);
  const x=availableContract(r)?r:proxy?broader:null;
  if(!x)return '<span class="tracker-q-missing">미확인</span>';
  const value=contractValue(x);
  const basis=x.secondary?'11/30 · TrendForce 인용 전망':x.cfm?'12/16 · CFM 서버 eSSD 전망':(proxy?x.label+' · 참고 · ':'')+(x.kind||'보고');
  const note=x.secondary?' '+link(TF_SERVER_CONTRACT_SECONDARY.url,'출처'):srcNote(x);
  // A broader-product reference is useful context, but not the product's price.
  const other=availableContract(broader)&&!proxy&&q.startsWith('2027')?'<small>'+safe(broader.label+' (별도 참고) · '+contractValue(broader)+' · '+(broader.kind||'보고'))+srcNote(broader)+'</small>':'';
  return '<strong class="'+(x.kind==='전망'?'tracker-forecast':x.kind==='추정'?'tracker-estimate':'')+'">'+safe(value)+'</strong><small>'+safe(basis)+note+'</small>'+other;
 };
 const contractTable='<div class="tracker-contract-table"><table><thead><tr><th>분기</th><th>서버 DRAM</th><th>기업용 SSD</th></tr></thead><tbody>'+qs.map((q,i)=>'<tr><th>'+formatQuarter(q)+(q.startsWith('2027')?' 전망':'')+'</th><td>'+compactCell(rows.server[i],actual(contracts.dram,q),q)+'</td><td>'+compactCell(rows.enterprise[i],actual(contracts.nand,q),q)+'</td></tr>').join('')+'</tbody></table></div>';
 const contractMain='<div class="mb-lead"><strong>계약가 상승폭 둔화 · 공급사 재고 낮은 수준(보도)</strong><p>최근 4분기 및 향후 2분기 · 전분기 대비 · 서버 DRAM 2027 수치: 11/30 인용 전망 (12/31 하향 발표, 새 수치 미공개)</p></div><div class="tracker-contract-graphs">'+box(heading('서버 DRAM','계약가격 변화율(전분기 대비)')+contractQuarterBars(rows.server))+box(heading('기업용 SSD','계약가격 변화율(전분기 대비)')+contractQuarterBars(rows.enterprise))+'</div><details class="tracker-details tracker-contract-evidence"><summary>분기별 가격 표 · 전망 근거 및 출처</summary>'+contractTable+'<p>'+link(TF_SERVER_CONTRACT_SECONDARY.primaryUrl,'TrendForce 11/30 서버 DIMM 전망')+' · 정성 공개 소개, 상세 수치 원표 미대조</p><p>'+link(TF_SERVER_DEC31.url,'TrendForce 12/31 최신 서버 DIMM 전망')+' · '+safe(TF_SERVER_DEC31.note)+'</p><p>'+link(TF_SERVER_CONTRACT_SECONDARY.url,'메리츠증권 11/30 DRAMeXchange 인용')+' · '+link(TF_SERVER_CONTRACT_SECONDARY.corroboration.url,'InnovestX 12/1 교차 확인')+' · 서버 DRAM 1Q +3~8%, 2Q 0~+5%(종전 +3~8%), 3Q·4Q 보합 전망. 같은 전망판의 두 인용이며 실제 체결가 아님. 2026 Q4 +10~15%는 11/30 별도 전망판으로 기존 관측과 혼합하지 않음.</p><p>'+link(CFM_SERVER_CONTRACT_FORECAST.url,'CFM 12/16 별도 전망')+' · 서버 DDR5: 1Q 0%, 2Q 0% · 서버 eSSD: 1Q 0%, 2Q -5~0% · '+link(CFM_SERVER_CONTRACT_FORECAST.tableUrl,'공개 전망 원표')+' · TrendForce 인용 전망과 별도, 실측 아님</p></details>';
 const mu=MICRON_INVENTORY,muLast=mu.rows.at(-1),muPrior=mu.rows.at(-2);
 const micronDetails='<details class="tracker-details"><summary>Micron 재고 구성·DIO 및 출처 (보고)</summary><div class="tracker-contract-table"><table><thead><tr><th>기말</th><th>총액</th><th>완제품</th><th>재공품</th><th>DIO(일)</th></tr></thead><tbody>'+mu.rows.map(r=>'<tr><th>'+link(r.url,r.date.slice(5))+'</th><td>'+moneyNumber(r.total,micronMoney,{digits:2})+'</td><td>'+moneyNumber(r.finished,micronMoney,{digits:2})+'</td><td>'+moneyNumber(r.wip,micronMoney,{digits:2})+'</td><td>'+link(r.dioUrl,String(r.dio))+'</td></tr>').join('')+'</tbody></table></div><small>재고금액 억 달러 · 날짜별 재고 공시 및 DIO 실적발표</small><p>DRAM DIO 상한(보고): '+mu.rows.filter(r=>Number.isFinite(r.dramDioUpperExclusive)).map(r=>safe(r.date.slice(5)+' '+r.dramDioUpperExclusive+'일 미만')).join(' · ')+'</p><small>'+safe(muLast.productDirection)+' · '+safe(mu.note)+'</small></details>';
 const inventoryBreakdown=c=>'<div class="tracker-contract-table"><table><thead><tr><th>기말</th><th>총액 (조원)</th>'+(c.rows.every(r=>Number.isFinite(r.finished)&&Number.isFinite(r.wip))?'<th>완제품</th><th>재공품</th>':'')+'</tr></thead><tbody>'+c.rows.map(r=>'<tr><th>'+safe(r.date)+'</th><td>'+fmt(r.total/1e6,2)+'</td>'+(Number.isFinite(r.finished)&&Number.isFinite(r.wip)?'<td>'+fmt(r.finished/1e6,2)+'</td><td>'+fmt(r.wip/1e6,2)+'</td>':'')+'</tr>').join('')+'</tbody></table></div><small>연결 재고 장부금액 · 보고 · 제품별 실물 수량 아님</small>';
 const ds=SAMSUNG_DS_INVENTORY;
 const graphInventory=(name,rows,unit,digits,divisor,extra='')=>box(heading(name,'보고 · '+unit)+inventoryAmountBars(rows.map(r=>({date:r.date,value:r.total/divisor})),unit,digits)+extra);
 const inventoryCharts='<div class="tracker-inventory-grid">'+graphInventory('Micron 연결 재고금액',mu.rows,'억 달러',1,100,'<small class="tracker-inventory-dio">DIO '+muPrior.dio+'일 → '+muLast.dio+'일</small>')+SUPPLIER_INVENTORY.map(c=>graphInventory(c.name+' 연결 재고금액',c.rows,'조원',2,1e6)).join('')+graphInventory('삼성전자 DS 부문 재고금액',ds.rows,'조원',2,1e6)+'</div>';
 const inventorySources='<details class="tracker-details tracker-inventory-evidence"><summary>공시·재고 구성 및 출처</summary>'+micronDetails+SUPPLIER_INVENTORY.map(c=>'<details class="tracker-details"><summary>'+safe(c.name)+' 연결 재고 구성·출처</summary>'+inventoryBreakdown(c)+'<p>'+c.sources.map(r=>link(r.url,r.label)).join(' · ')+'</p></details>').join('')+'<details class="tracker-details"><summary>삼성전자 DS 부문 재고 구성·출처</summary>'+inventoryBreakdown(ds)+'<p>'+ds.rows.map(r=>link(r.source,r.date+' 공시')).join(' · ')+'</p><small>'+safe(ds.note)+'</small></details></details>';
 const inventoryReportsDetails='<details class="tracker-details"><summary>공급사 재고 보도 근거</summary><div class="tracker-inventory-list">'+supplierReports.filter(r=>['2026-08-05','2026-09-07','2026-12-04','2026-12-17'].includes(r.date)).map(r=>'<p><strong>'+safe(r.title)+'</strong> · '+safe(r.text)+' '+link(r.url,r.source)+'</p>').join('')+'</div></details>';
 mountTrackerLayout(root,chartRows,period,{
  briefHtml:marketBrief(pair,models.get('us10y'),period,news,models),
  comparisonHtml:null,
  contractHtml:contractMain,
  inventoryMain:heading('공급사 재고','공개 보고·추정')+inventoryCharts+'<small>보고 재고금액 · 제품별 실물 재고량 아님</small>'+quantitySeries(qty).slice(0,2).map(s=>box(heading('재고 수량 · '+s.name,s.kind+' · '+s.unit)+bars(s.rows,s.unit))).join('')+inventorySources+inventoryReportsDetails,
  inventoryHtml:chips('inventory',contracts,inventories,updates,quantitySeries(qty)),
  bandsHtml:chips('chips',contracts,inventories,updates,quantitySeries(qty))+chips('bands',contracts,inventories,updates,quantitySeries(qty)),
  basisHtml:chips('basis',contracts,inventories,updates,quantitySeries(qty)),fedHtml,releases
 });
}


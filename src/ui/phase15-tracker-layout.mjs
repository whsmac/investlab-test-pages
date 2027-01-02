import {moneySpec,moneyNumber,moneyLabel,moneyChangeLabel,flowBarGeometry,hostedChartView} from './phase15-scalar-chart.mjs';
import {PUBLIC_HOSTED_RISK,hostedRiskChart} from '../market/phase15-public-scalar-history.mjs';
import {appendFngDisplayPoints} from '../market/phase15-fng-public-reference.mjs';
import {NDX_XTB_REPORT} from '../market/phase15-ndx-valuation-report.mjs';
import {PUBLIC_GAP_REFS,NDX_Q3_REFERENCE,ICI_DOMESTIC,ICI_COMBINED_DOMESTIC,GS_FLOW,HBM_PUBLIC_LIMIT,GPU_EXECUTION_LINK,PE_EXTERNAL,CDX_NEW_REPORT,CDX_LCH_REFERENCE,NDX_SIBLIS_REFERENCE,BNP_FORWARD_PE_REFERENCE,CDX_LCH_IG_FOLLOWUP,CDX_LCH_HY_FOLLOWUP,CDX_LCH_DEC30,HBM_PUBLIC_DEC26} from '../market/phase15-public-gap-followup.mjs';
import {annualForecasts,NDX_REPORT_POINTS,HBM_GB_REPORTS,HBM_LTA_RANGE_REFERENCE,HBM_SPOT_REPORT,MEMORY_WIP_REPORT,RETAIL_REPORT,PENSION_REPORTS,PENSION_PRIOR_REPORTS,PENSION_NOVEMBER_REPORT,CTA_PUBLIC_REFERENCE,ctaComparablePoints,ctaForecastSeries,CTA_CORROBORATED_REFERENCE,PENSION_MID_REVISION,PENSION_REVISION_REFERENCE,NASDAQ_NTM,SOX_NTM,NDX_GROWTH,NDX_Q2_OFFICIAL,NDX_Q2_EARNINGS_RELEASES,NDX_NET_INCOME_Q_REPORT,NDX_Q3_OFFICIAL_REPORTS,NDX_Q3_PRESEASON,NDX_Q3_BREADTH,LIPPER_US_EQUITY,CDX_TERMINALFIN,CDX_MATTERFACT_HISTORY,NDX_QUARTER_REPORT,NDX_CY_ESTIMATE,NDX_STERLING_EPS,NDX_KRUNGSRI_EPS,NDX_BOYCE_PE,NDX_SIGNAL_FRESCO_PE,NDX_NTM_EARNINGS_FORECAST,NDX_SIBLIS_SEPT,FACTSET_2026,SENTIMENT_PUBLIC,CNN_CLOSE_REFERENCE,CNN_CLOSE_CORROBORATION,CNN_BENZINGA_HISTORY,CNN_PENDING_CLOSE,PC_OEM_INVENTORY,BOFA_CLIENT_FLOW,HBM_PUBLIC_METHOD,HBM4_CUSTOMER_PRICE_REFERENCE,HBM4_PRIOR_CONTRACT_REPORT,HBM4_INITIAL_LOT_REPORT,HBM4_ANNUAL_PRICE_REFERENCE,HBM_TF_ROADSHOW_REFERENCE,MICRON_HBM_CONTRACT_DIRECTION,GPU_RETAIL_OFFER_REFERENCE,GPU_DIRECT_OFFER,GPU_PUBLIC_MTD,GPU_EXECUTED_ROLLING,GPU_SOLD_SAMPLE_MONTHS,GPU_BUYSELLRAM_SAMPLE,gpuDisplayMonths} from '../market/phase15-use-followup.mjs';
import {CDX_LATEST_PUBLIC,cdxLatestPublic} from '../market/phase15-cdx-public-daily.mjs';
import {TRACKER_LAYOUT,INFLATION_PAIRS,AUXILIARY_IDS,BUYING_SUPPLEMENT_IDS} from '../market/phase15-tracker-layout.mjs';
import {MEMORY_SPOT} from '../market/phase15-memory-spot-reference.mjs';
import {HBM_INDEX,ltaSeries} from '../market/phase15-hbm-freshness.mjs';
import {calendarStart,validDay} from '../market/phase15-model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const ns='http://www.w3.org/2000/svg';
const num=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'—';
function pointLine(series,{label,unit,reference=null,referenceLabel='',references=[],domain=null,connect=true,reported=false,compact=false,direction=null,bar=false,barWidth=18,gapDays=Infinity,money:fixedMoney=null,window=null}={}){
 const wrap=el('div','tracker-series');
 const money=fixedMoney||moneySpec(unit,bar,{value:series[0]?.points.at(-1)?.value}),shownUnit=money?.unit||unit;
 const valid=series.map(s=>({...s,points:s.points.filter(p=>/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&Number.isFinite(p.value)).sort((a,b)=>a.date.localeCompare(b.date))}));
 const all=valid.flatMap(s=>s.points);
 if(!all.length){wrap.append(el('p','muted','선택 기간에 확인된 관측값 없음'));return wrap;}
 const W=420,H=bar?170:compact?154:174,L=bar?84:78,R=18,T=18,B=32,days=[...new Set(all.map(p=>p.date))].sort(),from=Date.parse(window?.start||days[0]),to=Date.parse(window?.end||days.at(-1));
 const refs=[...references,...(Number.isFinite(reference)?[{value:reference,label:referenceLabel||num(reference)+' '+unit+' 참고선'}]:[])];const vs=all.map(p=>p.value).concat(refs.map(r=>r.value),bar?[0]:[]);
 const lo=Math.min(...vs),hi=Math.max(...vs),pad=(hi-lo)*.08||Math.max(Math.abs(lo)*.03,.1),min=domain?domain[0]:lo-pad,max=domain?domain[1]:hi+pad;
 const geometry=bar?flowBarGeometry(all,{left:L,right:W-R,top:T,bottom:H-B,factor:money?.factor||1,maxWidth:Math.min(barWidth,18),references:refs.map(r=>r.value)}):null;
 const x=geometry?.x||(d=>from===to?(L+W-R)/2:L+(Date.parse(d)-from)/(to-from)*(W-L-R)),y=geometry?.y||(v=>T+(max-v)/(max-min)*(H-T-B));
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label',label+' · '+shownUnit+' · '+(window?.start||days[0])+'~'+(window?.end||days.at(-1)));
 const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;svg.append(n);};
 const axisTicks=geometry?.ticks||Array.from({length:4},(_,i)=>min+(max-min)*i/3);
 for(const v of axisTicks){const yy=y(v),zero=bar&&v===0;add('line',{x1:L,x2:W-R,y1:yy,y2:yy,stroke:zero?'#aabdd1':'#344660',...(zero?{'stroke-width':1.6,class:'tracker-zero-line'}:{})});add('text',{x:L-8,y:yy+4,'text-anchor':'end',fill:zero?'#e4edf8':'#aabdd1','font-size':12,...(bar?{class:'tracker-bar-y-tick'}:{})},geometry?geometry.tickLabel(v):money?moneyNumber(v,money,{step:(max-min)/3}):v.toLocaleString('ko-KR',{maximumFractionDigits:Math.abs(hi-lo)<1?3:Math.abs(hi-lo)<10?1:0}));}
 for(const r of refs){add('line',{x1:L,x2:W-R,y1:y(r.value),y2:y(r.value),stroke:r.color||'#fac47d','stroke-dasharray':'5 4'});add('text',{x:W-R-3,y:Math.max(11,y(r.value)-5),'text-anchor':'end',fill:r.color||'#fac47d','font-size':12},r.label);}
 valid.forEach((s,i)=>{const color=s.color||(direction<0?'#ff899a':direction>0?'#58e4c0':['#58e4c0','#87aeff'][i%2]);let prev=null;
  for(const p of s.points){if(!bar&&connect&&prev&&!p.breakBefore&&(Date.parse(p.date)-Date.parse(prev.date))/86400000<=gapDays)add('line',{x1:x(prev.date),y1:y(prev.value),x2:x(p.date),y2:y(p.value),stroke:color,'stroke-width':2,...(reported||p.forecast?{'stroke-dasharray':'5 3'}:{})});
   if(bar){const r=geometry.rect(p);if(p.value===0)add('line',{x1:r.x,x2:r.x+r.width,y1:r.y,y2:r.y,stroke:'#e4edf8','stroke-width':2,class:'tracker-bar-zero','data-date':p.date});else add('rect',{...r,fill:p.value>0?'#ff796f':'#79adff',class:'tracker-bar','data-date':p.date});}else add('circle',{cx:x(p.date),cy:y(p.value),r:p===s.points.at(-1)?3.8:2.4,fill:p.markerColor||color});const mark=svg.children[svg.children.length-1],title=document.createElementNS(ns,'title');title.textContent=p.date+' · '+(money?moneyLabel(p.value,money,{digits:money.digits}):num(p.value)+' '+unit)+(p.source?' · '+p.source:'');mark.append(title);prev=p;}
  const last=s.points.at(-1);if(!compact)wrap.append(el('p','muted',s.label+' · '+(last?(money?moneyLabel(last.value,money):num(last.value)+' '+unit)+' · '+last.date:'관측 없음')+(s.source?' · '+s.source:'')));
 });
 const ticks=[days[0]];
 if(days.length>1){for(let i=1;i<4;i++){const target=from+(to-from)*i/4;const d=days.reduce((a,b)=>Math.abs(Date.parse(b)-target)<Math.abs(Date.parse(a)-target)?b:a);if(!ticks.includes(d)&&x(d)-x(ticks.at(-1))>78&&x(days.at(-1))-x(d)>78)ticks.push(d);}ticks.push(days.at(-1));}
 const sameYear=days[0].slice(0,4)===days.at(-1).slice(0,4);
 if(bar){
  // Label actual observations, not invented calendar ticks; keep dense labels
  // apart, and leave a small tick and title for every actual observation.
  const labelDate=d=>sameYear?d.slice(5):to-from<120*86400000?d:d.slice(0,7);
  const spacing=sameYear?53:labelDate(days[0]).length>7?79:66;
  const shown=[days[0]];
  for(const d of days.slice(1,-1))if(x(d)-x(shown.at(-1))>=spacing&&x(days.at(-1))-x(d)>=spacing)shown.push(d);
  if(days.length>1)shown.push(days.at(-1));
  for(const d of days)add('line',{x1:x(d),x2:x(d),y1:H-B+2,y2:H-B+5,stroke:'#62758b'});
  for(const d of shown)add('text',{x:x(d),y:H-7,'text-anchor':'middle',fill:'#bccbe0','font-size':12,class:'tracker-bar-date'},labelDate(d));
 }else (window?[window.start,window.end]:ticks).forEach((d,i,labels)=>add('text',{x:x(d),y:H-7,'text-anchor':i===0?'start':i===labels.length-1?'end':'middle',fill:'#bccbe0','font-size':12},window?d:sameYear?d.slice(5):d.slice(0,7)));
 wrap.prepend(svg);if(money)wrap.append(el('small','muted','단위: '+money.unit));return wrap;
}
function details(label){const d=el('details','tracker-details');d.append(el('summary','',label));return d;}
function section(key){return $('tracker-'+key);}
function grid(key){return $('tracker-grid-'+key);}
function makeDashboard(root){
 let d=$('tracker-dashboard');if(d)return d;
 d=el('div','tracker-dashboard');d.id='tracker-dashboard';root.before(d);
 const accountStatus=$('accountHistoryStatus'),retry=$('accountHistoryRetry');
 if(accountStatus&&retry){
  const status=details('계정 자료 복원 상태');status.classList.add('tracker-restore-strip');status.append(accountStatus,retry);d.append(status);
 }
 for(const {key,title} of TRACKER_LAYOUT){
  const s=el('section','tracker-section');s.id='tracker-'+key;s.dataset.trackerSection=key;
  const h=el('h2','tracker-heading',title);h.id='tracker-heading-'+key;s.setAttribute('aria-labelledby',h.id);s.append(h);
  const lead=el('div','tracker-brief-content');lead.id='tracker-lead-'+key;s.append(lead);
  const g=el('div','tracker-grid');g.id='tracker-grid-'+key;s.append(g);d.append(s);
 }
 const extra=el('section','tracker-section');extra.id='tracker-aux';extra.append(el('h2','tracker-heading','보조 지표 및 자료 관리'));
 const g=el('div','tracker-grid');g.id='tracker-grid-aux';extra.append(g);d.append(extra);
 // Only move existing live nodes. Their IDs, handlers, account state and source renderers remain intact.
 const relocate=(id,key,label)=>{const n=$(id);if(!n)return;const wrap=label?details(label):section(key);if(label)section(key).append(wrap);wrap.append(n);};
 for(const [id,key,label] of [['market_summary','summary','시장 요약 원문 및 출처'],['fed_briefing','fed','연준 보관 발표 원문 및 정책 근거']]){
  const article=document.querySelector('[data-section-id="'+id+'"]');if(!article)continue;
  const d=details(label);d.append(article);section(key).append(d);
  
 }
 relocate('il-chips','contracts','원표·추가 판본·용어 및 갱신 상태');
 relocate('il-watch','watch',null);relocate('il-etfs','heatmaps',null);
 for(const id of ['il-core','il-groups','il-admin'])relocate(id,'aux',null);
 for(const id of ['il-watch','il-etfs']){const n=$(id);n.open=true;n.querySelector('summary').hidden=true;}
 $('il-brief').hidden=true;document.querySelector('.il-tail').hidden=true;
 return d;
}
// Publicly reported individual facts, not a licensed daily history. Preserve the
// owner-confirmed SKUs; the previously collected BOK index is never a price point.
const DRAM_HISTORY='https://tradebigdata.com/prices/dram-ddr5-16gb';
const DRAM_SECONDARY='https://iandeeptech.com/en/dram-nand-price-tracker/?lang=en';
// Official session update replaces only the same day's chart point; earlier session is retained in detail.
export const DRAM_PREVIOUS_PUBLIC=Object.freeze({date:'2026-12-30',asOf:'2026-12-30T18:10:00+08:00',value:48.398,change:-1.51,kind:'보고',source:'TrendForce / DRAMeXchange',url:'https://www.trendforce.com/price/dram/gddr_spot',prior:{asOf:'2026-12-30T11:00:00+08:00',value:49.141,change:0,url:'https://www.trendforce.com/price/dram/dram_contract'},corroboration:'https://www.dramexchange.com/?ReportID=5416fb36-982f-498f-8ffe-0eacfcd1ab72'});
export const DRAM_LATEST_PUBLIC=Object.freeze({date:'2026-12-31',asOf:'2026-12-31T11:00:00+08:00',value:47.729,change:-1.38,kind:'보고',source:'TrendForce / DRAMeXchange',url:'https://www.trendforce.com/price/dram/gddr_spot',prior:DRAM_PREVIOUS_PUBLIC,corroboration:'https://www.dramexchange.com/'});
const DRAM_CHECK='https://www.ebee.com/blog/ddr5-spot-prices-below-50-dram-contract-talks-dec-24-2026/';
const NAND_REPORTS=[
 ['2026-09-21',19.883,'https://www.trendforce.com/news/2026/09/23/insights-memory-spot-price-update-dram-spot-prices-hold-cautious-tone-ddr4-2gx8-drops-3-6'],
 ['2026-09-28',19.396,'https://www.trendforce.com/news/2026/09/30/insights-memory-spot-price-update-dram-market-quiet-amid-holidays-nand-buying-stays-weak/'],
 ['2026-10-05',18.833,'https://www.trendforce.com/news/2026/10/07/insights-memory-spot-price-update-dram-spot-largely-sideways-as-holidays-month-end-effects-weigh'],
 ['2026-10-19',18.592,'https://www.trendforce.com/news/2026/10/21/insights-memory-spot-price-update-ddr5-supply-tight-ddr4-trading-subdued-despite-0-84-gain-in-mainstream-prices'],
 ['2026-10-26',16.883,'https://www.trendforce.com/news/2026/10/28/insights-memory-spot-price-update-nand-spot-price-cuts-accelerate-amid-china-phone-discounts-512gb-tlc-sink-9-19'],
 ['2026-11-02',16.152,'https://www.trendforce.com/news/2026/11/04/insights-memory-spot-price-update-mainstream-ddr4-prices-dip-0-09-as-spot-premium-keeps-buyers-on-sidelines/'],
 ['2026-11-16',13.786,'https://www.trendforce.com/news/2026/11/25/insights-memory-spot-price-update-ddr4-ddr3-bear-the-brunt-of-weak-consumer-demand-mainstream-ddr4-down-1-61'],
 ['2026-11-30',12.659,'https://www.trendforce.com/news/2026/12/02/insights-memory-spot-price-update-512gb-tlc-wafer-spot-prices-fall-8-18-on-weak-nand-demand-outlook-for-the-coming-quarter/'],
 ['2026-12-07',10.069,'https://www.trendforce.com/news/2026/12/09/insights-memory-spot-price-update-512gb-tlc-nand-wafer-spot-prices-tumble-20-46-amid-inventory-sell-offs/'],
 ['2026-12-14',9.375,'https://www.trendforce.com/news/2026/12/16/insights-memory-spot-price-update-ddr5-prices-fall-5-28-nand-price-declines-expected-to-moderate/']
];
const GPU_REPORT='https://aliteq.com/h100-price';
function spot(id,sku){
 const g=MEMORY_SPOT.groups.find(x=>x.id===id&&x.rows.some(r=>r[0]===sku)),row=g.rows.find(r=>r[0]===sku);
 return {date:g.asOf.slice(0,10),value:row[1],change:row[2]};
}
const p=(date,value,url)=>({date,value,url});
export function chipPriceViews(period,releases=[],marketEnd=null){
 const dram=spot('dram_price','DDR5 16Gb (2Gx8) 4800/5600'),dramNew=DRAM_LATEST_PUBLIC,nand=spot('nand_price','512Gb TLC wafer');
 const hbm=[p('2025-08-10',300,HBM_INDEX),p('2025-11-05',370,HBM_INDEX),p('2026-10-02',432,HBM_INDEX)];
 // Already authenticated and validated by the existing account reader. Same
 // reported LTA specification only; no ranges, spot offers, or HBM4 here.
 const byDay=new Map(hbm.map(r=>[r.date,r]));
 const conflicts=new Set();
 for(const r of releases){
  if(r.id!=='hbm_price'||r.series!==ltaSeries||r.url!==HBM_INDEX||r.unit!=='USD/stack'||r.kind!=='보고'||r.asOf!==r.published||r.priceDate!==null||!validDay(r.asOf)||!Number.isFinite(r.value)||r.value<=0)continue;
  if(conflicts.has(r.asOf))continue;
  if(byDay.has(r.asOf)&&byDay.get(r.asOf).value!==r.value){conflicts.add(r.asOf);byDay.delete(r.asOf);continue;}
  byDay.set(r.asOf,p(r.asOf,r.value,HBM_INDEX));
 }
 const data=[
  {id:'dram_price',title:'DRAM 가격',spec:'DDR5 16Gb (2Gx8) 4800/5600 현물 평균',unit:'USD/칩',kind:'보고',digits:2,reportedChange:dramNew.change,basis:'세션 대비',source:'TrendForce / DRAMeXchange',url:dramNew.url,
   points:[p('2026-10-30',61.5,DRAM_HISTORY),p('2026-12-01',59.433,DRAM_HISTORY),p('2026-12-04',57.833,DRAM_SECONDARY),p('2026-12-16',52.5,DRAM_CHECK),p('2026-12-21',50.833,DRAM_HISTORY),p('2026-12-22',50.167,DRAM_CHECK),p('2026-12-23',49.5,DRAM_CHECK),p('2026-12-24',49.167,DRAM_HISTORY),p('2026-12-28',49.167,DRAM_HISTORY),p(dram.date,dram.value,MEMORY_SPOT.url),p(DRAM_PREVIOUS_PUBLIC.date,DRAM_PREVIOUS_PUBLIC.value,DRAM_PREVIOUS_PUBLIC.url),p(dramNew.date,dramNew.value,dramNew.url)],
   note:'동일 규격 공개 세션 평균 · 12/31 11:00 GMT+8 보고(일말 확정 아님) · 12/30 오후 $48.398(-1.51%) 및 오전 $49.141(0%) 보존 · 하루 한 그래프 좌표 · 12/04는 TrendForce 인용 2차 보도 · 일간 원표 전체가 아닌 확인 표본',priorSession:dramNew.prior},
  {id:'nand_price',title:'NAND 가격',spec:'512Gb TLC 웨이퍼 현물 평균',unit:'USD/wafer 게시 단가',kind:'보고',digits:3,reportedChange:nand.change,basis:'전주 대비',source:'TrendForce / DRAMeXchange',url:'https://www.trendforce.com.tw/price/flash/wafer_spot',
   points:[...NAND_REPORTS.map(([d,v,u])=>p(d,v,u)),p(nand.date,nand.value,'https://www.trendforce.com.tw/price/flash/wafer_spot')],note:'주간 공개 호가 표본 · 12/21 14:40 GMT+8 · 칩 및 SSD 계약가격 제외 · 11/09 날짜에 14.267(2차)과 14.238(11/18 공식 보도) 충돌로 제외 · 11/16 13.786은 11/25 공식 원문 날짜 유지, 임의 날짜 이동 안 함',conflictSource:'https://www.trendforce.com/news/2026/11/18/insights-memory-spot-price-update-nand-spot-contract-price-gap-exceeds-20-amid-weak-demand/'},
  {id:'hbm_price',title:'HBM 가격',spec:'HBM3E 36GB 12-Hi 스택 계약가격(LTA)',unit:'USD/스택',kind:'추정',digits:0,source:'VLSI Korea Market · 언론 보도',url:HBM_INDEX,
   points:[...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date)),basis:'직전 확인 보도 대비',note:'보도일 기준 계약가격 수준 추정 · 거래 상대 및 조건이 다를 수 있음 · 실측 계약일 미확인'+(conflicts.size?' · 동일 날짜 충돌 제외':'')},
  {id:'gpu_price',title:'GPU 가격',spec:'NVIDIA H100 PCIe 80GB 카드 매물 평균',unit:'USD/카드',kind:'추정',digits:0,source:'Aliteq / GPU Poet',url:'https://aliteq.com/h100-price?v=dec30',
   points:[p('2026-12-22',39247,GPU_REPORT),p('2026-12-25',47811,GPU_REPORT)],basis:'직전 보도 호가 대비',note:'eBay 매물 3건 평균 · 12/22는 12/29 기사상 1주 전 참고 · 12/25 매물 표본을 12/30 기사에서 재확인(새 관측으로 중복 계산하지 않음) · 체결가 아님'}
 ];
 return data.map(s=>{
  const latest=s.points.at(-1),prev=s.points.at(-2),strict=s.id==='hbm_price';
  // Use the shared market endpoint, not the last old HBM report as today's date.
  const end=strict&&validDay(marketEnd)&&marketEnd>=latest.date?marketEnd:latest.date,start=calendarStart(end,period);
  const selected=s.points.filter(r=>r.date>=start&&r.date<=end),fallback=!strict&&selected.length<2;
  const shown=fallback?s.points.slice(-Math.min(5,s.points.length)):selected;
  const delta=s.reportedChange??(prev?(latest.value/prev.value-1)*100:null);
  return {...s,latest,shown,fallback,delta,windowStart:start,windowEnd:end,windowCount:selected.length,strict,period};
 });
}
function chipPriceCard(s){
 const card=el('article','il-panel tracker-reference tracker-chip-main');card.id='tracker-price-'+s.id;
 // Existing indicator panel remains in expandable detail; its id remains a valid jump target.
 card.append(el('h3','',s.title+' · '+s.kind));
 const amount=el('strong','tracker-chip-value','$'+s.latest.value.toLocaleString('en-US',{minimumFractionDigits:s.digits,maximumFractionDigits:s.digits}));
 const metrics=el('div','tracker-chip-metrics');metrics.append(amount);
 const prefix=s.delta>0?'▲ +':s.delta<0?'▼ ':'— ';
 const change=el('p',s.delta<0?'negative':s.delta>0?'positive':'muted',Number.isFinite(s.delta)?prefix+s.delta.toFixed(2)+'% ('+s.basis+')':'변화율 미확인');
 metrics.append(change);card.append(metrics,el('p','muted',s.spec+' · '+s.unit+' · 기준 '+s.latest.date));
 if(s.strict){
  const periodLabel={'1d':'1일','1w':'1주','1m':'1개월','6m':'6개월','1y':'1년','3y':'3년'}[s.period];
  card.append(el('p','tracker-chip-window',periodLabel+' · '+s.windowStart+' ~ '+s.windowEnd+' · '+s.windowCount+'점'));
  if(s.windowCount)card.append(pointLine([{label:s.title,points:s.shown}],{label:s.spec,unit:s.unit,reported:true,compact:true,direction:s.delta,window:{start:s.windowStart,end:s.windowEnd}}));
  card.append(el('p','tracker-chip-window-note',s.windowCount===0?'선택 기간 신규 가격 보도 없음 · 최근 확인값만 표시':s.windowCount===1?'관측 1점 · 기간 추세 산출 불가':'비정기 보도 표본 · 일별 실제 계약가격 이력 아님'));
 }else{
  card.append(pointLine([{label:s.title,points:s.shown}],{label:s.spec,unit:s.unit,reported:s.kind==='추정',compact:true,direction:s.delta}));
  const range=s.shown[0]?.date+' ~ '+s.latest.date;
  card.append(el('p','muted',(s.fallback?'선택 기간 '+s.windowCount+'점 · 최근 확인 이력 표시':'확인 이력')+' · '+range+' · '+s.shown.length+'점'));
 }
 const a=el('a','muted','출처: '+s.source);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';
 const d=details('관측값·변동 기준 상세');d.append(a);d.append(el('p','muted',s.note+(s.kind==='추정'?' · 점선은 확인된 보도 표본 간 연결':' · 선은 실제 확인된 관측점만 연결')));for(const r of s.strict?s.points:s.shown){const line=el('p','muted',r.date+' · $'+num(r.value)+' · ');const link=el('a','muted','출처');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';line.append(link);d.append(line);}for(let prior=s.priorSession;prior;prior=prior.prior)addSource(d,prior.asOf+' 세션 기록',prior.url);if(s.conflictSource)addSource(d,'NAND 날짜 충돌 원문',s.conflictSource);card.append(d);
 return card;
}
const scalarRows=m=>(m?.points||[]).filter(r=>Number.isFinite(r.value));
const recent=(rows,days)=>{const sorted=rows.filter(r=>Number.isFinite(r.value)&&validDay(r.date)).sort((a,b)=>a.date.localeCompare(b.date));return sorted.filter(r=>Date.parse(sorted.at(-1).date)-Date.parse(r.date)<=days*86400000);};
const trackerFlowSnapshot={
 retail_buying:{value:.24,unit:'십억 USD/일',date:'2026-12-11',note:'2026년 일평균 순매수 추정 · Vanda Research 보도 인용'},
 institutional_buying:{value:-5.9,unit:'십억 USD',date:'2026-12-24',note:'12/21~24 S&P500 4개 ETF 순유출 추정 · 직전 주 +464억 달러 · 실제 기관 순매매 아님'},
 pension_buying:{value:32,unit:'십억 USD',date:'2026-12-26',note:'연말 리밸런싱 예상 · Goldman Sachs 거래데스크 인용'},
 algo_buying:{value:7.5,unit:'십억 USD',date:'2026-12-26',note:'1주 횡보 시나리오 · Goldman Sachs 모델 추정 · 실제 매매 아님'}
};
const signed=(n,dp=1)=>Number.isFinite(n)?(n>0?'+':'')+n.toFixed(dp):'—';
function addSource(card,source,url){if(url&&/^https:\/\//.test(url)){const a=el('a','muted','출처: '+source);a.href=url;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}else if(source)card.append(el('small','muted','출처: '+source));}
const flowSpec=moneySpec('십억 USD',true);
const flowSigned=(v)=>moneyNumber(v,flowSpec,{signed:true});
const flowNum=(v)=>moneyNumber(v,flowSpec);
function flowComparison(card,id){
 if(['institutional_buying','retail_buying'].includes(id)){
  const r=BOFA_CLIENT_FLOW,inst=id==='institutional_buying',value=inst?r.institutional:r.retail;
  const key=inst?'institutional':'retail',w=r.weekly,y=r.ytd;
  const d=details('BofA 고객 표본 · '+flowSigned(w[key])+'억 달러 · '+w.weekEnding);
  d.append(pointLine([{label:'BofA 고객 표본 주간 순매매',points:[{date:r.weekEnding,value},{date:w.weekEnding,value:w[key]}]}],{label:'BofA 주간 고객 순매매 · 2개 보도',unit:r.unit,bar:true,compact:true}),el('p','tracker-insight',flowSigned(value)+' → '+flowSigned(w[key])+'억 달러 · '+(inst?'순매수에서 순매도로 전환':'순매도 확대')+' (두 관측 주 비교)'));
  d.append(el('small','muted',w.weekEnding+' 종료 주로 해석 · '+w.published+' 공개 2차 보도 · 고객 표본'));addSource(d,w.source,w.url);
  d.append(el('small','muted','연초 이후 누적 '+flowSigned(y[key])+'억 달러 · '+y.reportDate+' 보고서 / '+y.published+' 보도 · '+y.basis));addSource(d,y.source,y.url);
  const split=y.breakdown[key];d.append(el('small','muted','같은 연초 이후 고객 표본: 개별주 '+flowSigned(split.stock)+' · 주식 ETF '+flowSigned(split.etf)+'억 달러 (보도된 합계 유지, 반올림 차이 가능)'));
  if(inst)d.append(el('small','muted',y.weeklyTotal.weekEnding+' 종료 주 전체 BofA 고객: 개별주 '+flowSigned(y.weeklyTotal.stock)+' · 주식 ETF '+flowSigned(y.weeklyTotal.etf)+'억 달러 · 동일 12/22 보고 · 고객 유형별 금액 아님'));
  d.append(el('p','tracker-insight',(inst?'기관 순매수':'개인 순매도')+' · '+flowSigned(value)+'억 달러'),el('small','muted',r.weekEnding+' 종료 주로 해석 · '+r.published+' 보도 · '+r.kind+' · 미국 주식/ETF 포함, 전체 시장 순매매 아님'));
  addSource(d,r.source,r.url);
  d.append(el('small','muted',r.direction.weekEnding+' 종료 주로 해석 · '+r.direction.published+' 보도 · 기관·개인 모두 순매도 방향만 확인(금액 미확보, 그래프 미연결)'));
  addSource(d,r.direction.source,r.direction.url);card.append(d);
 }
 if(id==='institutional_buying'){card.append(el('h4','','미국 주식 ETF 순발행 · ICI 추정'),pointLine([{label:'미국 주식 ETF 순발행',points:ICI_DOMESTIC.points}],{label:'주별 순발행 추정',unit:'십억 USD',bar:true,compact:true}),el('small','muted','12/23 +505 · 전주 +282억 달러 · 12/29 발표 · 전체 ETF 참고, 기관 직접 거래 또는 S&P500 4개 ETF와 별도'));addSource(card,ICI_DOMESTIC.source,ICI_DOMESTIC.url);
  const ici=ICI_COMBINED_DOMESTIC,iciLast=ici.points.at(-1),iciPrior=ici.points.at(-2),iciDetail=details('ICI 미국 주식형 펀드 순유입 전환 · '+flowSigned(iciLast.value)+'억 달러');
  iciDetail.append(el('p','tracker-insight',flowSigned(iciPrior.value)+' → '+flowSigned(iciLast.value)+'억 달러 · '+iciLast.date+' 종료 주'),pointLine([{label:'미국 주식형 펀드 순유출입',points:ici.points}],{label:'ICI 주간 국내 주식형 펀드 합산 순유출입',unit:ici.unit,bar:true,compact:true}),el('small','muted',ici.published+' 발표 · '+ici.kind+' · '+ici.note));addSource(iciDetail,ici.source,ici.url);card.append(iciDetail);
  const rows=LIPPER_US_EQUITY.points,latest=rows.at(-1),prior=rows.at(-2),d=details('미국 주식형 펀드 순유입 · '+flowSigned(latest.value)+'억 달러 · '+latest.date);
  d.append(el('p','tracker-insight',flowSigned(prior.value)+' → '+flowSigned(latest.value)+'억 달러 · 순유출에서 순유입으로 전환'),
   pointLine([{label:'Lipper 미국 주식형 펀드',points:rows}],{label:'주간 전체 미국 주식형 펀드 순유출입',unit:'십억 USD',bar:true,compact:true}),
   el('small','muted',rows[0].date+' ~ '+latest.date+' · '+rows.length+'주 · 보고 · 종료 주간 기준 · 전체 펀드 자료, 기관 직접 매매·ETF 순발행과 별도'),
   el('small','muted','판본 차이 · 최초 보도 우선, 9/23은 10/2 보도의 전주값'));
  const revisions=details('후속 보도판의 비교값');
  for(const r of [...LIPPER_US_EQUITY.otherVintages,LIPPER_US_EQUITY.priorVintage]){
   const original=rows.find(x=>x.date===r.date);
   revisions.append(el('small','muted',r.date+' · '+flowSigned(original?.value)+' → '+flowSigned(r.value)+'억 달러 · '+r.published+' 후속 보도'));addSource(revisions,LIPPER_US_EQUITY.source,r.url);
  }
  d.append(revisions);
  for(const r of rows)addSource(d,LIPPER_US_EQUITY.source+' · '+r.date+' 종료 / '+r.published+' 보도'+(r.basis?' · '+r.basis:''),r.url);
  card.append(d);}
 if(id==='algo_buying'||id==='retail_buying'||id==='pension_buying'){const note=id==='algo_buying'?'12/22 보도 · 1주 횡보 +28 / 1개월 +165억 달러 · 전망 기간 별도':id==='retail_buying'?'12/22 보도 · Goldman 2025년 +2,895 / 2026년 +3,364억 달러 순매수 추정 · 2026년 집계 마감일 미확인 · Vanda 표본과 별도':'12/22 보도 · 연말 +320억 달러 추정 재확인 · 실제 매수 아님';card.append(el('p','muted',note));addSource(card,GS_FLOW.source,GS_FLOW.url);}
 if(id==='algo_buying'){
  const r=CTA_PUBLIC_REFERENCE,points=ctaComparablePoints();
  card.append(el('h4','','미국 주식 CTA · 1주 횡보 전망 (추정)'),
   el('p','tracker-insight','12/01 매도 전망 → 12/18 모델 매수 전환'),
   pointLine([{label:'1주 횡보 조건부 전망',points:ctaForecastSeries(points,'weekly')}],{label:'Goldman CTA · 공개 보도일',unit:r.unit,bar:true,compact:true}),
   el('small','muted',points[0].date+' ~ '+points.at(-1).date+' · '+ctaForecastSeries(points,'weekly').length+'개 보도 · 4/21은 약 +200억 달러, 5/27은 게시일 기준(제목 날짜 상이) · 실제 거래 아님'));
  addSource(card,points.at(-1).source+' · 12/22 보도 (12/18 모델)',points.at(-1).url);
  const d=details('보도별 출처 및 1개월 전망');
  d.append(pointLine([{label:'1개월 횡보 조건부 전망',points:ctaForecastSeries(points,'monthly')}],{label:'Goldman CTA · 1개월 횡보 전망 보도일',unit:r.unit,bar:true,compact:true}),
   el('small','muted','추정 · 1주 전망과 별도 · 일부 원모델 기준일 미확인 · 12/22 보도는 12/18 모델로 확인'));
  for(const p of points){
   d.append(el('small','muted',p.date+' · 1주 '+(p.approximate?'약 ':'')+flowSigned(p.weekly)+' · 1개월 '+(Number.isFinite(p.monthly)?flowSigned(p.monthly):'미제시')+'억 달러 · 추정'+(p.basis?' · '+p.basis:'')));
   addSource(d,p.source+' · '+p.date+' 보도',p.url);
  }
  addSource(d,CTA_CORROBORATED_REFERENCE.corroboration.source,CTA_CORROBORATED_REFERENCE.corroboration.url);addSource(d,CTA_CORROBORATED_REFERENCE.modelDateSource.source,CTA_CORROBORATED_REFERENCE.modelDateSource.url);
  d.append(el('small','muted','별도 보도: 12/04 금요일 종가 참고 · 1주 횡보 +34억 달러 추정 · 12/09 보도 · 위 Tickmill 시계열과 별도'));addSource(d,r.separate.source,r.separate.url);
  const range=r.latestRange;d.append(el('p','tracker-insight',range.target+'까지 +'+flowNum(range.low)+'~+'+flowNum(range.high)+'억 달러 매수 전망'),el('small','muted',range.published+' 보도 · '+range.kind+' · '+range.basis));addSource(d,range.source,range.url);card.append(d);
 }
 if(id==='retail_buying'){
  card.append(el('h4','','개인 순매수 · 1~11월 누적 비교 (추정)'),
   pointLine([{label:'Vanda Research 추정',points:RETAIL_REPORT.points}],{label:'1~11월 동일 기간 누적 비교',unit:'십억 USD',bar:true,compact:true}),
   el('small','muted','2025년 약 1,750 → 2026년 약 550억 달러 · 약 69% 감소 · 12/29 보도 · 일평균과 별도 · 원차트 미대조'));
  addSource(card,RETAIL_REPORT.source,RETAIL_REPORT.url);
 }else if(id==='pension_buying'){
  const q=PENSION_PRIOR_REPORTS.quarter,month=PENSION_PRIOR_REPORTS.month;
  card.append(el('h4','','분기말 리밸런싱 전망 · 공개 보도별 비교'),
   el('p','tracker-insight','9월 말 매도 전망 → 12월 말 매수 전망'),
   pointLine([{label:'Goldman 전망 보도',points:[q,...PENSION_REPORTS].map(r=>({date:r.publishedOn,value:r.value}))}],{label:'분기말 전망 보도일 (실제 매매 아님)',unit:'십억 USD',bar:true,barWidth:12,compact:true}),
   el('small','muted','9/30 -330 (9/28 전망) · 12/18 +630 · 12/23 +320억 달러 · 추정 · 전망 잔여기간·산식 동일성 미확인'));
  addSource(card,q.source+' · 9/30 보도',q.url);
  const prior=details('분기말 전망 출처 · 월말 참고');
  addSource(prior,q.source+' · 9/30 보도',q.url);addSource(prior,'Reuters · 10/01 동일 전망 재확인',q.corroborationUrl);
  for(const r of PENSION_REPORTS)addSource(prior,r.source,r.url);
  const nov=PENSION_NOVEMBER_REPORT;prior.append(el('p','tracker-insight','5월 말 매도 전망 → 11월 말 매수 전망'),pointLine([{label:'월말 리밸런싱 전망',points:[month,nov].map(r=>({date:r.publishedOn,value:r.value}))}],{label:'월말 전망 보도일 · 실제 매매 아님',unit:'십억 USD',bar:true,compact:true}),el('small','muted','5/29 -140 (5월 말) → 11/26 +155 (11월 말)억 달러 · 추정 · 분기말과 별도 · 정확한 모델 기준일 미확인'));addSource(prior,month.source,month.url);addSource(prior,nov.source,nov.url);card.append(prior);
  const revision=PENSION_REVISION_REFERENCE;
  card.append(el('h4','','연말 리밸런싱 전망 · 별도 보도'),
   el('p','tracker-insight','12/15 +630 → 12/18 +320 → 12/28 +120억 달러 · 추정'),
   pointLine([{label:'연말 잔여 매수 전망',points:[{date:revision.priorDate,value:revision.prior},{date:PENSION_MID_REVISION.date,value:PENSION_MID_REVISION.value},{date:revision.date,value:revision.value}]}],{label:'동일 12/31 목표일 전망치 개정 (실제 매매 아님)',unit:'십억 USD',bar:true,compact:true}),
   el('small','muted','12/19·12/23 및 12/30 보도 · 동일 연말 목표일 전망 개정 · 실제 매매 아님 · 12/26 +320억 달러 재보도는 중복 계상 안 함'),
   el('small','muted','초기 월간 +'+flowNum(revision.priorBreakdown.monthly)+' / 분기 +'+flowNum(revision.priorBreakdown.quarterly)+'억 달러 → 최근 월간 '+revision.latestDirection.monthly+'·분기 '+revision.latestDirection.quarterly+' 방향 (금액 미확인)'));
  addSource(card,revision.source,revision.url);addSource(card,revision.priorBreakdown.source+' · '+revision.priorBreakdown.published,revision.priorBreakdown.url);
  const mid=PENSION_MID_REVISION,d=details('전망 개정 근거 및 기관별 별도 전망');
  addSource(d,mid.source+' · '+mid.published,mid.url);addSource(d,mid.corroboration.source+' · '+mid.corroboration.published,mid.corroboration.url);addSource(d,mid.modelDateSource.source,mid.modelDateSource.url);
  d.append(el('small','muted','BofA 별도 모델: 12/17 종가 기준 연말 +'+flowNum(mid.alternate.value)+'억 달러 · 12/20 보도 · 추정 · Goldman과 합산/연결 안 함'));addSource(d,mid.alternate.source,mid.alternate.url);card.append(d);
 }
}
function bnpPeReference(card,id){
 const b=BNP_FORWARD_PE_REFERENCE,n=b.ntm,ndx=id==='nasdaq100_forward_pe',v=ndx?n.ndx:n.sox,d=details('BNP Paribas · 별도 선행 P/E 보고');
 d.append(el('p','tracker-insight',num(v.value)+'배 · 15년 평균 '+num(v.average)+'배'),
  el('small','muted',n.edition+' 보고판 · 기준일 미확인 · '+b.kind+' · 10년 평균·기존 그래프와 별도'));
 addSource(d,b.source+' · NTM P/E 표',n.url);
 if(ndx){
  d.append(pointLine([{label:'공개 선행 P/E 표',points:b.tablePoints}],{label:'확인된 평가일별 공개 Forward P/E',unit:'배',connect:false,reported:true,compact:true}),
   el('small','muted',b.note),
   el('p','tracker-insight',b.monthOnly.month+' 보고판 '+num(b.monthOnly.value)+'배 · 정확한 평가일 미확인 (그래프 제외)'));
  for(const r of b.tablePoints)addSource(d,b.source+' · '+r.date+' 기준 · '+(r.published||r.publishedMonth)+' 공개',r.url);
  addSource(d,b.source+' · '+b.monthOnly.month+' 보고판',b.monthOnly.url);
 }
 card.append(d);
}
function soxComparison(card){
 const n=SOX_NTM.at(-1);
 card.append(el('h4','','Nasdaq 공식 공개 보고서 · NTM P/E'),
  el('p','tracker-insight',num(n.value)+'배 · 5년 평균 '+num(n.average)+'배 · '+n.date+' 기준 보고서 표시값'),
  pointLine([{label:'Nasdaq NTM P/E 보고',points:SOX_NTM}],{label:'Nasdaq 공개 NTM P/E 보고서 표시값',unit:'배',reference:n.average,referenceLabel:'보고서 5년 평균 '+num(n.average)+'배',connect:false,reported:true,compact:true}),
  el('small','muted','8/17 이후 6개 공개판의 SOX 배수 동일(21.89배). 매일 관측·실시간 값 아님. 주 그래프의 10년 평균과 별도.'));
 const d=details('Nasdaq 보고서 '+SOX_NTM.length+'개 출처');for(const r of SOX_NTM)addSource(d,'Nasdaq · '+r.date+' 기준 · '+(r.published?r.published+' 공개':'발표일 미확인')+(r.basis?' · '+r.basis:''),r.url);card.append(d);
}
function ndxComparison(card){
 const n=NASDAQ_NTM.at(-1);
 card.append(el('h4','','Nasdaq 공식 공개 보고서 · NTM P/E'),
  el('p','tracker-insight',num(n.value)+'배 · 10년 평균 '+num(n.average)+'배 대비 '+signed((n.value/n.average-1)*100)+'% · '+n.date+' 기준'),
  pointLine([{label:'Nasdaq NTM P/E',points:NASDAQ_NTM}],{label:'Nasdaq 공개 NTM P/E 관측',unit:'배',reference:n.average,referenceLabel:'10년 평균 '+num(n.average)+'배',reported:true,compact:true}),
  el('small','muted','FactSet / Bloomberg / Nasdaq 보고 · 원천별 산식 차이로 위 주 그래프와 별도'));
 addSource(card,'Nasdaq · '+n.published+' 공개',n.url);
 const officialSources=details('Nasdaq 공개 보고서 '+NASDAQ_NTM.length+'개 관측 출처');
 for(const r of NASDAQ_NTM)addSource(officialSources,'Nasdaq · '+r.date+' 기준 · '+(r.published?r.published+' 공개':r.publishedMonth?r.publishedMonth+' 월간 보고서':'발표일 미확인')+(r.basis?' · '+r.basis:''),r.url);
 officialSources.append(el('small','muted','2026-06-30 24.46배 · Bloomberg / Nasdaq 2Q 공식 보고 · 2016~2026 원문 그래프는 출처에서 확인 (개별 수치 미공개)'));
 officialSources.append(el('small','muted','DollarLiquidity 장기 이력은 무료 열람 가능하나 제품·서비스·데이터셋 이용에 라이선스를 요구하므로 미수록. 기존 공개 보고 관측 유지.'));
 addSource(officialSources,'DollarLiquidity · 2026-12-31 이용조건 확인','https://stock.dollarliquidity.com/en/ndx-forward-pe');
 card.append(officialSources);
 card.append(el('h4','','다른 공개 보도 참고 · 발표일 기준'),
  pointLine([{label:'공개 보도',points:NDX_REPORT_POINTS}],{label:'발표일별 선행 P/E 참고값',unit:'배',connect:false,compact:true}),
  el('small','muted','실제 측정일·전망산식 불명 · 원 시계열에 연결하지 않음'));
 for(const r of NDX_REPORT_POINTS)addSource(card,r.source+' · '+r.date,r.url);
 const x=NDX_XTB_REPORT.comparison;
 card.append(el('p','tracker-insight','XTB 보고 18.9배 · 2018~2026 평균 '+num(x.average)+'배 대비 '+signed((x.current/x.average-1)*100)+'% · '+x.percentile+'백분위'),el('small','muted','2026-12-29 보고 · 정확한 측정시각 미확인 · 10년 평균과 별도'));
 addSource(card,NDX_XTB_REPORT.publisher,NDX_XTB_REPORT.source);
 const sb=NDX_SIBLIS_REFERENCE,sept=NDX_SIBLIS_SEPT;const [year,month]=sb.month.split('-').map(Number),monthEnd=new Date(Date.UTC(year,month,0)).toISOString().slice(0,10);const d=details('다른 공개 월간 참고값');
 d.append(el('p','tracker-insight','9월 말 '+num(sept.value)+'배 → 11월 말 '+num(sb.value)+'배'),
  pointLine([{label:'Siblis 공개 월말 전망 배수',points:[{date:sept.date,value:sept.value},{date:monthEnd,value:sb.value}]}],{label:'Siblis 공개 월말 선행 P/E',unit:'배',connect:false,compact:true}),
  el('small','muted','9/30 무료 공개 예시 · 11월 말 공개 표 · 보고/제공처 자체 추정 배수 · 10월 미확보 · 정확한 발표일 미확인, Nasdaq 공식 보고와 별도'));
 addSource(d,sept.source,sept.url);addSource(d,sb.source,sb.url);
 const sf=NDX_SIGNAL_FRESCO_PE;d.append(el('p','tracker-insight','11/3 '+num(sf.value)+'배 · 5년 평균 '+num(sf.average)+'배 · 1월 고점 '+num(sf.peak)+'배'),el('small','muted',sf.asOf+' 기준 / '+sf.published+' 공개 · '+sf.kind+' · '+sf.basis+' · 10년 평균 또는 공식 이력과 병합하지 않음'));addSource(d,sf.source,sf.url);
 const boyce=NDX_BOYCE_PE;d.append(el('p','tracker-insight','별도 Boyce 보고 · 10/6 '+num(boyce.firstValue)+'배 → 11월 '+num(boyce.lastValue)+'배'),el('small','muted',boyce.reportDate+' 분석 · '+boyce.published+' 공개 · 11월 정확 기준일 미확인, 혼합 선행 12개월 배수 · 그래프에 연결하지 않음'));addSource(d,boyce.source,boyce.url);card.append(d);
}
function panelDetail(card,c){
 const d=details('관측값·출처 및 기준 상세');
 for(const child of [...card.children])if(child.tagName==='A'||child.tagName==='SMALL'&&child.textContent.length>75)d.append(child);
 d.append(c.panel);card.append(d);
 }
function inflationCard(name,ids,byId){
 const card=el('article','il-panel tracker-inflation');card.append(el('h3','',name+' 전년 대비'));
 const cs=ids.map(id=>byId.get(id)).filter(Boolean),values=el('div','tracker-inflation-values');
 const publicRefs=[];const series=cs.map((c,i)=>{const m=c.model,owned=m.item.rows?.length?m.item.rows:scalarRows(m.history),ref=!owned.length?PUBLIC_GAP_REFS[m.item.id]:null,rows=recent(owned.length?owned:(ref?.points||[]),730),r=rows.at(-1),prev=rows.at(-2),box=el('div','');
  box.append(el('small','',i?'근원':'전체'),el('strong','',r?r.value.toFixed(1)+'%':'미확보'),el('small',prev&&r.value>prev.value?'negative':'muted',prev?signed(r.value-prev.value)+'%p · 이전 발표 대비':'비교 미확보'),el('small','muted',(r?.date.slice(0,7)||'기준일 미확인')+(ref?' · '+ref.kind:'')));if(ref){publicRefs.push({ref,label:i?'근원':'전체'});}values.append(box);
  return {label:i?'근원':'전체',points:rows,color:i?'#e3eaf7':'#44d5ba'};});
 card.append(values,pointLine(series,{label:name+' 전체·근원 전년 대비',unit:'%',reference:2,referenceLabel:name==='PCE'?'연준 목표 2%':'연준 PCE 목표 2% (참고)',gapDays:45,compact:true}));
 card.append(el('small','muted','최근 2년 · 월별 관측 · 미확인 월 공백'));
 const d=details('전체·근원 개별 자료와 출처');
 for(const {ref,label} of publicRefs){d.append(el('p','muted',label+' · '+ref.note));addSource(d,label+' · '+ref.source,ref.url);for(const url of new Set(ref.points.map(p=>p.sourceUrl).filter(Boolean)))addSource(d,label+' · '+ref.points.filter(p=>p.sourceUrl===url).map(p=>p.date.slice(0,7)).filter((_,i,a)=>i===0||i===a.length-1).join('~'),url);}
 d.append(...cs.map(c=>c.panel));card.append(d);return card;
}
// Owner-provided tracker screen, 2026-12-30. A display snapshot, not a claim
// that the tracker daily source or its official CNN archive has been restored.
export const CNN_TRACKER_SNAPSHOT=Object.freeze({date:'2026-12-30',value:49,prior:49,week:51,month:30,year:46,source:'형님 트래커 · 사용자 제공 화면'});
export function cnnTrackerView(){
 const current=CNN_TRACKER_SNAPSHOT;
 // Reuse only the already recorded, dated Benzinga close reports for the
 // historical reference. The previous close matches the tracker screenshot.
 // No guessed dates for its other comparisons; no conflicting same-day values.
 const points=recent(CNN_BENZINGA_HISTORY.points.filter(p=>p.date<current.date),120).map(p=>({...p,source:CNN_BENZINGA_HISTORY.source}));
 const previous=points.at(-1);
 if(previous?.date===CNN_CLOSE_CORROBORATION.asOf&&previous.value===current.prior){
  previous.source=CNN_BENZINGA_HISTORY.source+' · 트래커 전일 마감 일치';
 }
 points.push({date:current.date,value:current.value,source:current.source,markerColor:'#eaf6ff',breakBefore:!(previous?.date===CNN_CLOSE_CORROBORATION.asOf&&previous.value===current.prior)});
 return {current,points,comparisons:[['전일 마감',current.prior],['1주 전',current.week],['1개월 전',current.month],['1년 전',current.year]]};
}
function cnnSentimentLabel(value){return value<25?'극단적 공포':value<45?'공포':value<=55?'중립':value<75?'탐욕':'극단적 탐욕';}
export function cnnTrackerCard(c){
 const {current,points,comparisons}=cnnTrackerView(),card=el('article','il-panel tracker-compact-card');
 card.dataset.trackerMetric='cnn_fear_greed';
 card.append(el('h3','','CNN 공포·탐욕 지수'),el('strong','tracker-big',num(current.value)+' 점 · '+cnnSentimentLabel(current.value)),
   el('small','muted',current.date+' · 트래커 확인값'));
 const gauge=el('div','tracker-gauge'),marker=el('span');marker.style.left=current.value+'%';gauge.append(marker);card.append(gauge);
 card.append(el('p','tracker-insight','— '+num(current.value-current.prior)+'점 · 전일 마감 대비'));
 const comp=el('div','tracker-inflation-values');
 for(const [label,value] of comparisons){const row=el('div','');row.append(el('small','',label),el('strong','',num(value)+' · '+cnnSentimentLabel(value)));comp.append(row);}
 card.append(comp,pointLine([{label:'CNN 공포·탐욕 지수',points}],{label:'CNN 공포·탐욕 지수 · 과거 공개 보도 참고 · 마지막 트래커 확인값',unit:'점',domain:[0,100],references:[{value:25,label:'극단 공포 25',color:'#ff899a'},{value:75,label:'극단 탐욕 75',color:'#fac47d'}],gapDays:4,compact:true}));
 card.append(el('small','muted','과거 공개 마감 보도 참고 · 마지막 점 트래커'));
 const d=details('관측값·출처 및 기준 상세');
 d.append(el('p','muted',current.source+' · '+current.date+' · 화면의 현재·전일·1주·1개월·1년 비교값을 우선합니다. 트래커 일별 원본 또는 자동 입수 경로 미대조: 과거 그래프는 CNN 공식 원표나 트래커 일별 내역으로 확정하지 않으며 공개 마감 보도만 참고합니다. 최신 트래커 확인값 이후 다른 출처의 값을 자동 승격하지 않습니다.'));
 d.append(el('small','muted','비교값 중 1주·1개월·1년 전은 화면의 표시값만 보존하며 확인되지 않은 날짜의 관측점으로 만들지 않습니다.'));
 const r=CNN_CLOSE_REFERENCE;
 d.append(el('p','muted','마감 2차 집계: '+r.points.map(x=>x.date+' '+num(x.value)).join(' · ')));addSource(d,r.source,r.url);
 addSource(d,CNN_CLOSE_CORROBORATION.source+' · 전일 마감 49 일치',CNN_CLOSE_CORROBORATION.url);
 const b=CNN_BENZINGA_HISTORY,older=details('과거 공개 마감 보도 · '+b.points.length+'개 관측 · '+b.points[0].date.slice(5)+'~'+b.points.at(-1).date.slice(5));
 older.append(el('small','muted','보고/2차 · 관측일과 보도일 · 원자료 표시 정밀도 유지 · 기존 '+b.comparison.otherEdition+'과 겹친 '+b.comparison.count+'개 중 정수 반올림 일치 '+b.comparison.sameRounded+'개 · 공식/트래커 이력 미대조'));
 for(const v of b.points)addSource(older,b.source+' · '+v.date+' 기준 '+v.value+'점 / '+v.published+' 보도'+(v.basis?' · '+v.basis:''),v.url);
 const excluded=b.excluded;older.append(el('small','muted',excluded.date+' · '+excluded.basis+' · '+excluded.published+' 보도'));addSource(older,b.source,excluded.url);d.append(older);
 const pending=CNN_PENDING_CLOSE,conflicts=details('동일 날짜 출처별 차이 · '+pending.asOf);
 conflicts.append(el('small','muted',pending.kind+' · 트래커 확인 49점 우선 · CNN 공식 최종 마감은 미대조'));
 for(const x of pending.sources)addSource(conflicts,x.source+' '+num(x.value)+'점 · '+x.basis,x.url);
 d.append(conflicts);
 if(c?.panel){const archive=details('기존 수집·복원 이력 및 갱신 상태');archive.append(c.panel);d.append(archive);}
 card.append(d);return card;
}
export function longCard(c,key,releases=[]){
 if(key==='sentiment'&&c.model.item.id==='cnn_fear_greed')return cnnTrackerCard(c);
 const m=c.model,h=m.history||m,item=m.item,ref=m.publicLong,card=el('article','il-panel tracker-compact-card');
 card.append(el('h3','',item.label));let rows=scalarRows(h),latest=h.view.latest,unit=h.unit,source=h.source||item.binding?.source,url=item.binding?.sourceUrl;
 if(key==='sentiment'&&item.id==='vix'&&item.binding?.route==='yvix'&&item.rows?.length){rows=item.rows;latest=rows.at(-1);source=item.binding.source;}
 if(key==='pe'&&m.longRows?.length){rows=m.longRows;latest=rows.at(-1);source=latest.source||source;url=latest.sourceUrl||url;}
 if(ref?.points?.length&&(!rows.length||item.id==='margin_debt')){rows=ref.points;latest=rows.at(-1);unit=ref.unit;source=ref.source;url=ref.url;}
 if(h.publicHistory&&h.publicSpec){source=h.publicSpec.source;url=h.publicSpec.url;}
 if(key==='sentiment')rows=recent(rows,120);
 const hostedRisk=PUBLIC_HOSTED_RISK[item.id];
 if(hostedRisk&&rows.length<(item.id==='vix'?60:200)&&['sentiment','credit'].includes(key)){
  // Cboe and ICE raw series are not publicly redistributed. Retain a single
  // publisher-hosted chart with the exact corresponding latest close.
  card.append(el('strong','tracker-big',num(hostedRisk.value)+' '+hostedRisk.unit),
   el('small','muted',hostedRisk.date+' · '+hostedRisk.kind),
   el('small','muted','직전 종가 대비 '+(item.id==='hy_spread'?signed((hostedRisk.value-hostedRisk.prior)*100,0)+' bp':signed(hostedRisk.value-hostedRisk.prior,2)+' pt')),
   hostedChartView(hostedRiskChart(hostedRisk)));
  const d=details('관측값·출처 및 기준 상세');addSource(d,hostedRisk.source,hostedRiskChart(hostedRisk).url);
  d.append(el('p','muted','해당 원출처 이력과 동일 대표값 · 다른 출처의 기존 관측은 상세 참고이며 결합하지 않음'),c.panel);card.append(d);return card;
 }

 if(key==='pe'&&item.id==='sp500_forward_pe'&&rows.length<24&&!item.rows?.length&&!m.longRows?.length){
  const url='https://www.federalreserve.gov/publications/2026-november-financial-stability-report-asset-valuations.htm#xfig1-4';
  const table='https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4';
  card.append(el('strong','tracker-big','19.0배'),el('small','muted','2026-10-28 · 월별 보고/추정'),hostedChartView({
   image:'https://www.federalreserve.gov/publications/images/FSR1126_F1.4.svg',url,label:'연준 FSR Figure 1.4 · S&P 500 12개월 선행 P/E',start:'1990-01',end:'2026-10',count:442
  }));
  const detail=details('관측값·출처 및 기준 상세');
  detail.append(el('p','muted','연준 2026년 11월 금융안정보고서 Figure 1.4 · LSEG I/B/E/S · 2026-10-28 18.976배 · 월말 관측(마지막 자료 기준일 제외) · 원본 도표 직접 표시. 원자료를 공개 저장하지 않습니다.'));
  addSource(detail,'연준 원문 접근성 표',table);detail.append(c.panel);card.append(detail);return card;
 }
 let reportPe=null;
 if(key==='pe'&&!item.rows?.length&&!m.longRows?.length&&['nasdaq100_forward_pe','sox_forward_pe'].includes(item.id)){
  // Same dashboard report edition only; no mixing with tracker/other publishers.
  const reports=(item.id==='nasdaq100_forward_pe'?NASDAQ_NTM:SOX_NTM).filter(r=>Number.isFinite(r.average));
  if(reports.length>rows.length){reportPe=reports;rows=reports.map(r=>({date:r.date,value:r.value,sourceUrl:r.url}));latest=rows.at(-1);unit='배';source='Nasdaq Global Markets Dashboard · NTM P/E 보고판';url=reports.at(-1).url;}
 }
 if(key==='pe'){
  if(item.id==='sp500_forward_pe'&&rows.length<2){
   const u=PUBLIC_GAP_REFS.sp500_forward_pe.url;
   rows=[['2016-11-30',16.95],['2018-12-31',14.39],['2020-03-31',13.92],['2020-12-31',22.46],['2022-10-31',15.80],['2025-12-31',21.89],['2026-09-30',19.31],['2026-10-28',18.98]].map(([date,value])=>({date,value,sourceUrl:u}));
   latest=rows.at(-1);unit='배';source='연준 FSR Fig.1.4 · 월말 공개 발췌';url=u;
   card.append(el('p','muted','공개 확인 표본 8점 · 월별 전체 원표 복원 전'));
  }
  if(item.id==='sox_forward_pe'&&!rows.length){rows=[{date:'2026-06-22',value:29.6},{date:'2026-12-07',value:13.2}];latest=rows.at(-1);source='Corgi · Bloomberg NTM 컨센서스 보도';url='https://corgiam.com/blog/chip-sell-off-lithography-ai-photonics';}
  rows=recent(rows,3653);
 }
 if(key==='credit'&&item.id==='hy_spread'&&rows.length<2){
  rows=[{date:'2026-12-24',value:3.53},{date:'2026-12-28',value:3.52}];latest=rows.at(-1);unit='%';source='ICE BofA US HY OAS · ALFRED/FRED 공개 보고';url='https://alfred.stlouisfed.org/release?rd=2026-12-25&rid=209';
 }
 if(key==='credit')rows=recent(rows,['m2','margin_debt'].includes(item.id)?1096:365);
 if(key==='buying'&&!rows.length&&trackerFlowSnapshot[item.id]){
  const r=trackerFlowSnapshot[item.id];
  card.append(el('strong','tracker-big',moneySpec(r.unit,true)?moneyLabel(r.value,moneySpec(r.unit,true),{signed:true}):signed(r.value,2)+' '+r.unit),el('p',r.value>0?'tracker-buy':'tracker-sell',r.note),el('small','muted',(moneySpec(r.unit,true)?.basis?moneySpec(r.unit,true).basis+' · ':'')+'기준 '+r.date+' · 형님 트래커 사용자 제공 화면 · 추정/보고 · 원행 미대조'));
  if(item.id==='institutional_buying'){
   const bar=el('div','tracker-flow-periods');for(const [label,value] of [['직전 주',46.4],['12/21~24',-5.9]]){const row=el('div','');row.append(el('small','',label),el('strong',value>0?'tracker-buy':'tracker-sell',flowSigned(value)+'억 달러'));const track=el('div','tracker-flow-track');const fill=el('span');fill.style.width=Math.abs(value)/46.4*50+'%';fill.style.left=(value>=0?50:50-Math.abs(value)/46.4*50)+'%';fill.style.background=value>=0?'#ff796f':'#79adff';track.append(fill);row.append(track);bar.append(row);}card.append(bar);
  }else if(!['retail_buying','pension_buying','algo_buying'].includes(item.id))card.append(el('small','muted','동일 기준 비교 이력 미확보 · 시계열 미산출'));
  flowComparison(card,item.id);panelDetail(card,c);return card;
 }
 if(key==='buying'&&!rows.length&&m.flowReferences?.length){
  const r=item.id==='institutional_buying'?m.flowReferences.find(r=>r.label.includes('펀드'))||m.flowReferences[0]:m.flowReferences[0];card.append(el('strong','tracker-big',(moneySpec(r.unit,true)?moneyLabel(r.value,moneySpec(r.unit,true),{signed:true}):signed(r.value,2)+' '+r.unit)),el('p',r.value>0?'tracker-buy':'tracker-sell',(item.id==='institutional_buying'?'기관 실제 매매 미확인 · 펀드 참고':r.value>0?'순매수 방향':r.value<0?'순매도 방향':'보합')+' · '+r.kind),el('p','muted',r.label+' · '+r.basis));addSource(card,r.source,r.url);card.append(el('small','muted','같은 기간·정의의 비교 이력 미확보'));flowComparison(card,item.id);panelDetail(card,c);return card;
 }
 if((!Number.isFinite(latest?.value))&&ref&&Number.isFinite(ref.value)){latest={date:ref.asOf,value:ref.value};unit=ref.unit;source=ref.source;url=ref.url;}
 const sentiment=key==='sentiment'?SENTIMENT_PUBLIC[item.id]:null;let separateSentiment=null;
 if(sentiment&&(!latest?.date||latest.date<sentiment.date)&&!releases.some(r=>r.id===item.id&&r.asOf===sentiment.date&&r.state==='revision')){
  const same=item.id==='vix'&&item.binding?.route==='yvix'||item.id==='fear_greed'&&/alternative\.me/i.test(source||'');
  if(same&&(!rows.some(r=>r.date===sentiment.date))){rows=(item.id==='fear_greed'?appendFngDisplayPoints(rows,releases):[...rows,{date:sentiment.date,value:sentiment.value}]).sort((a,b)=>a.date.localeCompare(b.date));latest=rows.at(-1);source=sentiment.source;url=sentiment.url;}
  else {separateSentiment=sentiment;card.append(el('small','muted','최근 공개값 · 아래 기존 이력과 출처·관측 기준 분리'));} 
  addSource(card,sentiment.source,sentiment.url);
 }
 const ndxReported=!reportPe&&key==='pe'&&item.id==='nasdaq100_forward_pe'&&!item.rows?.length&&!m.longRows?.length&&ref?.source===NDX_XTB_REPORT.publisher;
 const last=ndxReported?{value:NDX_XTB_REPORT.comparison.current,date:null}:key==='pe'&&rows.length?rows.at(-1):separateSentiment|| (Number.isFinite(latest?.value)?latest:rows.at(-1)),prev=rows.length>1?rows.at(-2):null;
 const money=moneySpec(unit,key==='buying',{id:item.id,value:last?.value});
 const headline=last?(money?moneyLabel(last.value,money):key==='pe'&&Number.isFinite(last.value)?last.value.toFixed(1)+'배':num(last.value)+' '+unit):ref?.display||'미확보';
 card.append(el('strong','tracker-big',headline),el('small','muted',(ndxReported?NDX_XTB_REPORT.publishedOn+' 보도 · 정확 관측 시각 미확인':last?.date||ref?.asOf||'기준일 미확인')+' · '+(reportPe?'보고/공개 보고판':separateSentiment?.kind||ref?.kind||h.tag||'보고/관측')));
 if(money?.basis)card.append(el('small','muted',money.basis.replace(/^\//,'')));
 const opts={label:item.label,unit,money,compact:true,gapDays:item.cadence==='일간'?7:item.cadence==='월간'?45:Infinity,reported:h.discrete||item.estimated};
 if(key==='sentiment'){
  if(item.id==='vix'){if(separateSentiment===sentiment&&Number.isFinite(sentiment?.prior))card.append(el('small','muted','전일 종가 대비 '+signed(sentiment.value-sentiment.prior,2)+' pt · 동일 Yahoo 공개값'));opts.references=[{value:20,label:'주의선 20',color:'#fac47d'},{value:30,label:'위험선 30',color:'#ff899a'}];card.append(el('p','tracker-insight',last?(last.value<20?'안정 구간':last.value<30?'주의 구간':'위험 구간')+' · 참고 기준':'심리 판단 대기'));}
  else{opts.domain=[0,100];opts.references=[{value:25,label:'극단 공포 25',color:'#ff899a'},{value:75,label:'극단 탐욕 75',color:'#fac47d'}];if(last){const gauge=el('div','tracker-gauge'),marker=el('span');marker.style.left=Math.min(100,Math.max(0,last.value))+'%';gauge.append(marker);card.append(el('p','tracker-insight',last.value<25?'극단적 공포':last.value<45?'공포':last.value<=55?'중립':last.value<75?'탐욕':'극단적 탐욕'),gauge);}}
  if(item.id==='fear_greed'&&separateSentiment===sentiment){
   card.append(el('small','muted','전일 공개값 대비 '+signed(sentiment.value-sentiment.prior,0)+'점 · 동일 Alternative.me'));
  }
  if(item.id==='fear_greed'&&last?.date===sentiment?.date&&last.value===sentiment.value){addSource(card,'Alternative.me 동일 일별 공개값 날짜 대조',sentiment.crosscheck);}
 }else if(key==='pe'){
  const fullMonthly=item.id==='sp500_forward_pe'&&rows.length>=120?rows.slice(-120):null;
  const avg=item.references?.find(r=>r.dynamic==='10y-average'&&Number.isFinite(r.value))||(fullMonthly?{value:fullMonthly.reduce((a,r)=>a+r.value,0)/120}:null);if(reportPe){const r=reportPe.at(-1);opts.reference=r.average;opts.referenceLabel=(item.id==='sox_forward_pe'?'5년':'10년')+' 평균 '+r.average.toFixed(1)+'배';card.append(el('small','muted',opts.referenceLabel+(item.id==='sox_forward_pe'?' · 8/17 이후 보고판 표시값 동일':'')+' · 일별 관측 아님'));}
  else if(avg){opts.reference=avg.value;opts.referenceLabel='10년 평균 '+avg.value.toFixed(1)+'배';card.append(el('p','tracker-insight','10년 평균 '+avg.value.toFixed(1)+'배 · '+(last?signed((last.value/avg.value-1)*100)+'%':'비교 미확보')));}else if(item.id==='sox_forward_pe'){opts.reference=21.1;opts.referenceLabel='Alger 보고 평균 21.1배';card.append(el('p','muted','10년 평균 참고 21.1배'));}
  else if(item.id==='nasdaq100_forward_pe'){opts.reference=24;opts.referenceLabel='트래커 제시 평균 24.0배';card.append(el('p','muted','10년 평균 참고 24.0배'));}
  else card.append(el('p','muted','10년 평균 동일 기준 미확보'));opts.reported=item.id!=='sp500_forward_pe';opts.gapDays=item.id==='sp500_forward_pe'?45:Infinity;if(item.id==='sp500_forward_pe'&&rows.length===8)opts.connect=false;
 }else if(key==='buying'){opts.bar=true;card.append(el('p',last?.value>0?'tracker-buy':'tracker-sell',last?(last.value>0?'매수 방향':last.value<0?'매도 방향':'보합')+' · '+(h.tag||'공표 기준'):'비교 이력 미확보'));}
 if(!ndxReported&&!separateSentiment&&prev&&last?.date===rows.at(-1)?.date)card.append(el('small','muted','직전 확인값 대비 '+(money?moneyChangeLabel(last.value-prev.value,money):signed(last.value-prev.value,key==='pe'?1:2)+' '+unit)));
 if(item.id==='fear_greed'&&h.publicHistory){addSource(card,h.publicSpec.source,h.publicSpec.url);}
 if(rows.length>=2&&!ndxReported)card.append(pointLine([{label:item.label,points:rows}],opts),el('small','muted',rows[0].date+' ~ '+rows.at(-1).date+' · '+rows.length+'개 관측'));
 else card.append(el('p','muted',ndxReported?'동일 기준 최신 관측일 미확인 · 추이 상세 참고':'동일 기준 비교 이력 '+(rows.length?'1점':'미확보')+' · 추이 미산출'));
 if(key==='credit'&&['cdx_ig','cdx_hy'].includes(item.id)){
  const x=CDX_NEW_REPORT,ig=item.id==='cdx_ig';
  const complete=cdxLatestPublic(item.id);
  if(ref?.asOf!==CDX_LATEST_PUBLIC.asOf){
   card.append(el('p','tracker-insight','12/29 완료 세션 공개 집계 · '+num(complete.value)+' '+complete.unit+' · 보고'),el('small','muted','기존 복원 이력과 별도 · '+(ig?'거래 스프레드 중앙값':'거래가격 중앙값 · 등가 스프레드 '+complete.equivalentSpread+'bp 환산 추정(정수 표시)')));
  }
  addSource(card,CDX_LATEST_PUBLIC.source+' · 완료 세션',CDX_LATEST_PUBLIC.url);
  addSource(card,'동일 제공자 홈 · 표시 정밀도 참고',CDX_LATEST_PUBLIC.crosscheck);

  card.append(el('p','tracker-insight','12/29 별도 공개 거래 집계 · '+(ig?num(x.ig)+'bp · '+x.igTrades+'건':num(x.hy)+' · '+x.hyTrades+'건 (단위 확인 대기)')),el('small','muted',x.date+' 관측 · '+x.maturity+' 만기 · '+(ig?'보고/참고 · 기존 시계열과 별도':x.note)));
  addSource(card,x.source,x.url);
  if(ig){const t=CDX_TERMINALFIN,d=details('다른 공개 거래 집계');d.append(el('p','muted',t.asOf+' · '+num(t.value)+'bp · '+t.trades+'건 · 전일 '+signed(t.dayChange,1)+'bp · 전주 '+signed(t.weekChange,1)+'bp · '+t.kind),el('small','muted','최근 '+t.rangeSessions+'거래일 범위 '+t.rangeLow+'~'+t.rangeHigh+'bp · 명목금액 가중 집계 · 다른 출처의 거래 중앙값과 표본·산식이 달라 공식 종가나 동일 이력으로 연결하지 않음'));addSource(d,t.source,t.url);addSource(d,'거래 집계 방법 (명목금액 가중)',t.methodUrl);card.append(d);}
  const h=CDX_MATTERFACT_HISTORY,m=ig?h.ig:h.hy,latest=m.series.at(-1),dHist=details('만기별 공개 거래 중앙값 · '+m.series.reduce((n,s)=>n+s.points.length,0)+'개 관측');
  dHist.append(el('p','tracker-insight','2031년 12월 만기 · '+num(latest.points[0].value)+' → '+num(latest.points.at(-1).value)+' '+m.unit+' · '+(ig?'스프레드 확대':'거래가격 하락')));
  dHist.append(pointLine(m.series.map((s,i)=>({label:s.maturity+' 만기',color:['#87aeff','#c2a0f4','#44d5ba'][i],points:s.points})),{label:'CDX 만기별 거래 중앙값',unit:m.unit,gapDays:14,compact:true,reported:true}),el('small','muted',h.published+' 공개 · '+h.kind+' · '+h.basis+' · 최신 12/29 집계와 병합하지 않음'));
  dHist.append(el('small','muted','2025년 11월 이후 만기별 공개 예시 중 2031년 6월·12월 만기는 정확한 날짜/값이 제공된 점만 표시하며 중간 관측을 생성하지 않음'));addSource(dHist,h.source,h.url);card.append(dHist);
  const l=CDX_LCH_REFERENCE,d=details('청산기관 정산가격 참고');d.append(el('p','muted',l.date+' 평가 · '+l.published+' 공개 · S47 V1 5Y · '+(ig?l.ig:l.hy)+' · '+l.kind+' · 원표 표시값, 시장 스프레드(bp)와 별도'));addSource(d,l.source,l.url);{const next=ig?CDX_LCH_IG_FOLLOWUP:CDX_LCH_HY_FOLLOWUP;d.append(el('p','muted',next.date+' 평가 · '+next.published+' 공개 · S47 V1 5Y · '+next.value+' · '+next.kind),el('small','muted',next.note));addSource(d,next.source,next.url);}const recent=CDX_LCH_DEC30;d.append(el('p','muted',recent.date+' 평가 · '+recent.published+' 공개 · S47 V1 5Y · '+(ig?recent.ig:recent.hy)+' · '+recent.kind),el('small','muted',recent.note));addSource(d,recent.source,recent.url);card.append(d);
 }
 if(key==='pe'){
  const detail=details('다른 공개 보고서·출처 및 비교 그래프');
  if(ndxReported&&rows.length>=2)detail.append(pointLine([{label:item.label,points:rows}],opts));addSource(detail,source,url);if(ref?.note)detail.append(el('small','muted',ref.note));
  if(item.id==='nasdaq100_forward_pe'){detail.append(el('small','muted','10년 평균 24.0배 · 사용자 제공 트래커 · 원출처 미대조'));ndxComparison(detail);}
  if(item.id==='sox_forward_pe'){detail.append(el('small','muted','10년 평균 21.1배 · Alger/FactSet · 2016.11~2026.11 · 공급자 차이로 대비율 미산출'));soxComparison(detail);}
  if(['nasdaq100_forward_pe','sox_forward_pe'].includes(item.id))bnpPeReference(detail,item.id);
  const ext=PE_EXTERNAL.find(r=>r.id===item.id);if(ext)addSource(detail,ext.source,ext.url);detail.append(c.panel);card.append(detail);return card;
 }
 if(!(item.id==='fear_greed'&&h.publicHistory))addSource(card,source,url);if(h.publicHistory&&h.publicSpec?.notice)card.append(el('small','muted',h.publicSpec.notice));if(ref?.note&&!h.publicHistory)card.append(el('small','muted',ref.note));if(key==='buying')flowComparison(card,item.id);panelDetail(card,c);return card;
}
function earningsCard(c,releases){
 const card=el('article','il-panel tracker-compact-card'),m=c.model;card.append(el('h3','',m.item.label));
 if(m.item.id==='sp500_growth_margin'){
 const actual=[[2016,9.7],[2017,10.1],[2018,11.4],[2019,10.9],[2020,9.9],[2021,12.5],[2022,11.8],[2023,11.5],[2024,12.2],[2025,13.1]];
 const point=(year,value,forecast=false)=>({date:year+'-12-31',value,forecast});
 const byYear=new Map([[2026,FACTSET_2026]]);
 const forecasts=annualForecasts(releases);
 for(const g of forecasts){if(!g.conflict)byYear.set(+g.target.slice(2),g.record);else byYear.delete(+g.target.slice(2));}
 const last=forecasts.at(-1),f=last.record,year=last.target.slice(2);
 if(last.conflict)card.append(el('strong','tracker-big',year+'년 전망 · 동일 발표일 값 충돌'),el('small','muted','확정 수치 표기 보류'));
 else card.append(el('strong','tracker-big',year+'년 전망 · 순이익률 '+num(f.netMargin)+'%'),el('p','tracker-insight','매출 성장률 '+signed(f.revenueGrowth)+'% · 이익 성장률 '+signed(f.earningsGrowth)+'%'),el('small','muted',f.published+' 발표 · 전망 추정'));
 const forecastPoints=field=>[...byYear].filter(([,r])=>Number.isFinite(r[field])).map(([y,r])=>point(y,r[field],true));
 card.append(pointLine([{label:'순이익률',color:'#44d5ba',points:[...actual.map(r=>point(...r)),...forecastPoints('netMargin')]},{label:'매출 성장률',color:'#87aeff',points:forecastPoints('revenueGrowth')},{label:'이익 성장률',color:'#ff796f',points:forecastPoints('earningsGrowth')}],{label:'연간 성장·마진',unit:'%',reference:0,referenceLabel:'0%',gapDays:550,compact:true}),el('small','muted','청록 순이익률 · 파랑 매출 성장률 · 빨강 이익 성장률 · 점선 전망 · 연도말은 대상연도 좌표'));
 addSource(card,'FactSet 최신 확인 전망',f.url);addSource(card,'FactSet 2026년 전망 · 12/14',FACTSET_2026.url);
 addSource(card,'FactSet 2026-12-18 과거 마진·매출 전망','https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf?mod=article_inline');
 }else{
 const ref=m.publicLong,annual=(year,value,forecast=false)=>({date:year+'-12-31',value,forecast});
 card.append(el('strong','tracker-big','2027년 전망 · EPS +24.1% · 매출 +21.3%'),el('p','muted','Chart in Motion 12/29 기준 · 자체 추정 · 순이익률 전망 미확보'),
 pointLine([{label:'EPS 성장률',color:'#ff796f',points:NDX_CY_ESTIMATE.earnings.map(r=>annual(...r,true))},{label:'매출 성장률',color:'#87aeff',points:NDX_CY_ESTIMATE.revenue.map(r=>annual(...r,true))}],{label:'CY2026 추정 및 CY2027 전망',unit:'%',compact:true}),
 el('small','muted','2026년 EPS +46.5% · 매출 +20.6% (미발표 4분기 추정 포함) · 2027년 대비'));
 addSource(card,NDX_CY_ESTIMATE.source,NDX_CY_ESTIMATE.url);
 card.append(el('h4','','회계연도 실제 이익 성장률 · 2016~2025'),pointLine([{label:'현재 구성사 합산 이익 성장률',color:'#ff796f',points:NDX_GROWTH.years.map(r=>annual(...r))}],{label:'ChartRow SEC 공시 합산 FY 성장률',unit:'%',reference:0,referenceLabel:'0%',compact:true}),el('small','muted','12/29 기준 · 현재 구성사 기준 합산, 과거 구성·회계연도·표본 수 차이 · 전망과 연결하지 않음'));
 addSource(card,NDX_GROWTH.source,NDX_GROWTH.url);
 const stored=(m.ndxMembers||[]).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date)).slice(-40);if(stored.length>=2){const series=[{label:'매출 전년비',color:'#87aeff',points:stored.filter(r=>Number.isFinite(r.value?.growth)).map(r=>({date:r.date,value:r.value.growth}))},{label:'순이익률',color:'#44d5ba',points:stored.filter(r=>Number.isFinite(r.value?.margin)).map(r=>({date:r.date,value:r.value.margin}))}];card.append(el('h4','','현재 구성사 공시 재집계 · 분기 실적'),pointLine(series,{label:'분기 매출 성장률 및 순이익률',unit:'%',compact:true,gapDays:110}),el('small','muted','기존 개인 보관 이력 · '+stored[0].date+' ~ '+stored.at(-1).date+' · 연간 전망과 별도'));}
 const q=NDX_Q3_REFERENCE;card.append(el('h4','','나스닥100 현재 구성사 공시 실적 참고'),el('p','tracker-insight','2026 Q3 · 순이익률 '+q.margin+'% · 매출 성장률 +'+q.revenue+'%'),el('small','muted',q.membershipAsOf+' 현재 구성 · 순이익률 '+q.marginSample+'/'+q.total+'사, 매출 '+q.revenueSample+'/'+q.total+'사 · 보고값 가공 · 연간 전망과 별도'));addSource(card,q.source,q.url);
 const official=NDX_QUARTER_REPORT,quarter=details('Nasdaq 공식 분기 보고 참고 · 2026년 4월~12월');quarter.append(el('p','tracker-insight','2025년 4분기 실적 · 매출 +'+official.salesGrowth+'% · EPS +'+official.epsGrowth+'% (전년비 보고)'),el('p','muted',official.ltmAsOf+' 기준 LTM 주당 매출 +'+official.ltmSalesPerShareGrowth+'% · EPS +'+official.ltmEpsGrowth+'% (전년비 보고)'),el('small','muted','보고서 순이익률 '+official.profitMarginReported+'% · 보고서 내 표제/주석 기준일 불일치로 날짜 좌표 확정 보류 · 연간 전망 또는 구성사 합산 데이터와 연결하지 않음'));addSource(quarter,official.source,official.url);
 const qIncome=NDX_NET_INCOME_Q_REPORT;
 const vintage=details('Nasdaq 공식 분기 순이익 성장률 · 2023 Q2~2026 Q1');
 vintage.append(pointLine([{label:'순이익 전년비',color:'#ff796f',points:qIncome.points}],{label:'Nasdaq-100 분기 순이익 성장률 · 2026-02 보고판',unit:'%',reference:0,referenceLabel:'0%',gapDays:110,compact:true}),
  el('small','muted','2026-02-11 기준 · 2026년 2월 보고 · 10개 과거 실적 및 2개 당시 추정(점선: 2025 Q4 +16%, 2026 Q1 +20%) · 원표의 정수 표시 · 연간 EPS·매출·순이익률과 다른 지표'),
  el('small','muted','2025 Q4 발표 진행 중: '+qIncome.reportingCompanies+'개사, 지수 비중 '+qIncome.reportedWeight+'% · 후속 보고값과 합치지 않음'));
 addSource(vintage,qIncome.source,qIncome.url);quarter.append(vintage);
 const second=NDX_Q2_OFFICIAL;
 quarter.append(el('h4','','2026년 7월 공식 분기 보고'),
  el('p','tracker-insight','2026년 1분기 실적 · 주당 매출 +'+second.salesPerShareGrowth+'% · EPS +'+second.epsGrowth+'% (전년비 보고)'),
  el('p','muted',second.asOf+' 기준 주당 매출 +'+second.salesPerShareYoY+'% · EPS +'+second.epsYoY+'% (전년비 보고)'),
  pointLine([{label:'공식 보고 수익성',points:[{date:second.priorQuarterEnd,value:second.priorMarginApprox},{date:second.asOf,value:second.profitMargin}]}],{label:'Nasdaq 분기 순이익률 보고',unit:'%',reported:true,compact:true}),
  el('small','muted','3/31 약 19% (7월 보고의 직전 분기 설명) → 6/30 '+second.profitMargin+'% (보고) · 연간 전망 및 구성사 합산과 별도'));
 addSource(quarter,second.source,second.url);
 quarter.append(el('h4','','2026년 2분기 · 실적 발표 진행에 따른 보고판 변화'));
 for(const r of NDX_Q2_EARNINGS_RELEASES){
  quarter.append(el('p','tracker-insight',(r.asOf||r.published+' 보도')+' · 이익 성장률 '+signed(r.growth,1)+'%'+(Number.isFinite(r.consensus)?' (예상 '+signed(r.consensus,1)+'%)':'')),el('small','muted',r.published+' 발표 · '+r.kind+' · '+r.basis));addSource(quarter,r.source,r.url);
 }
 quarter.append(el('h4','','2026년 3분기 · 실적 발표 진행에 따른 보고판 변화'));
 const pre=NDX_Q3_PRESEASON;quarter.append(el('p','tracker-insight',pre.published+' 발표 전 EPS 성장률 약 +'+pre.epsGrowthApprox+'%'),el('small','muted',pre.kind+' · 컨센서스 기준일 미확인'));addSource(quarter,pre.source,pre.url);
 for(const r of NDX_Q3_OFFICIAL_REPORTS){
  quarter.append(el('p','tracker-insight',r.asOf+' · EPS +'+r.epsGrowth+'% (예상 +'+r.epsConsensus+'%)'+(Number.isFinite(r.revenueGrowth)?' · 매출 +'+r.revenueGrowth+'% (예상 +'+r.revenueConsensus+'%)':'')),
   el('small','muted',r.published+' 발표 · '+r.kind+(r.reportingCompanies?' · '+r.reportingCompanies+'개사 발표, 비중 약 '+r.reportedWeightApprox+'% · 동일 보고판 매출 성장률 미제시':'')));
  addSource(quarter,r.source,r.url);
 }
 const breadth=NDX_Q3_BREADTH;quarter.append(el('small','muted',breadth.published+' 별도 Nasdaq 보고 · 3분기 이익 성장률 +'+breadth.earningsGrowth+'% · 15% 이상 성장 '+breadth.consecutiveQuarters15Plus+'분기 연속 · 적자 구성사 비율 '+breadth.lossMakingShare+'% · 정확한 집계 기준일 미확인 · 순이익률 아님'));addSource(quarter,breadth.source,breadth.url);quarter.append(el('small','muted','같은 3분기 전년비 보고 · 발표 진행도와 집계 방식 차이 · 연간 전망·순이익률에 연결하지 않음'));card.append(quarter);
 const extra=details('다른 전망 참고 및 제한');extra.append(el('p','muted','트래커 12/30 이익 +30.3% (ChartRow 인용, 공개 페이지에서 전망 원수치 미확인) · 순이익률/매출의 동일 장기 연간 관측점 미확보'));const consensus=NDX_STERLING_EPS;
 extra.append(el('p','tracker-insight','별도 연간 EPS 컨센서스 · '+consensus.points.map(r=>r.year+'년 '+(!r.estimate?'실적':r.year===2026?'추정':'전망')+' '+signed(r.value,0)+'%').join(' · ')),el('small','muted',consensus.asOf+' 기준 · '+consensus.published+' 보고 · Chart in Motion 및 ChartRow와 별도 · 매출·순이익률 전망 아님'));addSource(extra,consensus.source,consensus.url);const next=NDX_NTM_EARNINGS_FORECAST;extra.append(el('p','tracker-insight','향후 12개월 이익 성장률 추정 +'+next.value+'% · 과거 10년 평균 '+next.priorTenYearAverage+'%'),el('small','muted',next.published+' 보도 · 정확한 컨센서스 시점 미확인 · CY2027 전망과 별도'));addSource(extra,next.source,next.url);const prior=NDX_KRUNGSRI_EPS;extra.append(el('p','tracker-insight','이전 연간 EPS 전망 · '+prior.points.map(r=>r.year+'년 '+signed(r.value,2)+'%').join(' · ')),el('small','muted',prior.asOf+' 기준 · '+prior.publishedMonth+' 보고 · '+prior.kind+' · '+prior.basis+' · 최신 전망/매출/순이익률 아님'));addSource(extra,prior.source,prior.url);if(ref)addSource(extra,ref.source,ref.url);card.append(extra);
 }
 panelDetail(card,c);return card;
}
export function mountTrackerLayout(root,chartRows,period,{briefHtml,comparisonHtml,contractHtml,inventoryMain,inventoryHtml,bandsHtml,basisHtml,fedHtml,releases=[]}){
 const dash=makeDashboard(root),byId=new Map(chartRows.map(c=>[c.model.item.id,c]));
 for(const {key,ids} of TRACKER_LAYOUT){
  const target=grid(key);target.replaceChildren();if(key==='chip-prices'){
   const marketEnd=byId.get('nasdaq100')?.model.view.latest?.date;
   const displayPrices=period=>chipPriceViews(period,releases,marketEnd);
   const selectedHBM=displayPrices(period).find(p=>p.id==='hbm_price');
   // Other chip cards retain their previously approved short-period fallback.
   for(const price of displayPrices(['1d','1w','1m'].includes(period)?'6m':period).map(p=>p.id==='hbm_price'?selectedHBM:p)){
    const card=chipPriceCard(price),primaryCount=card.children.length;
    if(price.id==='gpu_price'){
     const monthly=gpuDisplayMonths(byId.get(price.id)?.model.gpuMonthly||[]);
     card.append(el('small','muted','12/30 보도 재확인 · 12/25 표본 유지'),el('h4','','종료월 호가 요약 · 일별 호가와 별도'));
     if(monthly.length>=2){card.append(pointLine([{label:'종료월 호가 요약',points:monthly}],{label:'GPU Poet 월별 호가 추정',unit:'USD/카드',reported:true,gapDays:45,compact:true}),el('small','muted',monthly[0].date.slice(0,7)+' ~ '+monthly.at(-1).date.slice(0,7)+' · '+monthly.length+'개월 · 기간 종료일 좌표 · 일별 시세·체결가 아님'));addSource(card,'GPU Poet · 월별 공개 호가',monthly.at(-1).sourceUrl);}
     else card.append(el('small','muted','종료월 동일 규격 이력 자동 복원 대기 · 일별 호가로 대체하지 않음'));
     const g=GPU_PUBLIC_MTD;card.append(el('p','tracker-insight','12월 중간 집계 $'+num(g.value)+' · $'+num(g.low)+'~'+num(g.high)),el('small','muted',g.checked+' 확인 · 정확 집계 종료일 미공개 · 일별 최저 3개 매물 평균 (추정) · 완료월/체결가 아님'));addSource(card,'GPU Poet · 12월 공개 호가',g.url);
     const offer=GPU_RETAIL_OFFER_REFERENCE,offerDetail=details('별도 판매처 호가 · '+offer.asOf);
     offerDetail.append(el('p','muted','eBay 중고 $'+num(offer.ebayUsed)+' · Amazon 신품 $'+num(offer.amazonNew)+' · '+offer.updatedAt+' · '+offer.kind),
      el('small','muted','12/25 eBay 최저 호가 $'+num(offer.priorEbay)+'와 같음 · 당시 상태 미확인 · 배송·세금 제외 · Amazon은 현재 호가만 확인 · 실제 체결·기존 매물 평균과 별도'));
     addSource(offerDetail,offer.source,offer.url);
     const direct=GPU_DIRECT_OFFER;offerDetail.append(el('p','tracker-insight',direct.sku+' 단일 판매처 호가 $'+num(direct.value,2)),el('small','muted',direct.asOf+' 판매처 안내 기준 · '+direct.kind+' · '+direct.mpn+' · 제품 상태 및 체결 미확인 · 기존 호가 평균과 별도'));addSource(offerDetail,direct.source+' · 상품 페이지',direct.url);addSource(offerDetail,direct.asOf+' 가격 안내',direct.datedSource);card.append(offerDetail);
     const trade=GPU_EXECUTED_ROLLING,last=trade.points.at(-1),tradeDetail=details('중고 체결가격 참고 · $'+num(last.value)+' · '+last.date);
     tradeDetail.append(el('p','tracker-insight',trade.sku+' · '+trade.kind+' · 최근 '+last.sample+'건 · 공개 관측 '+trade.points.length+'개'),
      pointLine([{label:trade.kind,points:trade.points}],{label:'공개 이동 집계 관측점',unit:trade.unit,connect:false,compact:true}),
      el('small','muted',trade.method+' · 호가 및 일별 체결가와 별도'));
     for(const r of trade.points){addSource(tradeDetail,r.date+' · $'+num(r.value)+' · '+r.sample+'건 · '+r.source+(r.published?' · '+r.published+' 보도':'')+(r.basis?' · '+r.basis:''),r.url);if(r.corroboration)addSource(tradeDetail,r.corroboration.published+' 재인용 · '+r.corroboration.basis+' · '+r.corroboration.through+'까지 체결',r.corroboration.url);}
     const ask=trade.askComparison;tradeDetail.append(el('small','muted',ask.asOf+' 호가 $'+num(ask.value)+' · 이동 체결 중앙값 $'+num(ask.executedMedian)+' · '+ask.published+' 보도 · '+ask.basis),el('small','muted',ask.later.asOf+' 원표 호가 $'+num(ask.later.value)+' · '+ask.later.sample+'개 매물 · 집계 표본 차이 가능, 일별 체결 그래프에 추가하지 않음'));addSource(tradeDetail,ask.source,ask.url);addSource(tradeDetail,ask.later.source,ask.later.url);
     tradeDetail.append(el('small','muted',GPU_EXECUTION_LINK.note));card.append(tradeDetail);
     const sold=GPU_SOLD_SAMPLE_MONTHS,soldDetail=details('중고 거래 보고 표본 · '+sold.sample+'건');
     soldDetail.append(el('p','tracker-insight','최근 보고 거래 $'+num(sold.latest.value)+' · '+sold.latest.date+' · 1건'),
      pointLine([{label:'월별 공개 표본 중앙값',points:sold.points}],{label:'보고 거래 표본의 월별 중앙값 (월 마지막 확인 거래일 좌표)',unit:sold.unit,connect:false,compact:true,reported:true}),
      el('p','muted',sold.points.map(p=>p.month.slice(5)+'월 '+p.sample+'건').join(' · ')+' · '+sold.kind),
      el('small','muted',sold.first+'~'+sold.last+' · '+sold.checked+' 확인 · 월 마지막 확인 거래일에 중앙값 표시 · '+sold.latest.condition+' · '+sold.note));
     addSource(soldDetail,sold.source,sold.url);addSource(soldDetail,'GPU Sold · 방법 및 인용 기준',sold.methodUrl);addSource(soldDetail,'ComputeRFQ · 동일 원출처 재인용',sold.crosscheckUrl);
     const batch=GPU_BUYSELLRAM_SAMPLE;soldDetail.append(el('p','muted','별도 조사 · H100 PCIe $'+num(batch.value)+' · '+batch.sample+'건 중앙값'),el('small','muted',batch.first+'~'+batch.last+' · '+batch.asOf+' 자료 기준 · '+batch.kind+' · '+batch.note));addSource(soldDetail,batch.source,batch.url);card.append(soldDetail);

    }else if(price.id==='hbm_price'){
     card.append(el('h4','','별도 HBM3E Gb 가격 범위 (보고·추정)'),pointLine([{label:'하단',points:HBM_GB_REPORTS.map(r=>({date:r.date,value:r.low}))},{label:'상단',points:HBM_GB_REPORTS.map(r=>({date:r.date,value:r.high}))}],{label:'보도일별 USD/Gb 범위',unit:'USD/Gb',connect:false,compact:true}),el('small','muted','2026-07-12 $1.5~1.6 / 10-26 $1.5~2.5 · 규격·계약조건 미확인, 스택 가격과 분리'));
     for(const r of HBM_GB_REPORTS)addSource(card,r.source,r.url);card.append(el('small','muted',HBM_PUBLIC_LIMIT.note));addSource(card,HBM_PUBLIC_LIMIT.source,HBM_PUBLIC_LIMIT.url);
     const method=details('HBM 공개 가격 이력 한계');const range=HBM_LTA_RANGE_REFERENCE;method.append(el('p','tracker-insight','계약가격 보도 범위 $'+num(range.low)+'~$'+num(range.high)+' / 36GB 스택'),el('small','muted',range.published+' 원 보도 · 계약 기준일 미확인 · '+range.kind+' · '+range.basis));addSource(method,range.source,range.url);addSource(method,range.originalSource,range.originalURL);const spot=HBM_SPOT_REPORT;method.append(el('p','tracker-insight','별도 현물 보도 $'+num(spot.value)+' / 36GB 스택'),el('small','muted',spot.published+' 보도 · '+spot.kind+' · '+spot.basis));addSource(method,spot.source,spot.url);addSource(method,spot.corroboration.source+' '+spot.corroboration.published,spot.corroboration.url);method.append(el('small','muted',HBM_PUBLIC_METHOD.published+' 보고 · '+HBM_PUBLIC_METHOD.note));addSource(method,HBM_PUBLIC_METHOD.source,HBM_PUBLIC_METHOD.url);method.append(el('small','muted',HBM_PUBLIC_DEC26.published+' · '+HBM_PUBLIC_DEC26.note));addSource(method,HBM_PUBLIC_DEC26.source,HBM_PUBLIC_DEC26.url);method.append(el('small','muted',HBM_PUBLIC_METHOD.excludedNote));addSource(method,'MemoryIndex · 공개 차트 방법',HBM_PUBLIC_METHOD.excludedURL);
     const h4=HBM4_CUSTOMER_PRICE_REFERENCE;method.append(el('p','tracker-insight','HBM4 · 고객별 보도 참고 (USD/GB)'),el('p','muted',h4.rows.map(r=>r.buyer+' $'+num(r.perGB)).join(' · ')),el('small','muted',h4.published+' 보도 · '+h4.kind+' · '+h4.basis));addSource(method,h4.source,h4.url);
     const fubon=h4.independent;method.append(el('small','muted',fubon.published+' 별도 전망 · NVIDIA $'+fubon.nvidia.join('~')+'/GB · 기타 $'+fubon.others.join('~')+'/GB'));addSource(method,fubon.source,fubon.url);
     const prior=HBM4_PRIOR_CONTRACT_REPORT;method.append(el('p','muted',prior.published+' 보도 · '+prior.supplyYear+'년 공급 '+prior.sku+' 약 $'+num(prior.value)+'/스택 · '+prior.kind+' · '+prior.basis));addSource(method,prior.source,prior.url);
     const confirm=prior.corroboration;method.append(el('small','muted',confirm.published+' 후속 요약 · 약 $'+num(confirm.value)+'/제품 · '+confirm.note));addSource(method,confirm.source,confirm.url);
     const lot=HBM4_INITIAL_LOT_REPORT;method.append(el('p','muted',lot.published+' 초도 물량 약 $'+num(lot.value)+' · '+lot.kind),el('small','muted',lot.note));addSource(method,lot.source,lot.url);
     const yr=HBM4_ANNUAL_PRICE_REFERENCE,road=HBM_TF_ROADSHOW_REFERENCE,mu=MICRON_HBM_CONTRACT_DIRECTION;
     method.append(el('p','tracker-insight','2027년 HBM 가격 전망 · 실제 계약가격과 별도'),el('p','muted',yr.sku+' · 2026 약 $'+num(yr.current.value)+' (추정) → 2027 약 $'+num(yr.forecast.value)+' (전망) / 스택'),el('small','muted',yr.published+' · '+yr.kind+' · '+yr.note));addSource(method,yr.source,yr.url);
     method.append(el('p','muted','혼합 ASP $'+num(road.blended.estimate2026)+' → $'+road.blended.forecast2027.toFixed(2)+'/Gb · HBM4 2027 $'+num(road.hbm4.forecast2027Low)+'~'+num(road.hbm4.forecast2027High)+'/Gb 전망'),el('small','muted',road.published+' · '+road.kind+' · HBM4 2026 $'+num(road.hbm4.estimate2026Lower)+'/Gb 이상 · HBM4E 초기 제시가 $'+num(road.hbm4e.initialQuoteLower)+'/Gb 이상 · '+road.note));addSource(method,road.source,road.url);addSource(method,'TrendForce 로드쇼 행사',road.eventUrl);addSource(method,road.corroboration.source,road.corroboration.url);addSource(method,road.prior.source,road.prior.url);
     method.append(el('p','muted',mu.published+' Micron · '+mu.direction),el('small','muted',mu.kind+' · '+mu.note));addSource(method,mu.source,mu.url);addSource(method,'Micron CEO Q&A · 전사',mu.callUrl);addSource(method,'Micron CEO Q&A · 추가 물량',mu.premiumUrl);card.append(method);
    }
    if(card.children.length>primaryCount){const supplemental=details('추가 가격 자료 및 비교 그래프');for(const node of [...card.children].slice(primaryCount))supplemental.append(node);card.append(supplemental);}
    target.append(card);
   }
  }else if(key==='inflation'){
   for(const [name,...pair] of INFLATION_PAIRS)target.append(inflationCard(name,pair,byId));
  }else for(const id of ids){const c=byId.get(id);if(c){target.append(key==='earnings'?earningsCard(c,releases):['sentiment','pe','credit','buying'].includes(key)?longCard(c,key,releases):c.panel);}}
  if(['sentiment','pe','credit','buying','earnings'].includes(key))for(const card of target.children){const links=[...card.children].filter(n=>n.tagName==='A'&&n.textContent.startsWith('출처:'));if(links.length){const evidence=details('출처 상세');evidence.append(...links);card.append(evidence);}}
 }
 let chipDetails=$('tracker-chip-alternatives');
 if(!chipDetails){chipDetails=details('보조 지수 및 기존 보관 가격 자료');chipDetails.id='tracker-chip-alternatives';section('chip-prices').append(chipDetails);}
 chipDetails.replaceChildren(el('summary','','보조 지수 및 기존 보관 가격 자료'),...TRACKER_LAYOUT.find(x=>x.key==='chip-prices').ids.map(id=>byId.get(id)?.panel).filter(Boolean));
 const buying=section('buying');let extraBuying=$('tracker-buying-supplement');
 if(!extraBuying){extraBuying=details('비트코인 ETF 자금흐름 · 관련 보조 지표');extraBuying.id='tracker-buying-supplement';buying.append(extraBuying);}
 extraBuying.replaceChildren(el('summary','','비트코인 ETF 자금흐름 · 관련 보조 지표'),...BUYING_SUPPLEMENT_IDS.map(id=>byId.get(id)?.panel).filter(Boolean));
 grid('aux').replaceChildren(...AUXILIARY_IDS.map(id=>byId.get(id)?.panel).filter(Boolean));grid('aux').hidden=!AUXILIARY_IDS.length;
 const summary=$('tracker-lead-summary');summary.innerHTML=briefHtml;
 if(comparisonHtml){const comparison=details('두 지수 기간 비교 · 저점 이후 변화');comparison.id='tracker-comparison';const comparisonBody=el('div','tracker-brief-content');comparisonBody.innerHTML=comparisonHtml;comparison.append(comparisonBody);summary.append(comparison);}else{const detail=summary.querySelector('.summary-evidence');if(detail)detail.id='tracker-comparison';}
 $('tracker-lead-fed').innerHTML=fedHtml;
 const chip=$('tracker-lead-contracts');chip.innerHTML=contractHtml;
 // Keep chart and principal inventory view visible; supplementary detail is expandable.
 const inv=el('div','tracker-inventory tracker-brief-content');inv.id='tracker-inventory';inv.innerHTML=inventoryMain;
 const inventoryDetails=details('재고 자료 상세 · 모집단별 참고 및 출처');inventoryDetails.id='tracker-inventory-detail';const inventoryBody=el('div','tracker-brief-content');inventoryBody.innerHTML=inventoryHtml;inventoryDetails.append(inventoryBody);
 const wip=MEMORY_WIP_REPORT,wipBlock=el('div','tracker-brief-content');
 wipBlock.append(el('h4','','공급사 재공품 장부가액'),el('small','muted',wip.asOf+' 분기말 · '+wip.published+' 보도 · '+wip.kind+' · '+wip.basis));
 for(const r of wip.rows)wipBlock.append(el('p','tracker-insight',r.name+' · 재공품 '+num(r.wip)+'조원 (+'+r.wipChange+'%)'+(Number.isFinite(r.total)?' · 부문 총재고 '+num(r.total)+'조원 (+'+r.totalChange+'%)':'')));
 addSource(wipBlock,wip.source,wip.url);inventoryDetails.append(wipBlock);
 const oem=PC_OEM_INVENTORY,oemBlock=el('div','tracker-brief-content');
 oemBlock.append(el('h4','','하류 PC OEM 재고 · '+oem.quarter),el('p','tracker-insight','3사 '+num(oem.total)+'십억 TWD · 전년 대비 약 +'+oem.totalYoYApprox+'%'),el('small','muted',oem.asOf+' 분기말 · '+oem.published+' 보도 · '+oem.kind+' · 연결 장부가액, 공급사별 DRAM/NAND 물량과 별도'));
 for(const r of oem.rows)oemBlock.append(el('p','muted',r.name+' '+num(r.value)+'십억 TWD · 전년 대비 +'+num(r.yoy)+'% · '+r.basis+' '+(r.priorDays===null?'':r.priorDays+' → ')+(r.approxDays?'약 ':'')+r.days+'일'));
 addSource(oemBlock,oem.source,oem.url);inventoryDetails.append(oemBlock);inv.append(inventoryDetails);chip.append(inv);
 const d=details('분기별 추가 가격 범위 · 출처와 기준');d.id='tracker-contract-basis';const content=el('div','tracker-brief-content');content.innerHTML=bandsHtml+basisHtml;d.append(content);chip.append(d);
 root.hidden=true;$('mb-screen').hidden=true;$('mb-nav').hidden=true;$('mb-back').hidden=true;$('mb-tabs').hidden=true;$('indicatorPeriod').hidden=false;
 function go(key){
  const alias={home:'tracker-summary',market:'tracker-comparison',low:'tracker-comparison',close:'tracker-summary',fed:'tracker-fed',hbm:'indicator-hbm_price',chips:'tracker-contracts',inventory:'tracker-inventory',bands:'tracker-contract-basis',basis:'tracker-contract-basis',all:'tracker-indices',more:'tracker-aux',settings:'il-admin','il-brief':'tracker-summary'};
  const chipKey=key==='hbm'?'hbm_price':key.startsWith('id:')?key.slice(3):key.startsWith('indicator-')?key.slice(10):'';
  const target=$('tracker-price-'+chipKey)||$(key.startsWith('id:')?'indicator-'+key.slice(3):alias[key]||key);if(!target)return;
  for(let n=target;n&&n!==dash;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;
  if(target.tagName==='DETAILS')target.open=true;target.scrollIntoView({block:'start'});
 }
 dash.onclick=e=>{const b=e.target.closest('button[data-page]');if(b){go(b.dataset.page);return;}
  const a=e.target.closest('a[href^="#indicator-"]');if(a){e.preventDefault();go(a.getAttribute('href').slice(1));}
 };
 $('mb-screen').onTrackerNavigate=go;
}
export function trackerJump(node){
 const key=node.dataset.indicatorId;
 $('mb-screen')?.onTrackerNavigate?.(key?'id:'+key:node.id);
}

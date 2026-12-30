import {TRACKER_LAYOUT,INFLATION_PAIRS,AUXILIARY_IDS,BUYING_SUPPLEMENT_IDS} from '../market/phase15-tracker-layout.mjs';
import {MEMORY_SPOT} from '../market/phase15-memory-spot-reference.mjs';
import {HBM_INDEX,ltaSeries} from '../market/phase15-hbm-freshness.mjs';
import {calendarStart,validDay} from '../market/phase15-model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const ns='http://www.w3.org/2000/svg';
const num=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'—';
function pointLine(series,{label,unit,reference=null,connect=true,reported=false,compact=false,direction=null}={}){
 const wrap=el('div','tracker-series');
 const valid=series.map(s=>({...s,points:s.points.filter(p=>/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&Number.isFinite(p.value))}));
 const all=valid.flatMap(s=>s.points);
 if(!all.length){wrap.append(el('p','muted','선택 기간에 확인된 관측값 없음'));return wrap;}
 const W=420,H=compact?126:152,L=42,R=12,T=10,B=26,days=[...new Set(all.map(p=>p.date))].sort(),from=Date.parse(days[0]),to=Date.parse(days.at(-1));
 const vs=all.map(p=>p.value);if(Number.isFinite(reference))vs.push(reference);
 const lo=Math.min(...vs),hi=Math.max(...vs),pad=(hi-lo)*.08||Math.max(Math.abs(lo)*.03,.1),min=lo-pad,max=hi+pad;
 const x=d=>from===to?(L+W-R)/2:L+(Date.parse(d)-from)/(to-from)*(W-L-R),y=v=>T+(max-v)/(max-min)*(H-T-B);
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label',label+' · '+unit+' · '+days[0]+'~'+days.at(-1));
 const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;svg.append(n);};
 for(let i=0;i<4;i++){const v=min+(max-min)*i/3,yy=y(v);add('line',{x1:L,x2:W-R,y1:yy,y2:yy,stroke:'#344660'});add('text',{x:L-5,y:yy+4,'text-anchor':'end',fill:'#aabdd1','font-size':12},v.toLocaleString('ko-KR',{maximumFractionDigits:Math.abs(hi-lo)<1?3:Math.abs(hi-lo)<10?1:0}));}
 if(Number.isFinite(reference))add('line',{x1:L,x2:W-R,y1:y(reference),y2:y(reference),stroke:'#fac47d','stroke-dasharray':'4 4'});
 valid.forEach((s,i)=>{const color=direction<0?'#ff899a':direction>0?'#58e4c0':['#58e4c0','#87aeff'][i%2];let prev=null;
  for(const p of s.points){if(connect&&prev&&!p.breakBefore)add('line',{x1:x(prev.date),y1:y(prev.value),x2:x(p.date),y2:y(p.value),stroke:color,'stroke-width':2,...(reported?{'stroke-dasharray':'5 3'}:{})});
   add('circle',{cx:x(p.date),cy:y(p.value),r:2.8,fill:color});prev=p;}
  const last=s.points.at(-1);if(!compact)wrap.append(el('p','muted',s.label+' · '+(last?num(last.value)+' '+unit+' · '+last.date:'관측 없음')+(s.source?' · '+s.source:'')));
 });
 const ticks=[days[0]];
 if(days.length>1){for(let i=1;i<4;i++){const target=from+(to-from)*i/4;const d=days.reduce((a,b)=>Math.abs(Date.parse(b)-target)<Math.abs(Date.parse(a)-target)?b:a);if(!ticks.includes(d)&&x(d)-x(ticks.at(-1))>64&&x(days.at(-1))-x(d)>64)ticks.push(d);}ticks.push(days.at(-1));}
 const sameYear=days[0].slice(0,4)===days.at(-1).slice(0,4);
 ticks.forEach((d,i)=>add('text',{x:x(d),y:H-7,'text-anchor':i===0?'start':i===ticks.length-1?'end':'middle',fill:'#bccbe0','font-size':12},sameYear?d.slice(5):d.slice(0,7)));
 wrap.prepend(svg);if(Number.isFinite(reference))wrap.append(el('p','muted','점선: '+num(reference)+' '+unit+' 참고선'));return wrap;
}
function details(label){const d=el('details','tracker-details');d.append(el('summary','',label));return d;}
function section(key){return $('tracker-'+key);}
function grid(key){return $('tracker-grid-'+key);}
function makeDashboard(root){
 let d=$('tracker-dashboard');if(d)return d;
 d=el('div','tracker-dashboard');d.id='tracker-dashboard';root.before(d);
 const accountStatus=$('accountHistoryStatus'),retry=$('accountHistoryRetry');
 if(accountStatus&&retry){
  const status=el('div','tracker-restore-strip');status.append(accountStatus,retry);d.append(status);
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
  if(key==='fed'){grid(key).before(d);}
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
const DRAM_CHECK='https://www.ebee.com/blog/ddr5-spot-prices-below-50-dram-contract-talks-dec-24-2026/';
const NAND_REPORTS=[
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
export function chipPriceViews(period,releases=[]){
 const dram=spot('dram_price','DDR5 16Gb (2Gx8) 4800/5600'),nand=spot('nand_price','512Gb TLC wafer');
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
  {id:'dram_price',title:'DRAM 가격',spec:'DDR5 16Gb (2Gx8) 4800/5600 현물 평균',unit:'USD/칩',kind:'보고',digits:2,reportedChange:dram.change,basis:'세션 대비',source:'TrendForce / DRAMeXchange',url:'https://www.trendforce.com/price/dram/module_spot',
   points:[p('2026-10-30',61.5,DRAM_HISTORY),p('2026-12-01',59.433,DRAM_HISTORY),p('2026-12-16',52.5,DRAM_CHECK),p('2026-12-21',50.833,DRAM_HISTORY),p('2026-12-22',50.167,DRAM_CHECK),p('2026-12-23',49.5,DRAM_CHECK),p('2026-12-24',49.167,DRAM_HISTORY),p('2026-12-28',49.167,DRAM_HISTORY),p(dram.date,dram.value,MEMORY_SPOT.url)],
   note:'동일 규격의 공개 세션 평균 · 12/29 18:10 GMT+8 · 일간 원표 전체가 아닌 확인 표본'},
  {id:'nand_price',title:'NAND 가격',spec:'512Gb TLC 웨이퍼 현물 평균',unit:'USD/wafer 게시 단가',kind:'보고',digits:3,reportedChange:nand.change,basis:'전주 대비',source:'TrendForce / DRAMeXchange',url:'https://www.trendforce.com.tw/price/flash/wafer_spot',
   points:[...NAND_REPORTS.map(([d,v,u])=>p(d,v,u)),p(nand.date,nand.value,'https://www.trendforce.com.tw/price/flash/wafer_spot')],note:'주간 공개 호가 표본 · 12/21 14:40 GMT+8 · 칩 및 SSD 계약가격 제외'},
  {id:'hbm_price',title:'HBM 가격',spec:'HBM3E 36GB 12-Hi 스택 계약가격(LTA)',unit:'USD/스택',kind:'추정',digits:0,source:'VLSI Korea Market · 언론 보도',url:HBM_INDEX,
   points:[...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date)),basis:'직전 확인 보도 대비',note:'보도일 기준 계약가격 수준 추정 · 거래 상대 및 조건이 다를 수 있음 · 실측 계약일 미확인'+(conflicts.size?' · 동일 날짜 충돌 제외':'')},
  {id:'gpu_price',title:'GPU 가격',spec:'NVIDIA H100 PCIe 80GB 카드 매물 평균',unit:'USD/카드',kind:'추정',digits:0,source:'Aliteq / GPU Poet',url:GPU_REPORT,
   points:[p('2026-12-22',39247,GPU_REPORT),p('2026-12-29',47811,GPU_REPORT)],basis:'전주 보도 호가 대비',note:'eBay 매물 3건 평균 · 12/22는 12/29 기사상 1주 전 · 12/25 보관 표본과 동일한 12/29 재확인값(독립 관측으로 중복 계산하지 않음) · 체결가 아님'}
 ];
 return data.map(s=>{
  const latest=s.points.at(-1),prev=s.points.at(-2),start=calendarStart(latest.date,period);
  const selected=s.points.filter(r=>r.date>=start),fallback=selected.length<2;
  const shown=fallback?s.points.slice(-Math.min(5,s.points.length)):selected;
  const delta=s.reportedChange??(prev?(latest.value/prev.value-1)*100:null);
  return {...s,latest,shown,fallback,delta,windowStart:start,windowCount:selected.length};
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
 card.append(pointLine([{label:s.title,points:s.shown}],{label:s.spec,unit:s.unit,reported:s.kind==='추정',compact:true,direction:s.delta}));
 const range=s.shown[0]?.date+' ~ '+s.latest.date;
 card.append(el('p','muted',(s.fallback?'선택 기간 '+s.windowCount+'점 · 최근 확인 이력 표시':'선택 기간 확인 이력')+' · '+range+' · '+s.shown.length+'점'));
 
 const a=el('a','muted','출처: '+s.source);a.href=s.url;a.target='_blank';a.rel='noopener noreferrer';card.append(a);
 const d=details('관측값·변동 기준 상세');d.append(el('p','muted',s.note+(s.kind==='추정'?' · 점선은 확인된 보도 표본 간 연결':' · 선은 실제 확인된 관측점만 연결')));for(const r of s.shown){const line=el('p','muted',r.date+' · $'+num(r.value)+' · ');const link=el('a','muted','출처');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';line.append(link);d.append(line);}card.append(d);
 return card;
}
function inflationCard(name,ids,byId){
 const card=el('article','il-panel tracker-inflation');card.append(el('h3','',name+' 전년 대비'));
 const cs=ids.map(id=>byId.get(id)).filter(Boolean);
 const values=el('div','tracker-inflation-values');
 cs.forEach((c,i)=>{const m=c.model,r=m.view.latest,box=el('div','');box.append(el('small','',i?'근원':'전체'),el('strong','',Number.isFinite(r?.value)?num(r.value)+'%':'미연결'),el('small','',r?.date||'기준일 미확인'));values.append(box);});card.append(values);
 const useRecent=cs.some(c=>!c.model.points?.length&&c.model.item.rows?.length);
 card.append(pointLine(cs.map((c,i)=>({label:i?'근원':'전체',points:useRecent?(c.model.item.rows||[]).slice(-6):c.model.points||[],source:c.model.source||c.model.item.binding?.source||c.model.item.binding?.candidate||''})),{label:name+' 전체·근원 전년 대비',unit:'%',reference:2}));
 if(useRecent)card.append(el('small','muted','최근 6개 관측 참고 · 선택 기간 변화 아님'));
 const d=details('전체·근원 개별 값, 그래프 및 출처');d.append(...cs.map(c=>c.panel));card.append(d);return card;
}
function peHistory(c){
 const item=c.model.item,raw=(item.rows||[]).filter(p=>Number.isFinite(p.value)),last=raw.at(-1);
 const d=el('div','tracker-long-history');d.append(el('strong','','10년 추이 및 평균'));
 const available=last?raw.filter(p=>p.date>=String(Number(last.date.slice(0,4))-10)+last.date.slice(4)):[];
 const ref=item.references?.find(r=>r.dynamic==='10y-average');
 d.append(el('p','muted',available.length?('실제 보관 범위 '+available[0].date+'~'+available.at(-1).date+' · 완전한 10년 이력 여부 별도'):'10년 동일 정의 이력 미확보'));
 if(available.length)d.append(pointLine([{label:item.label,points:available}],{label:item.label+' 장기 이력',unit:'배',reference:ref?.value,connect:item.cadence==='월간'&&item.referenceSpec?.approved===true}));
 d.append(el('p','muted',Number.isFinite(ref?.value)?'10년 평균 '+num(ref.value)+'배 · '+ref.baseline+'~'+ref.asOf:'10년 평균: 동일 기준 120개월 미확인'));
 c.panel.append(d);
}
export function mountTrackerLayout(root,chartRows,period,{briefHtml,comparisonHtml,contractHtml,inventoryMain,inventoryHtml,bandsHtml,basisHtml,fedHtml,releases=[]}){
 const dash=makeDashboard(root),byId=new Map(chartRows.map(c=>[c.model.item.id,c]));
 for(const {key,ids} of TRACKER_LAYOUT){
  const target=grid(key);target.replaceChildren();if(key==='chip-prices'){
   for(const price of chipPriceViews(period,releases))target.append(chipPriceCard(price));
  }else if(key==='inflation'){
   for(const [name,...pair] of INFLATION_PAIRS)target.append(inflationCard(name,pair,byId));
  }else for(const id of ids){const c=byId.get(id);if(c){target.append(c.panel);if(key==='pe')peHistory(c);}}
 }
 let chipDetails=$('tracker-chip-alternatives');
 if(!chipDetails){chipDetails=details('보조 지수 및 기존 보관 가격 자료');chipDetails.id='tracker-chip-alternatives';section('chip-prices').append(chipDetails);}
 chipDetails.replaceChildren(el('summary','','보조 지수 및 기존 보관 가격 자료'),...TRACKER_LAYOUT.find(x=>x.key==='chip-prices').ids.map(id=>byId.get(id)?.panel).filter(Boolean));
 const buying=section('buying');let extraBuying=$('tracker-buying-supplement');
 if(!extraBuying){extraBuying=details('비트코인 ETF 자금흐름 · 관련 보조 지표');extraBuying.id='tracker-buying-supplement';buying.append(extraBuying);}
 extraBuying.replaceChildren(el('summary','','비트코인 ETF 자금흐름 · 관련 보조 지표'),...BUYING_SUPPLEMENT_IDS.map(id=>byId.get(id)?.panel).filter(Boolean));
 grid('aux').replaceChildren(...AUXILIARY_IDS.map(id=>byId.get(id)?.panel).filter(Boolean));
 const summary=$('tracker-lead-summary');summary.innerHTML=briefHtml;
 const comparison=details('두 지수 기간 비교 · 저점 이후 변화');comparison.id='tracker-comparison';const comparisonBody=el('div','tracker-brief-content');comparisonBody.innerHTML=comparisonHtml;comparison.append(comparisonBody);summary.append(comparison);
 $('tracker-lead-fed').innerHTML=fedHtml;
 const chip=$('tracker-lead-contracts');chip.innerHTML=contractHtml;
 // Keep chart and principal inventory view visible; supplementary detail is expandable.
 const inv=el('div','tracker-inventory tracker-brief-content');inv.id='tracker-inventory';inv.innerHTML=inventoryMain;
 const inventoryDetails=details('재고 자료 상세 · 모집단별 참고 및 출처');inventoryDetails.id='tracker-inventory-detail';const inventoryBody=el('div','tracker-brief-content');inventoryBody.innerHTML=inventoryHtml;inventoryDetails.append(inventoryBody);inv.append(inventoryDetails);chip.append(inv);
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

import {TRACKER_LAYOUT,INFLATION_PAIRS,AUXILIARY_IDS,BUYING_SUPPLEMENT_IDS} from '../market/phase15-tracker-layout.mjs';
import {MEMORY_SPOT} from '../market/phase15-memory-spot-reference.mjs';
import {DRAM_SPOT_PRIOR_REPORT} from '../market/phase15-memory-spot-prior-report.mjs';
import {calendarStart} from '../market/phase15-model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const ns='http://www.w3.org/2000/svg';
const num=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'—';
function pointLine(series,{label,unit,reference=null,connect=true}={}){
 const wrap=el('div','tracker-series');
 const valid=series.map(s=>({...s,points:s.points.filter(p=>/^\d{4}-\d{2}-\d{2}$/.test(p.date)&&Number.isFinite(p.value))}));
 const all=valid.flatMap(s=>s.points);
 if(!all.length){wrap.append(el('p','muted','선택 기간에 확인된 관측값 없음'));return wrap;}
 const W=420,H=180,L=48,R=12,T=12,B=30,days=all.map(p=>p.date).sort(),from=Date.parse(days[0]),to=Date.parse(days.at(-1));
 const vs=all.map(p=>p.value);if(Number.isFinite(reference))vs.push(reference);
 const lo=Math.min(...vs),hi=Math.max(...vs),pad=(hi-lo)*.08||Math.max(Math.abs(lo)*.03,.1),min=lo-pad,max=hi+pad;
 const x=d=>from===to?(L+W-R)/2:L+(Date.parse(d)-from)/(to-from)*(W-L-R),y=v=>T+(max-v)/(max-min)*(H-T-B);
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label',label+' · '+unit+' · '+days[0]+'~'+days.at(-1));
 const add=(tag,attrs,text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;svg.append(n);};
 for(let i=0;i<4;i++){const v=min+(max-min)*i/3,yy=y(v);add('line',{x1:L,x2:W-R,y1:yy,y2:yy,stroke:'#344660'});add('text',{x:L-5,y:yy+4,'text-anchor':'end',fill:'#aabdd1','font-size':10},num(v));}
 if(Number.isFinite(reference))add('line',{x1:L,x2:W-R,y1:y(reference),y2:y(reference),stroke:'#fac47d','stroke-dasharray':'4 4'});
 valid.forEach((s,i)=>{const color=['#58e4c0','#87aeff'][i%2];let prev=null;
  for(const p of s.points){if(connect&&prev&&!p.breakBefore)add('line',{x1:x(prev.date),y1:y(prev.value),x2:x(p.date),y2:y(p.value),stroke:color,'stroke-width':2});
   add('circle',{cx:x(p.date),cy:y(p.value),r:2.8,fill:color});prev=p;}
  const last=s.points.at(-1);wrap.append(el('p','muted',s.label+' · '+(last?num(last.value)+' '+unit+' · '+last.date:'관측 없음')+(s.source?' · '+s.source:'')));
 });
 add('text',{x:L,y:H-8,fill:'#aabdd1','font-size':10},days[0]);if(from!==to)add('text',{x:W-R,y:H-8,'text-anchor':'end',fill:'#aabdd1','font-size':10},days.at(-1));
 wrap.prepend(svg);if(Number.isFinite(reference))wrap.append(el('p','muted','점선: '+num(reference)+' '+unit+' 참고선'));return wrap;
}
function details(label){const d=el('details','tracker-details');d.append(el('summary','',label));return d;}
function section(key){return $('tracker-'+key);}
function grid(key){return $('tracker-grid-'+key);}
function makeDashboard(root){
 let d=$('tracker-dashboard');if(d)return d;
 d=el('div','tracker-dashboard');d.id='tracker-dashboard';root.before(d);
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
  if(key==='fed'){d.open=true;grid(key).before(d);}
 }
 relocate('il-chips','contracts','원표·추가 판본·용어 및 갱신 상태');
 relocate('il-watch','watch',null);relocate('il-etfs','heatmaps',null);
 for(const id of ['il-core','il-groups','il-admin'])relocate(id,'aux',null);
 for(const id of ['il-watch','il-etfs']){const n=$(id);n.open=true;n.querySelector('summary').hidden=true;}
 $('il-brief').hidden=true;document.querySelector('.il-tail').hidden=true;
 return d;
}
function chipReference(title,sku,group,period){
 const card=el('article','il-panel tracker-reference');card.append(el('h3','',title),el('p','muted','제품별 공개 참고 · 트래커의 추가 규격 원본 미대조'));
 const g=MEMORY_SPOT.groups.find(x=>x.id===group&&x.rows.some(r=>r[0]===sku)),row=g?.rows.find(r=>r[0]===sku);
 const earlier=DRAM_SPOT_PRIOR_REPORT.rows.filter(r=>r.sku===sku).map(r=>({date:r.asOf,value:r.value}));
 const points=[...earlier,...(row?[{date:g.asOf.slice(0,10),value:row[1]}]:[])];
 const last=points.at(-1);const start=last&&period!=='1d'?calendarStart(last.date,period):last?.date;
 const shown=points.filter(p=>p.date>=start);
 card.append(pointLine([{label:sku,points:shown}],{label:title,unit:group==='dram_price'?'USD/칩':'USD/wafer 게시 단가',connect:false}));
 if(last)card.append(el('p','muted','기준 '+last.date+' · 보고 · 공개 현물 호가 · 연결선/수익률 미산출'));
 const a=el('a','muted',MEMORY_SPOT.source);a.href=MEMORY_SPOT.url;a.target='_blank';a.rel='noopener noreferrer';card.append(a);
 if(earlier.length){const prior=el('a','muted',DRAM_SPOT_PRIOR_REPORT.source+' · 과거 보고');prior.href=DRAM_SPOT_PRIOR_REPORT.url;prior.target='_blank';prior.rel='noopener noreferrer';card.append(prior);}
 return card;
}
function inflationCard(name,ids,byId){
 const card=el('article','il-panel tracker-inflation');card.append(el('h3','',name+' 전년 대비'));
 const cs=ids.map(id=>byId.get(id)).filter(Boolean);
 card.append(pointLine(cs.map((c,i)=>({label:i?'근원':'전체',points:c.model.points||[],source:c.model.source||c.model.item.binding?.source||c.model.item.binding?.candidate||''})),{label:name+' 전체·근원 전년 대비',unit:'%',reference:2}));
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
export function mountTrackerLayout(root,chartRows,period,{briefHtml,comparisonHtml,contractHtml,inventoryMain,inventoryHtml,bandsHtml,basisHtml,fedHtml}){
 const dash=makeDashboard(root),byId=new Map(chartRows.map(c=>[c.model.item.id,c]));
 for(const {key,ids} of TRACKER_LAYOUT){
  const target=grid(key);target.replaceChildren();if(key==='inflation'){
   for(const [name,...pair] of INFLATION_PAIRS)target.append(inflationCard(name,pair,byId));
  }else for(const id of ids){const c=byId.get(id);if(c){target.append(c.panel);if(key==='pe')peHistory(c);}}
 }
 grid('chip-prices').append(chipReference('DRAM 추가 규격 참고 · DDR5 16Gb','DDR5 16Gb (2Gx8) 4800/5600','dram_price',period),chipReference('NAND 추가 규격 참고 · 512Gb TLC wafer','512Gb TLC wafer','nand_price',period));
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
  const target=$(key.startsWith('id:')?'indicator-'+key.slice(3):alias[key]||key);if(!target)return;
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

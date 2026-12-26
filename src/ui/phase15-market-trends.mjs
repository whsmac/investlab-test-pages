import {GROUPS, PERIODS, SECTIONS} from '../market/phase15-registry.mjs';
import {adaptPhase1,loadPhase15,periodView,priceIndex,observationSegments} from '../market/phase15-model.mjs';
import {MARKET_SECTORS,heatColor} from '../market/market-trends-model.mjs';
import {balanceWindows} from '../market/phase15-analytics.mjs';
import {renderCloseBriefing,renderGroupChanges,renderEtfSections} from './phase15-overview-ui.mjs';
import {renderTextSections,renderPrivateWatchlist} from './phase15-editions-ui.mjs';
import {existingM2Client,AUTH_STORAGE,CONFIG_STORAGE} from '../market/phase15-private-m2.mjs';
import {readPrivateArchive,PRIVATE_ARCHIVE_IDS} from '../market/phase15-private-archive.mjs';
import {projectUpdateLedger} from '../market/phase15-update-ledger.mjs';
import {prepareIndicatorDisplay} from '../market/phase15-presentation.mjs';
import {structuredChart,structuredValue,structuredChange} from './phase15-structured-ui.mjs';
import {mountContractSection} from './phase15-contracts-ui.mjs';
import {createTickerChartButton} from './pilot-tradingview-chart.mjs';
const $=id=>document.getElementById(id);
const num=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:d}):'—';
const isStructured=item=>['range','multi'].includes(item.kind);
const fmtChange=(c,item)=>c?(c.value>0?'+':'')+num(c.value)+' '+(c.unit==='금액'&&item?item.unit:c.unit):'—';
const displayDate=(item,d)=>item.datePrecision==='month'?d.slice(0,7):d;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
function source(item,latest){
 const b=item.binding;
 if(!b.sourceUrl||!item.rows.length)return el('span','muted',b.source?b.source+' (연결/관측 대기)':(b.candidate||'원천 미확인')+' (후보)');
 const a=el('a','muted',latest?.source||item.rows.at(-1)?.source||b.source);a.href=item.binding.route==='portfolio-fx'?(item.rows.at(-1)?.source==='Yahoo Finance KRW=X'?'https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json':'https://whsmac.github.io/investlab-test-pages/data/portfolio-public-history.json'):(latest?.sourceUrl||b.sourceUrl);a.target='_blank';a.rel='noopener noreferrer';return a;
}
function chart(item,view){
 if(isStructured(item))return structuredChart(item,view);
 const points=item.kind==='price'?priceIndex(view.points):view.points;
 if(points.length<2){return el('p','muted',points.length?'관측점 1개 · 추세 미확정':'그래프를 표시할 관측값 없음');}
 const ns='http://www.w3.org/2000/svg',W=400,H=170,L=52,R=10,T=15,B=28;
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('role','img');
 const chartUnit=item.kind==='price'?'시작값=100':item.unit;
 svg.setAttribute('aria-label',item.label+' '+chartUnit+' · '+displayDate(item,points[0].date)+' ~ '+displayDate(item,points.at(-1).date));
 const add=(tag,attrs,label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;svg.append(n);return n;};
 const refs=item.kind==='price'?[]:item.references.filter(r=>Number.isFinite(r.value));
 const values=[...points.map(p=>p.value),...refs.map(r=>r.value)];
 const lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo)*.12||Math.max(Math.abs(lo)*.03,.1),min=lo-pad,max=hi+pad;
 const y=v=>T+(max-v)/(max-min)*(H-T-B);
 const ms=d=>Date.parse(d+'T00:00:00Z');
 const x=d=>L+(ms(d)-ms(points[0].date))/(ms(points.at(-1).date)-ms(points[0].date))*(W-L-R);
 for(let i=0;i<4;i++){const v=max-i*(max-min)/3,yy=y(v);add('line',{x1:L,x2:W-R,y1:yy,y2:yy,stroke:'#34415b'});add('text',{x:L-5,y:yy+4,'text-anchor':'end',fill:'#b4c1d6','font-size':10},num(v));}
 for(const r of refs){add('line',{x1:L,x2:W-R,y1:y(r.value),y2:y(r.value),stroke:'#eccd84','stroke-dasharray':'4 4'});}
 const color=points.at(-1).value>=points[0].value?'#40d6ac':'#fc8a9d';
 if(item.kind!=='flow'&&item.cadence!=='비정기'){
  // Dates are real observation dates; do not interpolate non-continuous estimates.
  for(const segment of observationSegments(points)){if(segment.length===1){const p=segment[0];add('circle',{cx:x(p.date),cy:y(p.value),r:2.5,fill:color});}else add('polyline',{points:segment.map(p=>x(p.date)+','+y(p.value)).join(' '),fill:'none',stroke:color,'stroke-width':2,'stroke-linejoin':'round'});}
 }else for(const p of points)add('circle',{cx:x(p.date),cy:y(p.value),r:2.5,fill:color});
 add('text',{x:L,y:H-9,fill:'#b4c1d6','font-size':10},displayDate(item,points[0].date));
 add('text',{x:W-R,y:H-9,fill:'#b4c1d6','font-size':10,'text-anchor':'end'},displayDate(item,points.at(-1).date));
 const wrap=el('div','phase15-chart');wrap.append(el('p','muted',chartUnit),svg);
 const info=el('p','chart-detail',displayDate(item,view.latest.date)+' · '+num(view.latest.value)+' '+item.unit);
 const inspect=e=>{const rect=svg.getBoundingClientRect();if(!rect.width)return;const px=(e.clientX-rect.left)/rect.width*W;
 const nearest=points.reduce((best,p)=>Math.abs(x(p.date)-px)<Math.abs(x(best.date)-px)?p:best,points[0]);
 const raw=view.points.find(p=>p.date===nearest.date);
 info.textContent=displayDate(item,nearest.date)+' · '+num(raw?.value)+' '+item.unit+(raw?.source?' · '+raw.source:'')+(raw?.releaseDate?' · 발표일 '+raw.releaseDate:'')+(item.kind==='price'?' · 지수화 '+num(nearest.value):'');};
 svg.addEventListener('pointermove',inspect);svg.addEventListener('pointerdown',inspect);wrap.append(info);return wrap;
}
let period='1m',state={items:adaptPhase1(),trends:null},request=0,privateRequest=0,privateItems=new Map();
function statusLabel(item){
 const parts=[item.status,item.lastAsOf?'기준일 '+item.lastAsOf:'기준일 미확인',item.cadence+' · 공표 주기'+((item.binding.route?.startsWith('market-')||item.binding.route==='portfolio-fx')?' (기존 일별 종가)':item.private?' (기존 본인 보관본)':item.binding.route==='existing-fomc-samples'?' (선별 발표 표본)':' 후보')];
 return parts.join(' · ');
}
function indicatorCard(item){
 const view=periodView(item,item.rows,period),card=el('article','indicator-card');
 card.dataset.indicatorId=item.id;card.id='indicator-'+item.id;
 const header=el('header'),name=el('strong','',item.label),value=el('div','latest',isStructured(item)?structuredValue(item,view.latest):view.latest?num(view.latest.value)+' '+item.unit:'—');
 header.append(name,value);card.append(header);
 card.append(el('p','muted',statusLabel(item)));
 if(item.collectionHold)card.append(el('p','warning',item.collectionHold.state+' · '+item.collectionHold.reason));
 const c=el('p','phase15-change',PERIODS.find(p=>p.id===period).label+' 변화 '+(isStructured(item)?structuredChange(item,view):fmtChange(view.change,item)));
 if(view.change)c.classList.add(view.change.value>0?'positive':view.change.value<0?'negative':'neutral');
 card.append(c,el('p','muted',view.status+(view.baseline?' · 비교 기준 '+displayDate(item,view.baseline):'')));
 card.append(source(item,view.latest));
 if(view.change?.percent!==undefined&&view.change.percent!==null)card.append(el('p','muted','기간 변화율 '+num(view.change.percent)+'%'));
 if(item.estimated===true)card.append(el('p','warning','추정치 포함'));
 if(item.status!=='정상'||item.private)card.append(el('p','warning',item.detail));
 if(item.references.length)card.append(el('p','muted',item.references.map(r=>Number.isFinite(r.value)?r.label+' '+num(r.value)+(r.asOf?' (기준 '+r.asOf+')':''):r.label+' (기준값 확인 대기)').join(' · ')));
 if(item.referencePending)card.append(el('p','muted','트래커 상세 참조선·구간 확인 대기'));
 const details=el('details','phase15-detail');details.append(el('summary','','상세 그래프·자료 정보'),chart(item,view));
 details.append(el('p','muted',item.interpretation));
 if(item.referenceHistory?.length){
  const history=el('details','phase15-reference-history');history.append(el('summary','','참조선 설정·변경 이력'));
  for(const edition of item.referenceHistory.slice().reverse()){
   history.append(el('p','muted',edition.recordedOn+' · '+edition.version+' · '+(edition.scope==='offline-reference-only'?'오프라인 연구 기준':'확정 설계 참고선')+' · '+edition.lines.map(r=>Number.isFinite(r.value)?r.label+' '+num(r.value)+' '+r.unit:r.label+' (동적 산출 방법)').join(' / ')));
   const link=el('a','muted','설정 근거');link.href=edition.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';history.append(link);
  }
  details.append(history);
 }
 for(const note of item.analysisNotes||[])details.append(el('p','muted',note));
 for(const w of balanceWindows(item,item.rows))details.append(el('p','muted',w.weeks+'주: '+(w.amount===null?'기준 관측 부족':num(w.amount)+' '+item.unit+' · '+num(w.percent)+'% · '+w.baseline+' → '+w.asOf)));
 details.append(el('p','muted','수집시각 '+(item.collectedAt||'미확인')+' · 마지막 성공시각 '+(item.lastSuccessAt||'미확인')+' · 판본 '+(item.version||'미확인')));
 if(item.sourcePublishedOn)details.append(el('p','muted',(item.private?'마지막 보관 발표일 ':item.binding.route==='existing-fomc-samples'?'마지막 선별 발표일 ':'기존 게시 파일 생성 기준일 ')+item.sourcePublishedOn));
 card.append(details);
 // Keyboard/touch accessible quick view; visible sparkline for connected data only.
 if(view.points.length>=2&&!isStructured(item)){
  const spark=chart(item,view);spark.className='phase15-chart phase15-spark';spark.querySelector('.chart-detail')?.remove();card.insertBefore(spark,details);
 }
 return card;
}
const CORE=['sp500','nasdaq100','us10y','vix','hy_spread','m2'];
function renderCore(items){
 const root=$('phase15Core');root.replaceChildren();
 for(const id of CORE){const item=items.get(id),view=periodView(item,item.rows,period);
  const a=el('a','phase15-core-card');a.href='#group-'+item.group;
  a.append(el('strong','',item.label),el('span','latest',view.latest?num(view.latest.value)+' '+item.unit:'—'),el('span','muted',fmtChange(view.change,item)+' · '+item.status+(item.private?' · 본인 자료':'')));root.append(a);}
}
function renderIndicators(items){
 const root=$('indicatorGrid');root.replaceChildren();
 for(const [group,label] of GROUPS){
  const section=el('section','phase15-group');section.id='group-'+group;
  section.append(el('h3','',label));
  const grid=el('div','indicator-grid');
  for(const item of items.values())if(item.group===group)grid.append(indicatorCard(item));
  section.append(grid);root.append(section);
 }
}
function sectorTile(ticker,name,rows,weight){
 const def={kind:'price',cadence:'일간'},view=periodView(def,rows.map(r=>({date:r.date,value:r.close})),period);
 const change=view.change?.value??null;
 const div=el('div','tile');div.style.background=heatColor(change);div.style.flexGrow=String(weight);
 const title=el('strong');title.append(createTickerChartButton(ticker));
 div.append(title,el('small','',name),el('span','change',fmtChange(view.change)),el('small','',view.latest?.date||'자료 없음'));return div;
}
function renderSectors(){
 const root=$('sectorGrid');root.replaceChildren();
 for(const sector of MARKET_SECTORS){
  const box=el('section','sector');box.append(el('h3','',sector.name+' · '+sector.ticker));
  const region=el('div','tile-area');
  for(const [ticker,name,weight] of [[sector.ticker,sector.name+' ETF',5],...sector.stocks]){
   const data=state.trends?.stale.has(ticker)?[]:state.trends?.series.get(ticker)||[];
   region.append(sectorTile(ticker,name,data,weight));
  }
  box.append(region);root.append(box);
 }
}
function renderStatus(items,briefing){
 const list=$('phase15Updates');list.replaceChildren();
 const rows=projectUpdateLedger(items,{briefing}),counts={};
 for(const row of rows){
  counts[row.readStatus]=(counts[row.readStatus]||0)+1;
  const li=el('li','');li.dataset.itemId=row.id;li.dataset.category=row.category;
  li.append(el('strong','',row.label),el('div','',row.readStatus+' · '+(row.asOf?'기준일 '+row.asOf:'기준일 미확인')+' · '+row.detail),
   el('div','muted',row.collectionStatus+' · 마지막 성공 '+(row.lastSuccessAt||'미확인')+' · 수집시각 '+(row.collectedAt||'미확인')+' · 판본 '+(row.version||'미확인')));
  if(row.lastEventAt)li.append(el('div','muted','마지막 이벤트 '+row.lastEventAt+(row.reasonCode?' · '+row.reasonCode:'')));
  if(row.hold)li.append(el('div','warning',row.hold.state+' · '+row.hold.reason));
  list.append(li);
 }
 $('marketStatus').textContent='지표 47개 + 보조 금 1개 + 화면 항목 12개 · '+Object.entries(counts).map(([k,v])=>k+' '+v+'개').join(' · ')+' · 읽기 상태와 수집 기록 별도';
}
function renderPeriods(){
 const root=$('indicatorPeriod');root.replaceChildren();
 for(const p of PERIODS){const b=el('button','',p.label);b.type='button';b.setAttribute('aria-pressed',String(p.id===period));b.onclick=()=>{period=p.id;render();root.querySelector('[aria-pressed="true"]')?.focus();};root.append(b);}
}
function render(){
 const items=new Map([...state.items].map(([id,item])=>[id,prepareIndicatorDisplay(item,period)]));
 renderPeriods();renderCore(items);renderIndicators(items);renderSectors();
 const briefing=renderCloseBriefing($('market_summary'),items);renderStatus(items,briefing);renderGroupChanges($('phase15GroupChanges'),items,period);
 renderTextSections(Object.fromEntries(['fed_briefing','inventory','glossary'].map(id=>[id,$(id)])));
 renderPrivateWatchlist($('watchlist'));
 renderEtfSections(Object.fromEntries(['SPY','QQQ','DIA','SOXX'].map(id=>[id,$('heatmap_'+id.toLowerCase())])),state,period);
}
function renderReservedSections(){
 const slots={
  market_summary:'phase15Briefings',fed_briefing:'phase15Briefings',
  heatmap_spy:'phase15Heatmaps',heatmap_qqq:'phase15Heatmaps',heatmap_dia:'phase15Heatmaps',heatmap_soxx:'phase15Heatmaps',
  contracts_table:'phase15Chips',contracts_band:'phase15Chips',inventory:'phase15Chips',glossary:'phase15Chips',
  watchlist:'phase15Watch'
 };
 for(const section of SECTIONS){const slot=slots[section.id];if(!slot)continue;
  const card=el('article','indicator-card');card.dataset.sectionId=section.id;
  card.append(el('h3','',section.label));
  if(['contracts_table','contracts_band'].includes(section.id)){card.classList.add('phase15-contract-card');const body=el('div');body.id=section.id;card.append(body,el('p','muted','설계의 분기·라벨 경계만 반영. 실제 원표·원출처 이용권 확인 대기.'));}
  else if(['market_summary','fed_briefing','inventory','glossary','watchlist'].includes(section.id)||section.id.startsWith('heatmap_')){const body=el('div');body.id=section.id;card.append(body);}
  else card.append(el('p','muted',section.id==='watchlist'?'사용자별 저장 경로 확인 대기 · 공용 자료에 포함하지 않음':'자료 및 이용조건·원천 범위 확인 대기 · 미구현'));
  $(slot).append(card);
 }
}
async function refresh(){
 const id=++request;$('marketStatus').textContent='기존 게시 자료 읽는 중…';
 const loaded=await loadPhase15({origin:location.href});
 if(id!==request)return;state=loaded;for(const [id,item] of privateItems)state.items.set(id,item);render();
}
renderReservedSections();mountContractSection($('contracts_table'),$('contracts_band'));render();
window.addEventListener('pageshow',()=>void refresh());

function clearPrivateM2(message='본인 보관본 미연결'){
 ++privateRequest;privateItems=new Map();const empty=adaptPhase1();for(const id of ['m2',...PRIVATE_ARCHIVE_IDS])state.items.set(id,empty.get(id));
 $('m2PrivateStatus').textContent=message;$('m2PrivateRead').disabled=false;render();
}
$('m2PrivateRead').onclick=async()=>{
 clearPrivateM2('본인 보관본 읽는 중…');const id=privateRequest;$('m2PrivateRead').disabled=true;
 try{
  const client=await existingM2Client();
  if(id!==privateRequest)return;
  const result=await readPrivateArchive(client,{consent:true,includeM2:true,isCurrent:()=>id===privateRequest});
  if(id!==privateRequest)return;
  privateItems=result.items;for(const [key,item] of privateItems)state.items.set(key,item);$('m2PrivateStatus').textContent='본인 보관 지표 '+privateItems.size+'/5 연결'+(result.failed.length?' · 미연결 '+result.failed.map(k=>state.items.get(k).label).join(', '):'')+' · 현재 탭에만 표시';render();
 }catch{if(id===privateRequest)clearPrivateM2('본인 인증 또는 보관본 확인 실패 · 기존 설정 변경 없음');}
 finally{if(id===privateRequest)$('m2PrivateRead').disabled=false;}
};
$('m2PrivateClear').onclick=()=>clearPrivateM2();
window.addEventListener('storage',event=>{if(event.key===null||[AUTH_STORAGE,CONFIG_STORAGE].includes(event.key))clearPrivateM2('연결 상태 변경 · 본인 자료 해제');});
window.addEventListener('pagehide',()=>clearPrivateM2());

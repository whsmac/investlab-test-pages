import {sectorSnapshot,sectorMembers,sectorPriceCoverage,SECTOR_CLASSIFICATION_REFERENCE,supplementFilingPrices,INDEX_BREADTH,FUND_CURRENT_REFERENCE,SPY_SECONDARY_ROSTER,SPY_SYMBOL_CHANGES,FUND_SECONDARY_ROSTERS,QQQ_OCT_CHANGE,QQQ_INDEX_CHANGE,qqqIndexAdditionPrices,spyIndexAdditionPrices} from '../market/phase15-heatmap-followup.mjs';
import {closeBriefing,groupChanges,etfHeatmap,weightRectangles,ETF_IDS} from '../market/phase15-analytics.mjs';
import {sectorComparison} from '../market/phase15-sector-returns.mjs';
import {etfArchiveView} from '../market/phase15-etf-history.mjs';
import {secFilingView} from '../market/phase15-sec-annual.mjs';
import {compareSecComposition} from '../market/phase15-sec-composition-compare.mjs';
import {referenceSecPrices,STORED_FILING_COMPARISONS} from '../market/phase15-sec-price-reference.mjs';
import {heatColor} from '../market/market-trends-model.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const num=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const ch=c=>c?(c.value>0?'+':'')+num(c.value)+' '+c.unit:'—';
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderCloseBriefing(root,items){
 const data=closeBriefing(items);root.replaceChildren();
 root.append(el('p','muted','마지막 공통 관측일의 종가 요약 · 최근 미국장 마감 여부 미확인 · 뉴스/시장 원인 분석 아님'));
 if(!data.current){root.append(el('p','warning',data.status+' · S&P 500과 나스닥100의 동일 관측일·비교일 자료 필요'));return data;}
 root.append(el('strong','',data.current+' 관측 기준 · '+data.direction),el('p','warning','실제 전날 미국장 마감과 동일 날짜라고 확인되지 않았습니다.'),el('p','muted','공통 관측일 '+data.current+' · 직전 '+data.baseline+' · 거래소 캘린더 확인 전'));
 for(const l of data.lines){const row=el('div','phase15-summary-line');row.append(el('span','',l.label),el('span','',num(l.value)+' '+l.unit+' / '+ch(l.change)),link(l.source,l.sourceUrl));root.append(row);}
 root.append(el('p','muted','다우·나스닥종합·시장 뉴스, 연준 발언, 상승·하락 원인 미확인. 종가 변동은 배당 미포함.'));return data;
}
export function renderGroupChanges(root,items,period){
 root.replaceChildren();
 root.append(el('p','muted','색은 각 항목의 변화 방향만 의미합니다. 수급 누적과 복수 지표는 합산하지 않고 회색으로 구분합니다. 단위·기준일이 다른 항목으로 투자판단 점수나 합산 수익률을 계산하지 않습니다.'));
 for(const g of groupChanges(items,period)){const group=el('section','phase15-direction-group');group.append(el('h3','',g.label));const grid=el('div','phase15-direction-grid');
  for(const t of g.tiles){const a=el('a','phase15-direction-tile direction-'+t.direction);a.href='#indicator-'+t.id;a.append(el('strong','',t.label),el('span','',t.flow?'누적 '+num(t.flow.total)+' '+t.flow.unit:t.changes?t.changes.map(c=>c.label+' '+ch(c)).join(' · '):ch(t.change)),el('small','',(t.flow?t.flow.start+' → '+t.flow.end+(t.flow.estimated?' · 추정':''):(t.change||t.changes)?t.baseline+' → '+t.asOf:t.status)+(t.archived?' · 보존판 기준':'')));grid.append(a);}
  group.append(grid);root.append(group);
 }
}
export function renderEtfHeatmap(root,data){
 root.replaceChildren();
 if(!data.tiles.length){root.append(el('p','warning',data.detail),el('p','muted','구성 비중·가격 관측일·등락 종목 수를 확보한 뒤 표시합니다. 기존 11업종은 대체하지 않습니다.'));return;}
 const b=data.breadth;
 root.append(el('p','muted','구성비 '+data.date+' · 가격 관측일 '+(data.priceDate||'미확인')+' · 비교일 '+(data.baseline||'미확인')+' · 판본 '+data.version),link(data.source,data.sourceUrl),
 el('p','', (data.compositionScope==='top'?'상위 구성 표시 · ':'')+'상승 '+b.up+' · 하락 '+b.down+' · 보합 '+b.flat+' · 미확인 '+(b.total-b.known)),
 el('p','muted','가격 확인 '+b.known+'/'+b.total+'종목 · '+num(b.knownWeight)+'% 비중 · 기타/미배정 '+num(data.unallocated)+'%'));
 if(data.compositionScope==='top')root.append(el('p','warning','상위 '+b.total+'/'+data.totalMembers+'종목 표시 · 전체 상승/하락 종목 수 아님 · 미표시 비중은 재배분하지 않음'));
 if(data.priceDate&&data.priceDate!==data.date)root.append(el('p','muted','구성비와 가격 기준일이 다릅니다. 현재 참고 표시만, 과거 구성/수익률 실증 아님.'));
 const tiles=[...data.tiles,...(data.unallocated>0?[{ticker:'',name:'기타/미배정',weight:data.unallocated,change:null}]:[])];
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 1000 600');svg.setAttribute('role','img');svg.setAttribute('aria-label','실제 ETF 비중 면적별 등락 히트맵');
 const add=(tag,attrs,text,parent=svg)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;parent.append(n);return n;};
 for(const r of weightRectangles(tiles)){
  const g=add('g',{}),label=r.ticker||r.name;
  add('rect',{x:r.x,y:r.y,width:r.w,height:r.h,fill:heatColor(r.change),stroke:'#101b2e','stroke-width':2},undefined,g);
  add('title',{},label+' · '+num(r.weight)+'% · '+(r.change===null?'가격 자료 없음':num(r.change)+'%'),g);
  if(r.w>=115&&r.h>=42)add('text',{x:r.x+7,y:r.y+24,fill:'white','font-size':20},label,g);
 }
 root.append(svg,el('p','muted','면적: 해당 기준일 실제 비중 · 색: 배당 미포함 종가 변화 · 회색: 가격 자료 없음. 현재 구성으로 과거 펀드 수익률을 재구성하지 않음.'));
 const details=el('details');details.append(el('summary','','구성종목별 비중·등락'));const list=el('ul','phase15-members');
 for(const t of data.tiles){const li=el('li');li.textContent=t.ticker+' '+t.name+' · '+num(t.weight)+'% · '+(t.change===null?'—':num(t.change)+'%');list.append(li);}details.append(list);root.append(details);
}
// Historical membership must be supplied by the canonical rights-approved data layer.
export function renderBreadthHistory(root,data){
 const wrap=el('section','phase15-breadth');
 wrap.append(el('h4','','상승 종목 비율 추이'),el('p','muted','해당일 보존 구성종목 기준 · 직전 종가 대비 방향 · 배당·분할 조정 없음 · 과거 구성 미보존일은 공백'));
 const rows=data.history||[],valid=rows.filter(r=>Number.isFinite(r.ratio));
 if(!valid.length)wrap.append(el('p','warning','과거 구성 판본·같은 날짜의 비교 가격 확인 대기'));
 if(!rows.length){root.append(wrap);return;}
 if(valid.length){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),W=440,H=170,L=42,R=10,T=12,B=28;
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','실제 관측일별 상승 종목 비율. 공백은 연결하지 않음.');
 const add=(tag,attrs,text,parent=svg)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;parent.append(n);return n;};
 const first=Date.parse(rows[0].date),last=Date.parse(rows.at(-1).date),x=d=>first===last?(W+L-R)/2:L+(Date.parse(d)-first)/(last-first)*(W-L-R),y=v=>T+(100-v)/100*(H-T-B);
 for(const v of [0,50,100]){add('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#34415b'});add('text',{x:L-4,y:y(v)+3,'text-anchor':'end',fill:'#b4c1d6','font-size':11},v+'%');}
 for(const r of valid){const c=add('circle',{cx:x(r.date),cy:y(r.ratio),r:3,fill:'#58d6c3'});add('title',{},r.date+' · '+num(r.ratio)+'% · '+r.up+'/'+r.total+' · '+r.version,c);}
 add('text',{x:L,y:H-7,fill:'#b4c1d6','font-size':10},rows[0].date);
 if(first!==last)add('text',{x:W-R,y:H-7,'text-anchor':'end',fill:'#b4c1d6','font-size':10},rows.at(-1).date);
 wrap.append(svg,el('p','muted','비율 표시 '+valid.length+'/'+rows.length+'개 보존 관측일 · 공백 연결 없음'));}
 const details=el('details');details.append(el('summary','','관측일·구성 판본·가격 확인'));
 for(const r of rows.slice(-30).reverse())details.append(el('p','muted',r.date+' · '+(r.ratio===null?r.status:num(r.ratio)+'%')+' · 상승 '+r.up+' / 가격 확인 '+r.known+'/'+r.total+' · '+r.version),link('구성 출처',r.sourceUrl));
 if(rows.length>30)details.append(el('p','muted','최근 30개 관측 상세 표시'));
 wrap.append(details);root.append(wrap);
}
// No external holdings loader until exact source, rights, date and canonical route are approved.
// Public filing fallback is a separate dated descriptive view. Never treat CUSIP/ISIN as a ticker.
export function renderSecFiling(root,data){
 root.replaceChildren();
 root.append(el('p','warning','SEC 공시 기준 구성 · 최신 일별 구성 아님 · '+(data.priceCount?'기존 가격 일부 참고':'가격/등락 미연결')),el('p','muted','보유 기준일 '+data.date+' · SEC 접수 '+(data.acceptedAt||'정확 시각 미확인')+' · 확인일 '+data.checkedOn+' (정확 수집시각 미기록)'),link(data.source+' 원문',data.sourceUrl));
 if(data.indexUrl)root.append(link('접수 정보 '+data.version,data.indexUrl));else root.append(el('p','muted','공시 번호 '+data.version+' · 접수 정보 원문 미확보'));
 root.append(el('p','muted',data.weightBasis==='calculated-nav'?'공시 명세 평가액 ÷ 공시 순자산으로 계산한 비중 (공시 개별 비중 직접 제공 아님)':'공시 원표의 개별 순자산 대비 비중'),el('p','', '공시 주식 '+data.tiles.length+'개 · 순자산 대비 '+num(data.weight)+'% · 기타 공시 항목 '+data.other.length+'개'),el('p','muted','전체 공시 항목 '+data.recordCount+'개 · 순자산 대비 합계 '+num(data.total)+'% · 자산/부채로 100% 초과 가능. 비중을 재조정하지 않음.'));
 root.append(el('p','muted','검증된 티커 연결 '+(data.mappedCount||0)+'/'+data.tiles.length+' · 기존 가격 확인 '+(data.priceCount||0)+'/'+data.tiles.length+' · 확인 비중 '+num(data.knownWeight||0)+'%'));
 if(data.priceCount){
  root.append(el('p','warning',(data.priceMode==='filing-date'?'공시일 기준 과거 참고 종가 · 사후 확인 (당시 가용자료 아님) · ':'참고 종가 비교일 ')+data.baseline+' → '+data.priceDate+' · 출처별 종가 (주식분할 반영·배당 제외) · 구성 기준일과 별도 · 확인된 종목만 색 표시, 펀드 수익률/전체 상승 비율 아님'));
  if(data.priceDirections){const d=data.priceDirections;root.append(el('p','muted','확인된 종목만: 상승 '+d.up+' · 하락 '+d.down+' · 보합 '+d.flat+' · 가격 미확인 '+d.missing+' (전체 상승 비율 아님)'));}
  for(const s of data.priceSources||[])root.append(el('p','muted',s.count+'종목 · 게시판 생성일 '+(s.generatedOn||'미확인')),link(s.label,s.url));
 }
 if(data.weightBasis==='calculated-nav'||data.filingValuationCount>0){
  if(data.weightBasis!=='calculated-nav')root.append(el('p','muted','공시 실제 보유수량 확인 '+data.filingValuationCount+'/'+data.tiles.length+' (나머지 미확인)'));
  root.append(el('p','muted','공시 주당 평가액 = 공시 USD 평가액 ÷ 보유수량, 거래 종가 아님. 공시 기준일과 같은 날짜의 기존 Yahoo 종가만 별도 대조하며 1센트 이내 차이는 근사 일치로 표시합니다.'));
  root.append(el('p','muted','공시일 동일 날짜 종가 대조 '+(data.filingQuoteCount||0)+'/'+data.tiles.length+' · 1센트 이내 '+(data.filingQuoteWithinCent||0)+' · 1센트 초과 '+((data.filingQuoteCount||0)-(data.filingQuoteWithinCent||0))+' (날짜·가격기준의 동일성 확정 아님)'));
  if(data.filingValuationMethod){
   root.append(el('p','muted',data.filingValuationMethod),link('공시 평가방법 Note 3 원문',data.sourceUrl));
   root.append(el('p','muted','별도 날짜 2026-10-30 기존 종가 참고 '+(data.filingPriorQuoteCount||0)+'/'+data.tiles.length+' · 1센트 이내 '+(data.filingPriorQuoteWithinCent||0)+' (공시일 2026-10-31 종가 아님 · 등락 또는 동일일 검증으로 집계하지 않음)'));
  }
 }
 // Only a valid 100% NAV area with the actual equity weights and an explicit net residual.
 if(data.unallocated!==null){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 1000 600');svg.setAttribute('role','img');svg.setAttribute('aria-label',data.priceCount?'공시 당시 주식 비중 및 확인된 참고 가격 변화':'공시 당시 주식 비중, 가격 미확인');
  const tiles=[...data.tiles,...(data.unallocated>0?[{name:'나머지 순액',weight:data.unallocated,change:null}]:[])];
  for(const r of weightRectangles(tiles)){
   const g=document.createElementNS(ns,'g'),rect=document.createElementNS(ns,'rect'),title=document.createElementNS(ns,'title');
   for(const [k,v] of Object.entries({x:r.x,y:r.y,width:r.w,height:r.h,fill:heatColor(r.change),stroke:'#101b2e','stroke-width':2}))rect.setAttribute(k,String(v));
   title.textContent=r.name+' · '+num(r.weight)+'% · '+(Number.isFinite(r.change)?num(r.change)+'%':'가격 미확인');g.append(rect,title);
   if(r.w>=115&&r.h>=42){const t=document.createElementNS(ns,'text');for(const [k,v] of Object.entries({x:r.x+7,y:r.y+24,fill:'white','font-size':18}))t.setAttribute(k,String(v));const maxChars=Math.max(4,Math.floor((r.w-14)/12));const name=r.ticker||r.name;t.textContent=name.length>maxChars?name.slice(0,maxChars-1)+'…':name;g.append(t);}
   svg.append(g);
  }
  root.append(svg,el('p','muted','회색: 가격 확인 전 · 나머지 순액은 기타 자산·부채를 반영할 수 있어 다른 종목 비중으로 간주하지 않음.'));
 }
 const details=el('details');details.append(el('summary','','공시 주식별 비중·식별자·가격 근거'));const list=el('ul','phase15-members');
 for(const t of data.tiles.slice().sort((a,b)=>b.weight-a.weight)){
  const li=el('li','',t.name+' · '+(t.securityId||'공시 명세 '+t.line+'행 · 증권 ID 미확인')+' · '+num(t.weight)+'% · '+(Number.isFinite(t.change)?num(t.change)+'%':'등락 미확인'));
  if(t.ticker&&t.mappingSourceUrl)li.append(el('span','',' · '+t.ticker+' '),link(t.mappingKind==='issuer-share-class'?'공시 상장 주식 종류 근거':'증권 식별 근거',t.mappingSourceUrl));
  if(Number.isFinite(t.filingValuationPerShare))li.append(el('span','',' · 공시 '+data.date+' 보유 '+num(t.shares)+'주 / 평가액 USD '+num(t.value)+' / 주당 평가액 USD '+num(t.filingValuationPerShare)));
  if(t.filingQuote){const q=t.filingQuote;li.append(el('span','',' · 공시일 '+q.date+' Yahoo 종가 USD '+num(q.close)+' · '+(q.withinCent?'1센트 이내 차이':'1센트 초과 차이')+' · 게시 생성일 '+ (q.generatedOn||'미확인')+' '),link('공시일 종가 원천',q.sourceUrl));}
  if(t.filingPriorQuote){const q=t.filingPriorQuote;li.append(el('span','',' · 별도 날짜 '+q.date+' Yahoo 종가 USD '+num(q.close)+' · 공시 평가일 '+q.reportDate+' 기준일과 다름 · '+(q.withinCent?'1센트 이내 차이':'1센트 초과 차이')+' · 게시 생성일 '+ (q.generatedOn||'미확인')+' '),link('별도 날짜 종가 원천',q.sourceUrl));}
  if(Number.isFinite(t.baselineClose)&&Number.isFinite(t.priceClose))li.append(el('span','',' · '+data.baseline+' USD '+num(t.baselineClose)+' → '+data.priceDate+' USD '+num(t.priceClose)));
  if(t.baselinePriceSourceUrl)li.append(el('span','',' · '),link('기준일 보도/공시',t.baselinePriceSourceUrl));
  if(t.priceSourceUrl)li.append(el('span','',' · '),link(t.priceEvidence?'종료일 종가 보고':'참고 종가 원천',t.priceSourceUrl));
  if(t.priceCheckedOn)li.append(el('span','',' · 공개 종가 확인 '+t.priceCheckedOn));
  if(t.priceCrossCheck){const q=t.priceCrossCheck;li.append(el('span','',q.note?' · '+q.note+' ':' · 12/29 보관 참고 '+num(q.old)+' / 같은 정규장 종가 대조 '+num(q.confirmed)+' (별도 보존) '),link('공개 종가 대조',q.url));}
  if(t.transitionSourceUrl)li.append(el('span','',' · '+t.notBefore+' 이후 기준가격만 비교 '),link('법인 변경 근거',t.transitionSourceUrl));
  if(t.priceUnavailableReason)li.append(el('span','',' · '+t.priceUnavailableReason+' '),link(t.priceUnavailableLabel||'거래 종료 근거',t.priceUnavailableSourceUrl));list.append(li);
 }
 details.append(list);root.append(details);
 if(data.other.length){const rest=el('details');rest.append(el('summary','','기타 공시 항목 (주식 수에서 제외)'));for(const t of data.other)rest.append(el('p','muted',t.name+' · '+t.category+' · '+num(t.weight)+'%'));root.append(rest);}
}

// Separate exact reporting-date observations for the selected filing; not the
// current return and not a historical series built from today's holdings.
export function renderFilingDatePrices(root,data){
 const details=el('details');
 details.append(el('summary','','선택 공시판 기준일 종가 비교 '+data.date+' · '+(data.priceCount||0)+'/'+data.tiles.length+'개'));
 details.append(el('p','muted','공시 기준일과 같은 날짜의 기존 종가만 사후 참조. 당시 공개 가능 자료·펀드 수익률·전체 상승비율 아님.'));
 if(!data.priceCount){details.append(el('p','warning','동일 공시일 가격·선택 기간 기준가 또는 공시 접수 근거 확인 대기. 다른 날짜로 대체하지 않음.'));root.append(details);return;}
 details.append(el('p','muted',data.baseline+' → '+data.priceDate+' · 확인 비중 '+num(data.knownWeight)+'% · 상승 '+data.priceDirections.up+' / 하락 '+data.priceDirections.down+' / 보합 '+data.priceDirections.flat+' / 미확인 '+data.priceDirections.missing));
 for(const source of data.priceSources||[])details.append(link(source.label,source.url),el('p','muted','게시 생성일 '+(source.generatedOn||'미확인')));
 const rows=el('ul','phase15-members');
 for(const t of data.tiles.filter(t=>Number.isFinite(t.change)).sort((a,b)=>b.weight-a.weight)){
  const li=el('li','',t.ticker+' '+t.name+' · 공시 비중 '+num(t.weight)+'% · USD '+num(t.baselineClose)+' → '+num(t.priceClose)+' · '+num(t.change)+'%');
  if(t.mappingSourceUrl)li.append(el('span','',' · '),link('증권 식별 근거',t.mappingSourceUrl));if(t.priceSourceUrl)li.append(el('span','',' · 게시 생성일 '+(t.priceGeneratedOn||'미확인')+' '),link('참고 종가 원천',t.priceSourceUrl));rows.append(li);
 }
 details.append(rows);root.append(details);
}
// Compare actual reported weights, not prices or investor order flow.
export function renderSecCompositionComparison(root,data){
 const partial=data.status==='부분 공시 구성 비교',comparable=partial||data.status==='공시 구성 비교';
 const details=el('details');details.append(el('summary','','두 공시판 주식 구성 비교'+(comparable?' · '+data.matched.length+'개 식별 일치'+(partial?' (부분)':''):'')));
 if(!comparable){details.append(el('p','muted',data.detail+' · 이름으로 추정하지 않음'));root.append(details);return;}
 details.append(el('p','muted',data.previous.date+' ('+data.previous.count+'개) → '+data.current.date+' ('+data.current.count+'개) · 동일 원표 ID '+data.exactIdCount+' / ISIN·CUSIP 교차확인 '+data.verifiedAliasCount+(partial?' / 이전 보유 ID·후속 상장 주식 종류 확인 '+data.verifiedShareClassCount:'')),
  link('이전 SEC 원표',data.previous.sourceUrl),el('span','',' · '),link('후속 SEC 원표',data.current.sourceUrl),
  el('p','muted','비중 변화는 두 공시의 순자산 대비 비중 차이(%p). 동일 종목의 실제 수익률·매매·자금흐름·전체 상승비율이 아닙니다. 한 판에만 나타난 식별자는 편입·매도·상장폐지를 단정하지 않습니다.'));
 if(partial)details.append(el('p','warning','후속 연차보고서 증권 ID·접수 정확 시각 미확인. 이전 '+data.previousUnresolved+'개 / 후속 '+data.currentUnresolved+'개 식별 미확인; 한 판에만 존재하는지 판정하지 않음.'));
 const list=el('ul','phase15-members');
 for(const row of data.matched){
  const before=row.previous,after=row.current;
  const item=el('li','',after.name+' · '+(before.securityId||'원표 ID 미제공')+(before.securityId===after.securityId?'':' → '+(after.securityId||'후속 원표 ID 미제공'))+' · '+num(before.weight)+'% → '+num(after.weight)+'% · '+(row.weightChangePp>0?'+':'')+num(row.weightChangePp)+'%p');
  if(row.identitySource){item.append(el('span','',' · '),link(partial?'상장 주식 종류 확인':'ISIN·CUSIP 동일 증권 확인',row.identitySource.sourceUrl));if(row.identitySource.previousSourceUrl)item.append(el('span','',' · '),link('이전 원표 ID 확인',row.identitySource.previousSourceUrl));}
  list.append(item);
 }
 details.append(list);
 if(!partial)for(const [label,rows] of [['이전 판에만 있는 식별자',data.previousOnly],['후속 판에만 있는 식별자',data.currentOnly]]){
  details.append(el('h4','',label+' '+rows.length+'개'));
  const entries=el('ul','phase15-members');
  for(const row of rows)entries.append(el('li','',row.name+' · '+row.securityId+' · 해당 공시 비중 '+num(row.weight)+'%'));
  if(rows.length)details.append(entries);
 }
 root.append(details);
}
let selectedFund='SPY';

// Keep sector area proportional to the original weight. Label size is independent
// of weight: if a readable name cannot fit, give that sector a connected callout.
const sectorShortNames={'커뮤니케이션':'통신','경기소비재':'경기소비','필수소비재':'필수소비','유틸리티':'유틸','헬스케어':'헬스케어','반도체 장비':'반도체 장비','기타·미분류':'미분류','현금·파생':'현금·파생'};
const labelWidth=(s,font)=>[...s].reduce((w,c)=>w+(/[ -~]/.test(c)?.65:1)*font,0);
export function sectorMapLayout(rows,{compact=false}={}){
 const width=compact?340:1000,height=compact?300:435,font=compact?14:22,minFont=compact?13:18,padding=compact?5:7,gutter=compact?96:160;
 function place(mapWidth){
  return weightRectangles(rows,mapWidth,height).map(r=>{
   const short=sectorShortNames[r.name]||r.name;
   let label=null,size=font;
   for(const f of [font,minFont]){
    for(const name of new Set([r.name,short])){
     if(!label&&r.w>=labelWidth(name,f)+2*padding&&r.h>=f+2*padding){label=name;size=f;}
    }
   }
   return {...r,label,size,callout:!label,short};
  });
 }
 let mapWidth=width,tiles=place(mapWidth);
 if(tiles.some(r=>r.callout)){mapWidth=width-gutter;tiles=place(mapWidth);}
 const calls=tiles.filter(r=>r.callout).sort((a,b)=>(a.y+a.h/2)-(b.y+b.h/2)||a.x-b.x);
 const callSize=compact?13:18,gap=compact?23:30,margin=callSize;
 for(const [i,r] of calls.entries()){
  const center=r.y+r.h/2;
  r.label=labelWidth(r.name,callSize)<=gutter-17?r.name:r.short;r.size=callSize;
  r.labelY=Math.max(margin,center,i?calls[i-1].labelY+gap:margin);
 }
 // Fit the complete label stack without overlaps or changing the map geometry.
 for(let i=calls.length-1;i>=0;i--)calls[i].labelY=Math.min(calls[i].labelY,i===calls.length-1?height-margin:calls[i+1].labelY-gap);
 return {width,height,mapWidth,padding,tiles};
}
function renderSectorMap(id,sectorRows,changeText,basisText,select,compact){
 const {width,height,mapWidth,padding,tiles}=sectorMapLayout(sectorRows,{compact});
 const ns='http://www.w3.org/2000/svg',map=document.createElementNS(ns,'svg');
 map.classList.add('tracker-sector-map',compact?'tracker-sector-map-compact':'tracker-sector-map-wide');
 map.setAttribute('viewBox','0 0 '+width+' '+height);map.setAttribute('role','group');map.setAttribute('aria-label',id+' 섹터 비중');
 const add=(tag,attrs,text,parent=map)=>{const node=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));if(text!==undefined)node.textContent=text;parent.append(node);return node;};
 const fill=r=>!Number.isFinite(r.displayChange)?'#354158':Math.abs(r.displayChange)<=.1?'#46536a':heatColor(r.displayChange);
 for(const r of tiles){
  const title=r.name+' '+num(r.weight)+'% · '+changeText(r)+' · '+basisText(r)+' · 가격 '+r.known+'/'+r.comparable;
  const g=add('g',{tabindex:0,role:'button','aria-label':title});
  // The very small cash/derivative allocation must not disappear under padding.
  const inset=Math.min(1,r.w/5,r.h/5);
  add('rect',{x:r.x+inset,y:r.y+inset,width:r.w-2*inset,height:r.h-2*inset,rx:Math.min(5,r.w/4,r.h/4),fill:fill(r)},undefined,g);
  add('title',{},title,g);
  g.onclick=()=>select(r);g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(r);}};
 }
 // Draw all connector lines before labels, above the rectangles. Short names
 // remain inside tiles where possible; callout text is never just a number.
 for(const r of tiles.filter(r=>r.callout)){
  const x=r.x+r.w/2,y=r.y+r.h/2;
  add('path',{d:'M'+x+' '+y+'L'+(mapWidth+9)+' '+r.labelY,stroke:'#d0dcec','stroke-opacity':'.85','stroke-width':compact?1:1.5,fill:'none','pointer-events':'none','aria-hidden':true,class:'tracker-sector-leader'});
  add('circle',{cx:x,cy:y,r:compact?1.6:2.5,fill:'#f2f6fd','pointer-events':'none','aria-hidden':true});
 }
 for(const r of tiles){
  const call=r.callout,center=r.x+r.w/2,change=Number.isFinite(r.displayChange)?changeText(r)+(r.displayBasis==='proxy'?'†':'*'):'미확인',subSize=compact?12:16;
  const showChange=!call&&r.w>=labelWidth(change,subSize)+2*padding&&r.h>=r.size+subSize+2*padding+8;
  const text=add('text',{x:call?mapWidth+12:center,y:call?r.labelY:r.y+r.h/2-(showChange?subSize/2+2:0),'dominant-baseline':'central','text-anchor':call?'start':'middle',fill:'#f2f6fd','font-size':r.size,'font-weight':700,'aria-hidden':true,class:call?'tracker-sector-callout':'tracker-sector-name'},r.label);
  if(call){text.style.cursor='pointer';text.onclick=()=>select(r);}else{text.setAttribute('pointer-events','none');}
  if(showChange)add('text',{x:center,y:r.y+r.h/2+r.size/2+3,'dominant-baseline':'central','text-anchor':'middle',fill:'#e2e8f0','font-size':subSize,'pointer-events':'none','aria-hidden':true},change);
 }
 return map;
}

function compactHeatmap(root,data,id,trends,period){
 const actual=data.tiles.filter(t=>Number.isFinite(t.change)),n=actual.length,total=data.tiles.length;
 const values=[['상승',actual.filter(t=>t.change>.1).length,'#29b46b'],['보합',actual.filter(t=>Math.abs(t.change)<=.1).length,'#94a3b8'],['하락',actual.filter(t=>t.change<-.1).length,'#ef646d']];
 const weight=actual.reduce((s,t)=>s+t.weight,0);
 const note=el('p','muted',(data.date?data.date+' 구성 · ':'')+(data.baseline&&data.priceDate?data.baseline+' → '+data.priceDate:data.priceDate||'가격일 미확인')+' · '+n+'/'+total+'종목 가격 확인 ('+num(weight)+'% 비중 · '+num(100*n/Math.max(1,total))+'% 종목)'+(data.compositionScope==='top'?' · 상위 구성':'')+(data.totalMembers>total?' / 전체 '+data.totalMembers:''));
 const strip=el('div','tracker-breadth-strip'),legend=el('div','tracker-breadth-legend');
 for(const [name,count,color] of values){const bit=el('span');bit.style.background=color;bit.style.width=(n?count/n*100:0)+'%';strip.append(bit);const item=el('span','',name+' '+(n?Math.round(count/n*100)+'%':'—')+' ('+count+'종목)');item.style.color=color;legend.append(item);}
 const detail=el('details','tracker-details');detail.append(el('summary','','구성·비교 기준 및 출처'));
 const svg=root.querySelector('svg');
 for(const node of [...root.childNodes])if(node!==svg&&node.tagName!=='DETAILS')detail.append(node);
 root.prepend(note);const excluded=data.tiles.filter(t=>!Number.isFinite(t.change)&&t.priceUnavailableReason), unknown=total-n-excluded.length;const coverage=el('small','muted',n<total?'확인 종목 기준 · 가격 미확인 '+unknown+' · 비교 제외 '+excluded.length+' (보합 제외)':'보합 ±0.1% · 등락률 기준');if(svg)svg.after(strip,legend,coverage);else root.append(strip,legend,coverage);if(data.baseline&&data.date&&data.baseline<data.date){coverage.textContent+=' · 사후 비교 · 당시 구성/ETF 수익률 아님';}root.append(detail);
 if(excluded.length){const ex=el('details','tracker-details');ex.append(el('summary','','비교 제외 '+excluded.length+'개 · 거래 종료/구성 변경 등'));for(const t of excluded)ex.append(el('p','muted',(t.ticker||t.name)+' · '+t.priceUnavailableReason+' '),link(t.priceUnavailableLabel||'거래 종료 근거',t.priceUnavailableSourceUrl));root.append(ex);}
 for(const g of svg?.querySelectorAll('g')||[]){const title=g.querySelector('title');if(title&&/미확인|자료 없음/.test(title.textContent)){const r=g.querySelector('rect');if(r)r.setAttribute('fill','#263141');}}
 const snapshot=sectorSnapshot(id,trends,period,data.priceDate,data.baseline);
 if(!snapshot)return;
 const stockDetails=el('details','tracker-details');stockDetails.append(el('summary','','공시 구성종목별 히트맵'));if(svg){svg.before(stockDetails);stockDetails.append(svg);}else{stockDetails.append(el('p','muted','구성종목 가격 비교 미확보'));root.append(stockDetails);}
 const result=sectorPriceCoverage(snapshot,data),sectorRows=result.rows;
 const changeText=r=>Number.isFinite(r.displayChange)?(r.displayChange>0?'+':'')+num(r.displayChange)+'%':'등락 미확인';
 const basisText=r=>r.displayBasis==='proxy'?'대표 ETF 참고':r.displayBasis==='filing-estimate'?'공시 비중 가중 추정':'비교 불가';
 const head=el('p','tracker-map-note','섹터 비중 '+snapshot.date.slice(5)+' · 회색: 등락 미확인 · * 공시 추정 / † 대표 ETF');
 const selection=el('div','tracker-sector-selection');const all=el('details','tracker-details');all.append(el('summary','','전체 섹터 비중 및 출처'),link(snapshot.source,snapshot.url));
 const select=r=>{
  selection.replaceChildren(el('strong','',r.name+' · '+num(r.weight)+'% · '+changeText(r)+' · '+basisText(r)));
  const members=r.members;
  if(!members.length){selection.append(el('small','muted','공시 구성의 개별 섹터 분류 미확보'));return;}
  const memberDetail=el('details','tracker-details tracker-member-detail');
  memberDetail.append(el('summary','','구성종목 '+members.length+'개 보기 · 종가 '+r.known+'/'+r.comparable));
  const list=el('div','tracker-member-list');
  for(const t of members){const row=el('div','tracker-member-row'),name=el('span','',t.ticker||t.name),w=el('span','',num(t.weight)+'%'),chg=el('strong',Number.isFinite(t.change)?t.change>.1?'positive':t.change<-.1?'negative':'muted':'muted',Number.isFinite(t.change)?(t.change>0?'+':'')+num(t.change)+'%':'미확인');name.title=t.name;row.append(name,w,chg);list.append(row);}
  memberDetail.append(list,el('small','muted',data.date+' 공시 · '+(data.baseline||'—')+' → '+(data.priceDate||'—')));selection.append(memberDetail);
 };
 const keyLegend=el('div','tracker-map-key');
 const wideMap=renderSectorMap(id,sectorRows,changeText,basisText,select,false),compactMap=renderSectorMap(id,sectorRows,changeText,basisText,select,true);
 for(const r of sectorRows.slice().sort((a,b)=>b.weight-a.weight)){
  const key=el('button','tracker-map-key-item',r.name+' '+num(r.weight)+'% · '+changeText(r)+(r.displayBasis==='proxy'?'†':r.displayBasis==='filing-estimate'?'*':''));key.type='button';key.onclick=()=>select(r);keyLegend.append(key);
  const row=el('p','muted',r.name+' · '+num(r.weight)+'% · '+changeText(r)+' · '+basisText(r)+' · 가격 '+r.known+'/'+r.comparable);all.append(row);
 }
 all.append(el('p','muted','* 추정: '+(data.date||'미확인')+' 공시 유효 비교 종목의 비중 가중 종가 등락. 최신 섹터 비중이나 실제 섹터 지수 수익률이 아니며, 거래 종료·다른 분류 및 가격 미확인 종목은 0으로 보지 않음.'));
 if(result.unassigned.length||result.ambiguous.length){
  all.append(el('p','muted','표시 섹터 외/분류 불명 '+result.unassigned.length+' · 중복 분류 '+result.ambiguous.length));
  for(const t of [...result.unassigned,...result.ambiguous]){const ref=SECTOR_CLASSIFICATION_REFERENCE[t.ticker];const row=el('p','muted',(t.ticker||t.name)+' · '+(t.priceUnavailableReason||'현재 표시 섹터와 별도 또는 분류 미확인'));if(ref)row.append(link('공개 회사 분류',ref.source));all.append(row);}
 }
 for(const [ticker,ref] of Object.entries(SECTOR_CLASSIFICATION_REFERENCE))if(data.tiles.some(t=>t.ticker===ticker))all.append(link(ticker+' 회사 분류 · '+ref.checkedOn,ref.source));
 root.prepend(note,head,wideMap,compactMap,keyLegend,selection);stockDetails.before(all);
 const ref=FUND_CURRENT_REFERENCE[id];
 if(ref&&(!data.date||data.date<ref.date)){
  const latest=el('p','muted',ref.date+' '+ref.scope+' '+ref.count+'개 · 아래 가격 확보율은 '+(data.date||'별도')+' 구성 기준 · ');latest.append(link(ref.source+' · 보고',ref.url));detail.append(latest);
 }
 if(id==='QQQ'&&data.date)for(const event of [QQQ_OCT_CHANGE,QQQ_INDEX_CHANGE].filter(e=>data.date<e.effective)){
  const rows=qqqIndexAdditionPrices(trends,data.baseline,data.priceDate,event),confirmed=rows.filter(r=>Number.isFinite(r.change)).length;
  const d=el('details','tracker-details');d.append(el('summary','',event.effective.slice(5)+' 나스닥100 편입 '+rows.length+'종목 · 종가 비교 '+confirmed+'/'+rows.length),el('p','muted','편입 '+event.added.join(' · ')+' / 편출 '+event.removed.join(' · ')+' · '+event.published+' 발표 · ETF 최신 비중/전체 구성으로 대체하지 않음'),link(event.source+' · 보고',event.url));
  for(const r of rows){const row=el('p','muted',r.ticker+' · '+(r.close===null?'종가 미확인':'$'+num(r.close))+' · '+(Number.isFinite(r.change)?(r.change>0?'+':'')+num(r.change)+'%':'기간 비교 미확인')+' · '+(r.baseline||'—')+' → '+(r.current||'—'));if(r.url)row.append(link(' · '+r.source+' (보고)',r.url));if(r.baselineUrl&&r.baselineUrl!==r.url)row.append(link(' · 비교 시작가 출처',r.baselineUrl));d.append(row);}
  stockDetails.before(d);
 }
 const roster=FUND_SECONDARY_ROSTERS[id];
 if(roster&&data.date===roster.oldDate){
  const d=el('details','tracker-details'),matched=roster.oldTickerMatches+roster.additionTickerMatches;
  d.append(el('summary','',roster.date+' 보유 목록 · 주식 티커 대조 '+matched+'/'+roster.tickerCount),
   el('p','muted',roster.count+'개 공개 보유 항목 · 기존 공시 '+roster.oldTickerMatches+'개 + 공식 신규 편입 '+roster.additionTickerMatches+'개 · 파생상품 등 '+roster.otherPositions+'개 별도'),
   el('small','muted','표시된 일치 종목 비중 합계 '+num(roster.matchedWeight)+'% (반올림 공개값) · '+roster.checked+' 원자료 제공처 확인일 · 보고/2차 · 기존 가격 확보율과 별도, 실제 최신 가격 및 증권 동일성 미확정'),
   link(roster.source,roster.url));
  stockDetails.before(d);
 }
 if(id==='SPY'){
  if(ref&&Number.isFinite(ref.topTenWeight)){
   const current=el('details','tracker-details');
   current.append(el('summary','','최신 SPY 보유 확인 · '+ref.date+' · 상위 10종목 '+num(ref.topTenWeight)+'%'),
    el('p','muted',ref.topTenKind+' · 반올림된 운용사 공개 비중 합계 · 최신 전체 원표 다운로드 미확보, 개별 구성·가격 확보율은 아래 기존 공시 기준과 별도'),
    link(ref.source+' · 최신 보유내역 (보고)',ref.url),link('전체 보유내역 원표 (운용사 XLSX)',ref.downloadURL));
   const r=SPY_SECONDARY_ROSTER;
   current.append(el('p','tracker-insight',r.date+' 보유 목록 '+r.count+'개 확보 · 티커·공식 변경 대조 '+(r.oldTickerMatches+r.additionTickerMatches+r.renamedTickerMatches)+'/'+r.count+' ('+num(r.matchedWeight)+'% 비중)'),
    el('small','muted','기존 공시 '+r.oldTickerMatches+'개 + 공식 신규 편입 '+r.additionTickerMatches+'개 + 공식 티커 변경 '+r.renamedTickerMatches+'개 · 표시 비중 합계(반올림) · 최신 전체 가격/증권 ID 미대조 · '+r.checked+' 원자료 제공처 확인일'),
    el('small','muted','티커·종목명 불일치 '+r.unresolved.length+'개: '+r.unresolved.map(x=>x.ticker+' ('+x.reference+')').join(' · ')+' · 원본 확인 전 보유/가격 계산 미반영'),
    link(r.source+' · '+r.kind,r.url),link('공개 CSV 원본',r.csvURL));
   for(const event of SPY_SYMBOL_CHANGES)current.append(el('small','muted',event.from+' → '+event.to+' · '+event.effective+' 변경 · 공식 근거'),link(event.source+' · 보고',event.url));
   for(const unresolved of r.unresolved)if(unresolved.url)current.append(link(unresolved.ticker+' 보통주 거래 종료 · 거래소 보고',unresolved.url));
   stockDetails.before(current);
  }
  const rows=spyIndexAdditionPrices(trends,data.baseline,data.priceDate,data.date);
  if(rows.length){
   const confirmed=rows.filter(r=>Number.isFinite(r.change)).length,d=el('details','tracker-details');
   d.append(el('summary','','S&P 500 신규 편입 '+rows.length+'종목 · 종가 비교 '+confirmed+'/'+rows.length),el('p','muted','기존 공시 이후 공식 지수 변경 · 최신 ETF 보유 비중 아님 · 편입 전 가격도 포함할 수 있음'));
   for(const r of rows){
    const row=el('p','muted',r.ticker+' · '+r.sector+' · '+r.effective+' 편입 / '+r.removed+' '+r.removedEffective+' 편출 · '+(r.close===null?'종가 미확인':'$'+num(r.close))+' · '+(Number.isFinite(r.change)?(r.change>0?'+':'')+num(r.change)+'%':'기간 비교 미확인')+' · '+(r.baseline||'—')+' → '+r.current);
    row.append(link(' · S&P DJI '+r.published+' 발표 (보고)',r.url));if(r.priceUrl)row.append(link(' · '+r.priceSource+' (보고)',r.priceUrl));d.append(row);
   }
   stockDetails.before(d);
  }
 }
 const breadth=INDEX_BREADTH[id];
 if(breadth){
  const b=el('div','tracker-index-breadth');
  b.append(el('strong','','최근 공개 일간 참여도 · '+breadth.date),el('p','muted','상승 '+breadth.up+' ('+num(100*breadth.up/breadth.total)+'%) · 하락 '+breadth.down+' ('+num(100*breadth.down/breadth.total)+'%) · '+(breadth.flat===null?'기타 '+(breadth.total-breadth.up-breadth.down)+' (보합 미확인)':'보합 '+breadth.flat)+' · 가격 확인 '+breadth.total+'개'),el('small','muted','최근 1거래일 공개 지수 표본 · 선택 기간·ETF 공시 구성 및 ±0.1% 보합 기준과 별도'),link(breadth.source,breadth.url));detail.append(b);
 }
 const disclosures=el('details','tracker-details tracker-heatmap-disclosures');disclosures.append(el('summary','','공시·구성 변경·출처 상세'));
 for(const child of [...root.children])if(child.tagName==='DETAILS')disclosures.append(child);
 root.append(disclosures);
 select(sectorRows.reduce((a,b)=>a.weight>b.weight?a:b));
}
export function renderEtfSections(roots,state,period){
 const views=new Map();
 for(const id of ETF_IDS){const root=roots[id];if(!root)continue;
  const archive=state.etfArchive;
  const data=archive?etfArchiveView(id,archive.log,archive.priceSeries||state.trends?.series||new Map(),period,{routes:archive.routes,knownAt:archive.knownAt,priceAsOf:archive.priceAsOf?.[id]??null,stale:state.trends?.stale||new Set()}):etfHeatmap(id,null,state.trends?.series||new Map(),period);
  const filing=!data.tiles.length?supplementFilingPrices(referenceSecPrices(secFilingView(id),state.trends,period,{portfolioPrices:state.portfolioPrices,watchPrices:state.watchYahooPrices}),state.trends):null;
  if(filing?.tiles.length){
   const saved=Object.entries(STORED_FILING_COMPARISONS).filter(([date,bases])=>date<filing.priceDate&&bases[period]&&(period!=='6m'||id==='QQQ')).map(([date,bases])=>supplementFilingPrices(referenceSecPrices(secFilingView(id),state.trends,period,{portfolioPrices:state.portfolioPrices,watchPrices:state.watchYahooPrices,storedComparison:{date,baseline:bases[period]}}),state.trends));
   // The primary display always remains the latest. Only a better covered, exact
   // historical comparison can be selected; ties prefer the more recent archive.
   const alternate=saved.filter(v=>v.priceCount>filing.priceCount).sort((a,b)=>b.priceCount-a.priceCount||b.priceDate.localeCompare(a.priceDate))[0]??null;
   const show=(display)=>{
    renderSecFiling(root,display);renderFilingDatePrices(root,referenceSecPrices(display,state.trends,period,{priceAtFilingDate:true,portfolioPrices:state.portfolioPrices}));renderBreadthHistory(root,display);
    for(const older of display.previousFilings||[]){
     const historic=referenceSecPrices(older,state.trends,period,{priceAtFilingDate:true,portfolioPrices:state.portfolioPrices});
     const section=el('details');section.append(el('summary','','이전 공시 구성 '+older.date+' (당시 비중 · '+(historic.priceCount?'공시일 가격 '+historic.priceCount+'/'+historic.tiles.length+'개 참고':'가격 비교 없음')+')'));
     const body=el('div');renderSecFiling(body,historic);section.append(body);root.append(section);
     renderSecCompositionComparison(root,compareSecComposition(display,older));
    }
    compactHeatmap(root,display,id,state.trends,period);
    if(alternate){
     const archived=display===alternate,other=archived?filing:alternate;
     const row=el('div','tracker-etf-tabs tracker-heatmap-compare');
     const b=el('button','',(archived?'최신':'기존 확인')+' '+other.priceDate.slice(5)+' · '+other.priceCount+'/'+other.tiles.length+' 보기');
     b.type='button';b.setAttribute('aria-pressed',String(archived));b.onclick=()=>show(other);
     row.append(el('small','muted',archived?'과거 확인분 · 최신 아님':'최신 확인분'),b);
     root.prepend(row);
    }
   };
   show(filing);views.set('heatmap_'+id.toLowerCase(),filing);
  }
  else {renderEtfHeatmap(root,data);renderBreadthHistory(root,data);views.set('heatmap_'+id.toLowerCase(),data);compactHeatmap(root,data,id,state.trends,period);}
 }
 const host=document.getElementById('phase15Heatmaps');if(host){host.querySelector('.tracker-etf-tabs')?.remove();const tabs=el('div','tracker-etf-tabs');
 const activate=id=>{selectedFund=id;for(const k of ETF_IDS){const card=roots[k]?.parentElement;if(card)card.hidden=k!==id;}for(const button of tabs.children)button.setAttribute('aria-pressed',String(button.textContent===id));};
 for(const id of ETF_IDS){const b=el('button','',id);b.type='button';b.onclick=()=>activate(id);tabs.append(b);}host.prepend(tabs);activate(selectedFund);}
 return views;
}

// All bars share the same observed index comparison dates. Unknown remains explicit, never zero.
export function renderSectorComparison(root,items,trends,period){
 root.replaceChildren();const data=sectorComparison(items,trends,period);
 root.append(el('h3','','11개 대표 ETF 기간별 종가 변화'),el('p','muted',data.asOf?'공통 비교일 '+data.baseline+' → '+data.asOf+' · 비교 가능 '+data.known+'/11':'동일 비교일 확인 대기 · 11개 개별 히트맵은 아래에 유지'),link('기존 게시자료',data.sourceUrl));
 const max=Math.max(1,...data.rows.filter(r=>Number.isFinite(r.change)).map(r=>Math.abs(r.change)));
 for(const row of data.rows){
  const line=el('div','phase15-sector-compare-row');line.append(el('span','',row.label+' '+row.ticker));
  const track=el('div','phase15-sector-compare-track');
  if(row.change!==null){const bar=el('div',row.change<0?'phase15-sector-compare-negative':'phase15-sector-compare-positive');
   const width=Math.abs(row.change)/max*50;bar.style.width=width+'%';bar.style.left=(row.change<0?50-width:50)+'%';track.append(bar);}
  line.append(track,el('span','',row.change===null?row.status:(row.change>0?'+':'')+num(row.change)+'%'));root.append(line);
 }
 root.append(el('p','muted','대표 ETF 종가 변화 비교 · 업종 지수/총수익률/투자 권고 아님 · Yahoo 종가 (주식분할 반영·배당 제외)'));
}


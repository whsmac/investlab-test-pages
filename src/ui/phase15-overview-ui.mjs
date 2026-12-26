import {closeBriefing,groupChanges,etfHeatmap,weightRectangles,ETF_IDS} from '../market/phase15-analytics.mjs';
import {heatColor} from '../market/market-trends-model.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const num=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'—';
const ch=c=>c?(c.value>0?'+':'')+num(c.value)+' '+c.unit:'—';
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderCloseBriefing(root,items){
 const data=closeBriefing(items);root.replaceChildren();
 root.append(el('p','muted','기존 종가 기반 부분 요약 · 뉴스/시장 원인 분석 아님'));
 if(!data.current){root.append(el('p','warning',data.status+' · S&P 500과 나스닥100의 동일 관측일·비교일 자료 필요'));return data;}
 root.append(el('strong','',data.direction),el('p','muted','공통 관측일 '+data.current+' · 직전 '+data.baseline+' · 거래소 캘린더 확인 전'));
 for(const l of data.lines){const row=el('div','phase15-summary-line');row.append(el('span','',l.label),el('span','',num(l.value)+' '+l.unit+' / '+ch(l.change)),link(l.source,l.sourceUrl));root.append(row);}
 root.append(el('p','muted','다우·나스닥종합·시장 뉴스, 연준 발언, 상승·하락 원인 미확인. 종가 변동은 배당 미포함.'));return data;
}
export function renderGroupChanges(root,items,period){
 root.replaceChildren();
 root.append(el('p','muted','색은 각 항목의 변화 방향만 의미합니다. 단위·기준일이 다른 항목으로 투자판단 점수나 합산 수익률을 계산하지 않습니다.'));
 for(const g of groupChanges(items,period)){const group=el('section','phase15-direction-group');group.append(el('h3','',g.label));const grid=el('div','phase15-direction-grid');
  for(const t of g.tiles){const a=el('a','phase15-direction-tile direction-'+t.direction);a.href='#indicator-'+t.id;a.append(el('strong','',t.label),el('span','',ch(t.change)),el('small','',t.change?t.baseline+' → '+t.asOf:t.status));grid.append(a);}
  group.append(grid);root.append(group);
 }
}
export function renderEtfHeatmap(root,data){
 root.replaceChildren();
 if(!data.tiles.length){root.append(el('p','warning',data.detail),el('p','muted','구성 비중·가격 관측일·등락 종목 수를 확보한 뒤 표시합니다. 기존 11업종은 대체하지 않습니다.'));return;}
 const b=data.breadth;
 root.append(el('p','muted','구성비 '+data.date+' · 비교일 '+(data.baseline||'미확인')+' · 판본 '+data.version),link(data.source,data.sourceUrl),
 el('p','', '상승 '+b.up+' · 하락 '+b.down+' · 보합 '+b.flat+' · 미확인 '+(b.total-b.known)),
 el('p','muted','가격 확인 '+b.known+'/'+b.total+'종목 · '+num(b.knownWeight)+'% 비중 · 기타/미배정 '+num(data.unallocated)+'%'));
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
// There is deliberately no external holdings loader until exact source, rights, date and canonical route are approved.
export function renderEtfSections(roots,state,period){
 for(const id of ETF_IDS){const root=roots[id];if(root)renderEtfHeatmap(root,etfHeatmap(id,null,state.trends?.series||new Map(),period));}
}

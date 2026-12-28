import {MEMORY_RECEIPT,MEMORY_QUARTERS,MEMORY_Q3_DIRECTION,sameProductReferences} from '../market/phase15-memory-same-product-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const kinds={reported:'보고',estimate:'추정(E)',forecast:'전망(F)'};
const num=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
function range(c){return (c.approximate?'약 ':'')+num(c.lowPct)+'~'+num(c.highPct)+'%';}
function plot(p){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 480 190');svg.setAttribute('role','img');svg.setAttribute('aria-label',p.label+' 전분기 대비 공개 범위 (분기별 판본, 보간 없음)');
 const put=(t,attrs,txt)=>{const n=document.createElementNS(ns,t);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,String(v)));if(txt!==undefined)n.textContent=txt;svg.append(n);return n;};
 const valid=p.cells.filter(c=>c.state==='available'),values=valid.flatMap(c=>[c.lowPct,c.highPct]);const lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1,pad=span*.12;
 const y=v=>15+(hi+pad-v)/(span+2*pad)*130,x=i=>58+74*i;
 put('line',{x1:28,x2:462,y1:y(0),y2:y(0),stroke:'#94a3b8','stroke-dasharray':'4 4'});put('text',{x:24,y:y(0)+3,'text-anchor':'end','font-size':10,fill:'currentColor'},'0%');
 p.cells.forEach((c,i)=>{
  const xx=x(i);put('text',{x:xx,y:165,'text-anchor':'middle','font-size':10,fill:'currentColor'},MEMORY_QUARTERS[i].replace('202','’2'));
  if(c.state!=='available'){put('text',{x:xx,y:150,'text-anchor':'middle','font-size':9,fill:'currentColor'},'미확인');return;}
  const clr=c.kind==='reported'?'#58d6c3':'#e9b96e';
  const bar=put('line',{x1:xx,x2:xx,y1:y(c.lowPct),y2:y(c.highPct),stroke:clr,'stroke-width':6,'stroke-dasharray':c.kind==='reported'?'none':'4 3'});
  const tip=document.createElementNS(ns,'title');tip.textContent=[c.quarter,p.label,range(c),kinds[c.kind],c.sourceDate,'TrendForce'].join(' · ');bar.append(tip);
  for(const v of [c.lowPct,c.highPct])put('line',{x1:xx-5,x2:xx+5,y1:y(v),y2:y(v),stroke:clr,'stroke-width':1.5});
  put('text',{x:xx,y:Math.max(10,y(c.highPct)-7),'text-anchor':'middle','font-size':10,fill:'currentColor'},range(c));
 });
 put('text',{x:240,y:184,'text-anchor':'middle',fill:'currentColor','font-size':10},'실선 보고 · 점선 추정/전망 · 인접 판본 연결 없음');
 return svg;
}
export function renderMemorySameProduct(reader,privateFacts,{band=false}={}){
 const s=reader.view(),v=sameProductReferences(privateFacts,s),root=el('details','phase15-detail');root.dataset.detailKey='memory-same-product-'+(band?'band':'table');root.open=s.status==='ready';
 root.append(el('summary','','동일 품목 분기 비교 · 일반 DRAM / 전체 NAND ('+v.available+'/11 참고 범위)'),el('p','muted','분기별 TrendForce 공개 보고·추정·전망. 서로 다른 발표판이며 실제 체결가 또는 트래커 동일 원표 아님.'));
 if(!band){const input=el('input'),label=el('label','',' 개인 공개 보고 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-memory-same-product-file';label.htmlFor=input.id;label.append(input);root.append(label);
  const open=el('button','','개인 자료 열기'),clear=el('button','','해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear);
 }
 root.append(el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready')root.append(el('p','muted','신규 참고 '+v.newAvailable+'/4 · 기존 B140 복원 '+v.existingAvailable+'/7 · 입수 '+MEMORY_RECEIPT.retrievedOn+' · 장치 읽기 '+s.readAt));
 if(band){for(const p of v.rows)root.append(el('h4','',p.label),plot(p));}
 else for(const p of v.rows){root.append(el('h4','',p.label));const table=el('table','phase15-table'),head=el('thead'),tr=el('tr');for(const n of ['대상분기','범위 / 성격','발표판'])tr.append(el('th','',n));head.append(tr);table.append(head);const tbody=el('tbody');
  for(const c of p.cells){const tr=el('tr'),date=el('td','',c.quarter),value=el('td','',c.state==='available'?range(c)+' · '+kinds[c.kind]:c.state),src=el('td');if(c.articleUrl){src.append(link(c.sourceDate+' · '+c.printed,c.articleUrl));if(c.tableUrl)src.append(el('span','',' · '),link('공개 원표',c.tableUrl));}if(c.newer)src.append(el('p','warning','후속 보도 '+c.newer+' · 재판정 필요'));tr.append(date,value,src);tbody.append(tr);}
  table.append(tbody);const scroll=el('div','phase15-table-scroll');scroll.append(table);root.append(scroll);}
 const direction=el('p','muted','일반 DRAM 2026-Q3 사후 상승 방향 보고 · 정확 범위 미공개. 9/30 추정 범위는 수정하지 않음. ');
 direction.append(link(MEMORY_Q3_DIRECTION.sourceDate+' 기사',MEMORY_Q3_DIRECTION.url),el('span','',' · '),link(MEMORY_Q3_DIRECTION.corroborationDate+' 보고서 수정판 소개',MEMORY_Q3_DIRECTION.corroboration));root.append(direction);
 root.append(el('p','warning','서버 DRAM·기업용 SSD 대체 금지 · 일반 DRAM 2027-Q2 확인값 없음 · 정식 11칸 및 실제 갱신/수용에 합산하지 않음. 파일 선택 없이 신규 수치 미표시.'));
 return root;
}

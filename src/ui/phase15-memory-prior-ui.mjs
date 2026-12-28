import {MEMORY_PRIOR_RECEIPT,memoryQ1RevisionRows} from '../market/phase15-memory-prior-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(text,url)=>{const a=el('a','muted',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const num=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
const signed=n=>(n>0?'+':'')+num(n);
export function renderMemoryPrior(reader,existing){
 const s=reader.view(),rows=memoryQ1RevisionRows(s,existing.view()),root=el('details','phase15-detail');root.dataset.detailKey='memory-q1-prior';root.open=s.status==='ready';
 root.append(el('summary','','2026년 1분기 계약가격 전망 수정 이력'),el('p','muted','TrendForce 일반 DRAM·전체 NAND 같은 품목의 초기 전망, 수정 전망, 기존 B173 후기 판본 비교. 혼합 서버 DRAM·기업용 SSD와 다른 정의, 실제 체결/정식 트래커 원표 아님.'));
 const label=el('label','',' 개인 초기 전망 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-memory-prior-file';label.htmlFor=input.id;label.append(input);
 const open=el('button','','초기 전망 열기'),clear=el('button','','초기 전망 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(label,open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready')root.append(el('p','muted','입수 '+MEMORY_PRIOR_RECEIPT.retrievedOn+' · 장치 읽기 '+s.readAt+' · 정확 관측일/원천 공표시각 미확인'));
 for(const {product,editions} of rows){
  root.append(el('h4','',product==='conventional_dram'?'일반 DRAM':'전체 NAND Flash'));
  const table=el('table','phase15-table'),head=el('thead'),tr=el('tr');for(const v of ['발표판','QoQ 범위','직전 판본 대비 양끝 차이'])tr.append(el('th','',v));head.append(tr);table.append(head);
  const body=el('tbody');
  for(const v of editions){const row=el('tr'),src=el('td');src.append(link(v.sourceDate+' · '+v.kind,v.url));
   row.append(src,el('td','',v.lowPct===null?'개인 자료 미복원':num(v.lowPct)+'~'+num(v.highPct)+'%'),el('td','',v.lowDelta===null?'—':signed(v.lowDelta)+' / '+signed(v.highDelta)+' pp'));body.append(row);}
  table.append(body);const scroll=el('div','phase15-table-scroll');scroll.append(table);root.append(scroll);
 }
 root.append(el('p','warning','범위 양끝 차이는 발표판 간 변경이며 실제 가격 수익률·오차 확정 아님. 후기 판본은 B173 원본 열기 필요. 정식 11칸과 분리.'));
 return root;
}

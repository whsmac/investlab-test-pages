import {GPU_POET_MONTHLY_RECEIPT,GPU_POET_MONTHLY_COORDS,gpuPoetMonthlyWindow} from '../market/phase15-gpu-poet-monthly-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const usd=n=>n.toLocaleString('ko-KR')+' USD';
function chart(rows){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),W=400,H=180,L=48,R=12,T=12,B=31;
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','GPU Poet 월별 호가 추정 보고 중심 표시값과 일별 표시값 범위; 12월 부분 보고');
 const add=(t,a,txt)=>{const n=document.createElementNS(ns,t);for(const [k,v] of Object.entries(a))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;svg.append(n);return n;};
 const m=Math.max(...rows.map(r=>r.maxDayUsd))*1.08,w=(W-L-R)/rows.length,y=v=>T+(m-v)/m*(H-T-B);
 for(let i=0;i<=4;i++){const v=m*i/4;add('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#34415b'});add('text',{x:L-4,y:y(v)+3,'text-anchor':'end','font-size':9,fill:'#b4c1d6'},'$'+Math.round(v/1000)+'k');}
 for(const [i,r] of rows.entries()){const x=L+w*(i+.5),partial=r.status==='partial-month',color=partial?'#d8b85b':'#729ec8';
  add('line',{x1:x,x2:x,y1:y(r.minDayUsd),y2:y(r.maxDayUsd),stroke:color,'stroke-width':3,'stroke-dasharray':partial?'3 2':'none'});add('circle',{cx:x,cy:y(r.summaryUsd),r:4,fill:color,stroke:partial?'#fff1b6':'none'});add('text',{x,y:H-12,'text-anchor':'middle','font-size':9,fill:'#b4c1d6'},r.month.slice(5)+'월');}
 return svg;
}
export function renderGpuPoetMonthly(reader,period,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='gpu-poet-monthly';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','GPU Poet H100 PCIe 월별 호가 보고'),el('p','muted','2026년 1~12월 공개 보고 · eBay 일별 최저 호가 3개의 평균을 기준으로 제공자가 표시한 월별 요약 및 범위. 호가 기반 추정이며 체결가 아님. 12월 부분 보고; 월 집계 산식·일별 표본수·발표일/실제 관측일 미확인.'),link('GPU Poet 12월 공개 보고',GPU_POET_MONTHLY_COORDS.at(-1).url));
 const label=el('label','','개인 GPU Poet 월별 보고 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-gpu-poet-monthly';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 자료 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){const v=gpuPoetMonthlyWindow(s.rows,period);root.append(el('p','muted','입수일 '+GPU_POET_MONTHLY_RECEIPT.retrievedOn+' · 파일 기록 '+GPU_POET_MONTHLY_RECEIPT.recordedAt+' · 장치 읽기 '+s.readAt),el('p','muted',v.status));if(v.rows.length){root.append(el('p','muted','점: 월별 제공자 표시값 · 세로선: 일별 표시값 범위 · 노랑: 부분월'),chart(v.rows));const t=el('table','phase15-table'),head=el('tr');for(const x of ['기준월 / 출처','월 표시값','일별 범위','구분'])head.append(el('th','',x));t.append(head);for(const r of v.rows){const tr=el('tr'),td=el('td');td.append(link(r.month,r.url));tr.append(td,el('td','',usd(r.summaryUsd)),el('td','',usd(r.minDayUsd)+'~'+usd(r.maxDayUsd)),el('td','',r.status==='partial-month'?'부분월 추정(보고)':'종료월 추정(보고)'));t.append(tr);}root.append(t);}}
 root.append(el('p','warning','개인 참고 · GPUDojo 최저 호가/Glass It 단일 상품/CCIR 실제 거래 집계와 병합 안 함 · 일별 원표 및 동일 트래커 판본 미확인 · 현재값/정식 갱신/수용 아님.'));
 return root;
}

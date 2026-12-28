import {NQ_ANNUAL_RECEIPT,NQ_ANNUAL_URL,NQ_ANNUAL_METHOD} from '../market/phase15-nq-annual-local-history.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const num=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
const link=(s,u)=>{const a=el('a','muted',s);a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a;};
function chart(rows){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),W=400,H=180,L=52,R=10,T=12,B=29;
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','NQ 비율조정 연도별 마지막 종가 · 2026년은 12월 24일까지 부분연도 · 일별 그래프 아님');
 const add=(tag,attrs,label)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;svg.append(n);return n;};
 const min=0,max=Math.max(...rows.map(r=>r.lastClose))*1.06,x=i=>L+(W-L-R)*i/(rows.length-1),y=v=>T+(max-v)/(max-min)*(H-T-B);
 for(let i=0;i<=4;i++){const v=max*(4-i)/4;add('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#34415b'});add('text',{x:L-5,y:y(v)+3,'text-anchor':'end','font-size':9,fill:'#b4c1d6'},num(Math.round(v)));}
 add('polyline',{points:rows.slice(0,-1).map((r,i)=>x(i)+','+y(r.lastClose)).join(' '),fill:'none',stroke:'#729ec8','stroke-width':2});
 const prior=rows.at(-2),last=rows.at(-1);add('line',{x1:x(rows.length-2),y1:y(prior.lastClose),x2:x(rows.length-1),y2:y(last.lastClose),stroke:'#d8b85b','stroke-dasharray':'4 3','stroke-width':2});
 for(const [i,r] of rows.entries()){
  const point=add('circle',{cx:x(i),cy:y(r.lastClose),r:r.status==='partial-year'?4:2.5,fill:r.status==='partial-year'?'#d8b85b':'#729ec8'});
  const tip=document.createElementNS('http://www.w3.org/2000/svg','title');tip.textContent=r.year+' · '+num(r.lastClose)+' · '+(r.asOf||'연도 내 마지막 거래일(정확 일자 미확인)');point.append(tip);
  if(i===0||i%4===0||i===rows.length-1)add('text',{x:x(i),y:H-10,'font-size':9,fill:'#b4c1d6','text-anchor':i===rows.length-1?'end':i===0?'start':'middle'},String(r.year)+(r.status==='partial-year'?'*':''));
 }
 return svg;
}
export function renderNqAnnualHistory(reader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='nq-annual-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','NQ 비율조정 연도별 장기 참고 이력'),el('p','muted','2008~2026년 공개 연도별 마지막 종가 요약 19개 · 롤 비율조정 연속선물(제공자 일별 정산 종가 기반) · 개별 월물 원정산가·Yahoo NQ=F·B151 미조정 여부 미확인 근월물과 비동등. 별도 연간 그래프, 일별 1일~3년 등락 미산출.'));
 root.append(link('MarketParquet 공개 연도별 표',NQ_ANNUAL_URL),link('롤 비율조정 정의',NQ_ANNUAL_METHOD));
 const input=el('input'),label=el('label','',' 개인 연도별 요약 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-nq-annual-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  root.append(el('p','muted','공개 집계 마지막 기준 '+NQ_ANNUAL_RECEIPT.sourceLast+' · 정확 공표일 미확인 · 입수 '+NQ_ANNUAL_RECEIPT.retrievedAt+' · 장치 읽기 '+s.readAt),el('p','muted','제공자 공시 4,787 일별 자료의 연간 요약 19개만 확보(일별 0행). 2026* 부분연도 · 과거 연도 정확 마지막 날짜 미확인.'),chart(s.rows));
  const details=el('details','phase15-detail');details.append(el('summary','','연도별 전체 19개 표'));const table=el('table','phase15-table'),head=el('tr');
  for(const n of ['연도','마지막 종가(포인트)','제공자 집계 거래일수','기준'])head.append(el('th','',n));table.append(head);
  for(const r of s.rows){const row=el('tr');for(const v of [String(r.year),num(r.lastClose),String(r.reportedTradingDays),r.asOf?'부분연도 '+r.asOf:'연도 내 마지막 거래일(정확 일자 미확인)'])row.append(el('td','',v));table.append(row);}details.append(table);root.append(details);
 }
 return root;
}

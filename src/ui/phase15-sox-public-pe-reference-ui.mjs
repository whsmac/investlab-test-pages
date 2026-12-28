import {SOX_PE_REPORT_RECEIPT,SOX_PE_REPORT_SOURCES} from '../market/phase15-sox-public-pe-reference.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(s,u)=>{const a=el('a','muted',s);a.href=u;a.target='_blank';a.rel='noopener noreferrer';return a;};
const pointLabel=r=>r.precision==='month'?r.period+' (정확 관측일 미확인)':r.precision==='year-end'?'2025년 말 (정확 관측 거래일 미확인)':r.period;
const access={ 'direct-public-html':'공개 본문 직접 확인','public-search-report-excerpt':'공개 검색 보도 발췌 · 원문 전체 미확인','public-web-report':'공개 웹 보고 주석 · 원 HTML 직접 조회 실패'};
const fmt=v=>v.toLocaleString('ko-KR',{minimumFractionDigits:1,maximumFractionDigits:1})+'배';
function chart(rows){
 // Date-exact individual report points only; scatter, no line, no synthetic month-end.
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),W=400,H=170,L=38,R=12,T=13,B=28;
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','정확 기준일 보고값 산점도 · 서로 다른 판본은 연결하지 않음');
 const add=(tag,attrs,label)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;svg.append(n);return n;};
 const a=Date.parse(rows[0].period),b=Date.parse(rows.at(-1).period),max=Math.ceil(Math.max(...rows.map(r=>r.value))/5)*5;
 const x=r=>L+(b===a?0.5:(Date.parse(r.period)-a)/(b-a))*(W-L-R),y=v=>T+(max-v)/max*(H-T-B);
 for(let i=0;i<=4;i++){const v=max*i/4;add('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#34415b'});add('text',{x:L-4,y:y(v)+3,'text-anchor':'end','font-size':9,fill:'#b4c1d6'},String(Math.round(v)));}
 for(const r of rows){const n=add('circle',{cx:x(r),cy:y(r.value),r:4,fill:'#729ec8'});const tip=document.createElementNS('http://www.w3.org/2000/svg','title');tip.textContent=r.period+' · '+fmt(r.value);n.append(tip);}
 add('text',{x:L,y:H-9,'font-size':10,fill:'#b4c1d6'},rows[0].period);
 if(rows.length>1)add('text',{x:W-R,y:H-9,'text-anchor':'end','font-size':10,fill:'#b4c1d6'},rows.at(-1).period);
 return svg;
}
export function renderSoxPublicPeReference(reader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='sox-public-pe-reference';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','SOX 선행 PER 공개 보고 참고 이력'),el('p','muted','예상 이익 컨센서스에 따른 보도·추정 배수 · 실제 실적/공식 Nasdaq 원표 아님. B142·B143 및 B150 원천과 별도. 제공처·보고판별 분리, 정확일 없는 월/연말은 표만, 기간평균은 관측값 아님.'));
 const input=el('input'),label=el('label','',' 개인 SOX 참고 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-sox-public-pe-reference';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  root.append(el('p','muted','입수 '+SOX_PE_REPORT_RECEIPT.retrievedOn+' · 파일 기록시각 '+SOX_PE_REPORT_RECEIPT.recordedAt+' · 장치 읽기 '+s.readAt+' · 8개 참고 관측·1개 기간평균 · 정기 갱신 아님'));
  const dayRows=s.rows.filter(r=>r.kind==='point'&&r.period==='2026-11-05');
  if(dayRows.length===2&&dayRows[0].value!==dayRows[1].value)root.append(el('p','warning','2026-11-05 동일 기준일 FactSet 계열 보고 불일치: '+dayRows.map(r=>r.publisher+' '+fmt(r.value)).join(' / ')+' · 이유 미확인, 평균·대체 금지.'));
  for(const [edition,source] of Object.entries(SOX_PE_REPORT_SOURCES)){
   const rows=s.rows.filter(r=>r.edition===edition),box=el('div','phase15-detail');box.append(el('h4','',source.publisher+' · '+source.provider),el('p','muted','보고 '+source.published+(source.publishedPrecision==='month'?' (정확 발표일 미확인)':'')+' · '+access[source.access]),link('공개 보고 출처',source.url));
   const points=rows.filter(r=>r.kind==='point'&&r.precision==='day');if(points.length>=2)box.append(chart(points));
   const table=el('table','phase15-table'),head=el('tr');for(const x of ['보고 기준','배수','구분'])head.append(el('th','',x));table.append(head);
   for(const r of rows){const row=el('tr');for(const x of [r.kind==='period-average'?r.start+'~'+r.period:pointLabel(r),fmt(r.value),r.kind==='period-average'?'기간평균 · '+r.note:'보도·추정 · '+r.note])row.append(el('td','',x));table.append(row);}
   box.append(table);root.append(box);
  }
 }else for(const source of Object.values(SOX_PE_REPORT_SOURCES))root.append(link(source.publisher+' 공개 보고',source.url));
 return root;
}

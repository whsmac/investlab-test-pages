import {FACTSET_ANNUAL_RECEIPT,FACTSET_ANNUAL_URL} from '../market/phase15-factset-annual-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const fmt=x=>x===null?'미확보':x.toLocaleString('ko-KR',{maximumFractionDigits:1})+'%';
function annualMarginChart(rows){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),W=400,H=178,L=35,R=7,T=14,B=34;
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','연간 순이익률 보고 실적과 전망을 대상연도별로 분리 표시');
 const add=(tag,attrs,label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;svg.append(n);return n;};
 const min=Math.min(0,...rows.map(x=>x.netMarginPct)),max=Math.max(1,...rows.map(x=>x.netMarginPct))*1.08,y=v=>T+(max-v)/(max-min)*(H-T-B),w=(W-L-R)/rows.length;
 for(let i=0;i<=4;i++){const v=min+(max-min)*i/4;add('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#34415b'});add('text',{x:L-4,y:y(v)+3,'text-anchor':'end','font-size':9,fill:'#b4c1d6'},v.toFixed(1)+'%');}
 for(const [i,r] of rows.entries()){const x=L+w*i+w*.15,forecast=r.status==='estimate';add('rect',{x,y:Math.min(y(0),y(r.netMarginPct)),width:w*.7,height:Math.abs(y(0)-y(r.netMarginPct)),fill:forecast?'#d8b85b':'#729ec8',stroke:forecast?'#fff1b6':'none','stroke-dasharray':forecast?'2 2':'none'});add('text',{x:x+w*.35,y:H-15,'text-anchor':'middle','font-size':9,fill:'#b4c1d6'},String(r.year).slice(2));}
 return svg;
}
export function renderFactSetAnnualLocalReport(reader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='factset-annual-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','FactSet 연간 성장률·순이익률 보고판'),el('p','muted','B149 실제 2026-12-18 보고서 · 2016~2025 순이익률 실적 10년, 2026~2027 순이익률 및 매출 성장률 전망 2년. 대상연도 그래프이며 관측일별 전망 수정 이력 아님.'));
 const a=el('a','muted','FactSet 공개 보고서 원문');a.href=FACTSET_ANNUAL_URL;a.target='_blank';a.rel='noopener noreferrer';root.append(a);
 const label=el('label','',' 개인 보고 사실 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-factset-annual-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 자료 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear,el('p','muted','보고 원판의 순이익률(%)과 전년 대비 매출 성장률(%)만 구분. 글로벌 기간 선택과 별개 · 연간 실적/전망 혼합 시계열 변화율 미산출 · 개인 연구용.'),el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const {rows,reportDate,verified}=s.data;root.append(el('p','muted','발표일 '+reportDate+' · '+(verified?'원판 입수 '+FACTSET_ANNUAL_RECEIPT.retrievedAt:'원판 입수시각 미확인')+' · 장치 읽기 '+s.readAt),el('h4','','연간 순이익률'),el('p','muted','파란색: 보고 실적 · 노란색: 전망(추정)'),annualMarginChart(rows));
  const table=el('table','phase15-table'),head=el('tr');for(const x of ['대상연도','구분','순이익률','매출 성장률'])head.append(el('th','',x));table.append(head);
  for(const r of rows){const tr=el('tr');for(const x of [String(r.year),r.status==='reported'?'보고 실적':'전망(추정)',fmt(r.netMarginPct),fmt(r.revenueGrowthPct)])tr.append(el('td','',x));table.append(tr);}root.append(table);
 }
 return root;
}

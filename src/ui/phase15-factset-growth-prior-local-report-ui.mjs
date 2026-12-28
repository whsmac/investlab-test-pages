import {FACTSET_GROWTH_PRIOR_RECEIPT as R} from '../market/phase15-factset-growth-prior-local-report.mjs';
import {FACTSET_QUARTERLY_SOURCES, factSetRevenueRevisions} from '../market/phase15-factset-quarterly-local-report.mjs';
import {FACTSET_ANNUAL_URL} from '../market/phase15-factset-annual-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const pct=x=>Number.isFinite(x)?x.toFixed(1)+'%':'별도 확인';
const link=(text,url)=>{const a=el('a','muted',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
function joined(rows,quarterly,annual){
 const result=rows.slice();
 // Reuse (not persist or duplicate as a new coordinate) B175/B149 revenue data.
 if(quarterly?.status==='ready'&&quarterly.data){
  for(const r of factSetRevenueRevisions(quarterly.data,annual)){
   const url=r.source==='b149'?FACTSET_ANNUAL_URL:FACTSET_QUARTERLY_SOURCES[r.source];
   if(!url||!Number.isFinite(r.revenueGrowthPct)||result.some(x=>x.metric==='revenue'&&x.asOf===r.asOf&&x.reportDate===r.reportDate))continue;
   result.push({asOf:r.asOf,reportDate:r.reportDate,basis:r.basis,metric:'revenue',valuePct:r.revenueGrowthPct,url,page:r.page,existing:true});
  }
 }
 return result;
}
function chart(rows){
 const points=rows.filter(r=>r.basis==='report-date'),ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 const W=420,H=190,L=35,R=10,T=12,B=36,ts=d=>Date.parse(d+'T00:00:00Z'),times=points.map(r=>ts(r.reportDate)),min=Math.min(...times),max=Math.max(...times);
 const yMin=Math.min(0,...points.map(r=>r.valuePct)),yMax=Math.max(1,...points.map(r=>r.valuePct))*1.10,x=t=>L+(t-min)/Math.max(86400000,max-min)*(W-L-R),y=v=>T+(yMax-v)/(yMax-yMin)*(H-T-B);
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','CY2027 이익·매출 성장률 전망 발표판별 개별 점, 사후 인용 제외');
 const add=(tag,attrs,label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;svg.append(n);return n;};
 for(let i=0;i<=4;i++){const v=yMin+(yMax-yMin)*i/4;add('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#34415b'});add('text',{x:L-3,y:y(v)+3,'font-size':9,'text-anchor':'end',fill:'#b4c1d6'},pct(v));}
 for(const t of [min,Math.round((min+max)/2/86400000)*86400000,max])add('text',{x:x(t),y:H-14,'font-size':9,'text-anchor':t===min?'start':t===max?'end':'middle',fill:'#b4c1d6'},new Date(t).toISOString().slice(5,10));
 for(const p of points){const n=add('circle',{cx:x(ts(p.reportDate)),cy:y(p.valuePct),r:4,fill:p.metric==='earnings'?'#729ec8':'#70c8a5',stroke:'#25344c'});const title=document.createElementNS(ns,'title');title.textContent=p.reportDate+' · '+(p.metric==='earnings'?'이익':'매출')+' 성장 전망 '+pct(p.valuePct);n.append(title);}
 return svg;
}
export function renderFactSetGrowthPriorReport(reader,quarterlyReader,annualReader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='factset-growth-prior-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','FactSet CY2027 이익·매출 성장률 이전 전망'),el('p','muted','같은 제공처의 연간 전망(추정)만 비교합니다. 보고판 날짜는 실제 컨센서스 갱신 시각이나 실적 관측일이 아닙니다. 연간 순이익률 자료와 구분합니다.'));
 const label=el('label','',' 개인 성장 전망 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-factset-growth-prior-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 자료 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status!=='ready')return root;
 const rows=joined(s.rows,quarterlyReader?.view(),annualReader?.view());
 root.append(el('p','muted','입수일 '+R.retrievedOn+' · 기록 '+R.recordedAt+' · 장치 읽기 '+s.readAt+' · 신규 19개 사실. B175/B149 원판에서 복원된 매출 전망은 중복 저장 없이 표시.'),chart(rows),el('p','muted','파란 점: 이익 성장률 / 녹색 점: 매출 성장률 · 당일 발표판만 사용, 사후 인용·결측 보간·연속선 제외.'));
 const table=el('table','phase15-table'),head=el('tr');
 for(const v of ['기준일','발표판','이익 YoY','매출 YoY','출처'])head.append(el('th','',v));table.append(head);
 const groups=new Map();for(const f of rows){const k=f.asOf+'|'+f.reportDate;const g=groups.get(k)||{asOf:f.asOf,reportDate:f.reportDate,basis:f.basis};g[f.metric]=f;groups.set(k,g);}
 for(const row of [...groups.values()].sort((a,b)=>a.asOf.localeCompare(b.asOf)||a.reportDate.localeCompare(b.reportDate))){
  const t=el('tr');for(const v of [row.asOf,row.reportDate+(row.basis==='retrospective-reference'?' (사후 인용)':''),pct(row.earnings?.valuePct),pct(row.revenue?.valuePct)])t.append(el('td','',v));
  const source=el('td');for(const metric of ['earnings','revenue']){const f=row[metric];if(f)source.append(link((metric==='earnings'?'이익':'매출')+(f.existing?'(기존 원판)':'')+(f.page?' p.'+f.page:'')+' ',f.url+(f.page?'#page='+f.page:'')));}t.append(source);table.append(t);
 }
 root.append(table,el('p','warning','2025-12-31과 2026-09-30의 이익 성장 전망은 각각 두 후기 판본에서 다르게 인용됩니다. 최초 원판 및 변경 원인은 미확인. 평균·덮어쓰기 금지. 12/11·12/18 기존 이익 성장 전망은 본인 B141 보관판에서 별도 복원. 초기 순이익률 전망은 미확보.'));
 return root;
}

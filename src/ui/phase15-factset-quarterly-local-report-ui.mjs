import {FACTSET_QUARTERLY_RECEIPT as R,FACTSET_QUARTERLY_SOURCES as SOURCES,factSetRevenueRevisions} from '../market/phase15-factset-quarterly-local-report.mjs';
import {FACTSET_ANNUAL_URL} from '../market/phase15-factset-annual-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const pct=x=>x==null?'미확보':x.toFixed(1)+'%';
const link=(text,url)=>{const a=el('a','muted',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
function chart(rows){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),W=420,H=186,L=38,R=6,T=12,B=36,w=(W-L-R)/rows.length;
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','FactSet 10월 보고판 대상분기별 순이익률, 보고와 혼합 추정 구분');
 const add=(tag,attrs,label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;svg.append(n);return n;};
 const min=Math.min(0,...rows.map(r=>r.netMarginPct)),max=Math.max(1,...rows.map(r=>r.netMarginPct))*1.08,y=v=>T+(max-v)/(max-min)*(H-T-B);
 for(let i=0;i<=4;i++){let v=min+(max-min)*i/4;add('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:'#34415b'});add('text',{x:L-4,y:y(v)+3,'text-anchor':'end','font-size':9,fill:'#b4c1d6'},pct(v));}
 for(const [i,r] of rows.entries()){
  const x=L+w*i+w*.12,blended=r.status==='blended';add('rect',{x,y:Math.min(y(0),y(r.netMarginPct)),width:w*.76,height:Math.abs(y(0)-y(r.netMarginPct)),fill:blended?'#d8b85b':'#729ec8',stroke:blended?'#fff1b6':'none','stroke-dasharray':blended?'2 2':'none'});
  add('text',{x:x+w*.38,y:H-16,'text-anchor':'middle','font-size':8.5,fill:'#b4c1d6'},r.quarter.slice(2));
 }
 return svg;
}
const addTable=(parent,labels,rows)=>{const t=el('table','phase15-table'),head=el('tr');for(const label of labels)head.append(el('th','',label));t.append(head);for(const row of rows){const tr=el('tr');for(const value of row)tr.append(el('td','',value));t.append(tr);}parent.append(t);};
export function renderFactSetQuarterlyLocalReport(reader,annualReader,period,expanded=false){
 const s=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='factset-quarterly-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','FactSet 분기 순이익률 및 2027 매출 전망 수정 참고'),el('p','muted','B175 2026-10-23 보고판 · 2021-Q4~2026-Q3 20분기(보고19·혼합1). CY2027 매출 전망은 기준일별 별도 보고 사실. 연간 이력·실적·전망·트래커 판정과 분리.'),el('p','muted','12/18 원천 발표 안내: 12/25·1/1 보고 휴간, 다음 보고 예정 2027-01-08 · 수집 성공/공표 완료 아님.'));
 root.append(link('10/23 분기 원표',SOURCES.oct+'#page=3'),link(' · 11/20 보고',SOURCES.nov+'#page=22'),link(' · 12/11 보고',SOURCES.dec11+'#page=15'),link(' · 12/18 후기 분기 원표',SOURCES.dec18+'#page=22'));
 const label=el('label','',' 개인 분기 사실 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-factset-quarterly-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 자료 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status!=='ready')return root;
 const d=s.data;
 root.append(el('p','muted','분기 발표판 '+d.reportDate+' · 원표 공표시각 미확인 · 공개 자료 기록 '+R.recordedAt+' · 장치 읽기 '+s.readAt),el('p','warning','2026-Q3은 24% 기업 발표 시점의 실적·추정 혼합. 2026-Q2는 일부 기업의 평가이익 영향 포함. 달력분기는 대상기간이지 발표일이 아님.'));
 if(s.period.supported){root.append(el('h4','','분기 순이익률'),el('p','muted',s.period.rows[0].quarter+' ~ '+s.period.rows.at(-1).quarter+' · '+s.period.rows.length+'분기 · 파란색 보고 / 노란색 혼합 추정'),chart(s.period.rows));}
 else root.append(el('p','muted','1일·1주·1개월 분기 자료 미지원 · 6개월/1년/3년 선택 가능.'));
 const all=el('details','phase15-detail');all.append(el('summary','','전체 20개 분기 원판 표'));addTable(all,['대상분기','구분','순이익률'],d.rows.map(r=>[r.quarter,r.status==='reported'?'보고 실적':'혼합(추정 포함)',pct(r.netMarginPct)]));root.append(all);
 root.append(el('h4','','12/18 후기 보고판 별도 비교'),el('p','muted','동일 분기 수치가 변경되었으나 최종 확정 여부·변경 원인 미확인. 10/23 원판 그래프에 덮어쓰지 않음.'));
 addTable(root,['대상분기','10/23 판','12/18 판'],d.laterMargins.map(r=>[r.quarter,pct(d.rows.find(v=>v.quarter===r.quarter).netMarginPct),pct(r.netMarginPct)]));
 const rev=factSetRevenueRevisions(d,annualReader?.view());
 root.append(el('h4','','CY2027 매출 YoY 전망'),el('p','muted','모두 추정 · 9/30 값은 11/20 원표의 과거 기준 비교값(9/30 원본 판본 미확보). 기존 B149 연간 확인 원판을 열었을 때만 12/18 전망을 재사용합니다. 초기 순이익률 전망은 미확보.'));
 addTable(root,['기준일','발표판','매출 성장률','순이익률'],rev.map(r=>[r.asOf,r.reportDate+(r.basis==='retrospective-reference'?' (후기 인용)':''),pct(r.revenueGrowthPct),pct(r.netMarginPct)]));
 if(rev.length===5)root.append(link('12/18 B149 연간 발표 원표',FACTSET_ANNUAL_URL));else root.append(el('p','muted','12/18 최신 참고행 미복원 · B149 개인 원판 열기 필요.'));
 root.append(el('p','muted','일별 자료·연속 전망 이력·공식 트래커 수용 근거 아님. 미확보 수치/날짜 생성 없음.'));
 return root;
}

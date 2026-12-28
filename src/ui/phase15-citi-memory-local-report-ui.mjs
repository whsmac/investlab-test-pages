import {CITI_MEMORY_BASIS as B,CITI_MEMORY_RECEIPT as R} from '../market/phase15-citi-memory-local-report.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const pct=v=>(v>0?'+':'')+v+'%';
const labelFor=p=>p==='dram'?'DRAM 계약 ASP':'NAND 계약 ASP';
function chart(rows,product){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),W=400,H=170,L=43,R=12,T=15,B=29;
 svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label',labelFor(product)+' 2027년 이전 및 수정 전망의 분기별 변동률');
 const add=(t,a,txt)=>{const n=document.createElementNS(ns,t);for(const [k,v] of Object.entries(a))n.setAttribute(k,String(v));if(txt!==undefined)n.textContent=txt;svg.append(n);return n;};
 const vals=rows.flatMap(r=>[r.priorForecastPct,r.revisedForecastPct]),abs=Math.max(1,...vals.map(Math.abs)),limit=Math.ceil(abs/5)*5,y=v=>T+(limit-v)/(2*limit)*(H-T-B),w=(W-L-R)/rows.length;
 for(const v of [-limit,0,limit]){add('line',{x1:L,x2:W-R,y1:y(v),y2:y(v),stroke:v===0?'#93a2ba':'#34415b'});add('text',{x:L-4,y:y(v)+3,'text-anchor':'end','font-size':10,fill:'#b4c1d6'},pct(v));}
 for(const [i,r] of rows.entries()){const x=L+w*(i+.5);for(const [k,dx,color] of [['priorForecastPct',-18,'#8295b0'],['revisedForecastPct',4,'#62bad0']]){const v=r[k];add('rect',{x:x+dx,y:Math.min(y(v),y(0)),width:14,height:Math.max(1,Math.abs(y(v)-y(0))),fill:color});add('text',{x:x+dx+7,y:v<0?y(v)+10:y(v)-3,'text-anchor':'middle','font-size':9,fill:color},pct(v));}add('text',{x,y:H-8,'text-anchor':'middle','font-size':10,fill:'#b4c1d6'},r.quarter.slice(-2));}
 return svg;
}
export function renderCitiMemory(reader,{band=false}={}){
 const s=reader.view(),root=el('details','phase15-detail');root.open=s.status!=='idle';root.dataset.detailKey=band?'citi-memory-band':'citi-memory-table';
 root.append(el('summary','','Citi 2027년 메모리 계약 ASP 전망 수정 (공개 보도)'),el('p','muted','2026-12-17 보도 · DRAM 및 NAND 분기별 전분기 대비 계약 평균판매가 변동률 전망. 기존/수정 전망 모두 보도된 추정값. 세부 품목 구성·가중치 및 정확한 원메모 작성일·발행일 미확인. 실제 계약/일반 DRAM·NAND 전체 TrendForce 원표와 구분.'),link('Investing.com 영문 기사',B.source),el('span','',' · '),link('Stocktwits 교차 보도',B.corroboration),el('span','',' · '),link('한국어 번역',B.translation));
 const lab=el('label','','개인 Citi 보고 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-citi-memory-'+(band?'band':'table');lab.htmlFor=input.id;lab.append(input);root.append(lab);
 const open=el('button','','개인 자료 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){root.append(el('p','muted','입수일 '+R.retrievedOn+' · 파일 기록 '+R.recordedAt+' · 장치 읽기 '+s.readAt));
  for(const product of ['dram','nand']){const rows=s.rows.filter(r=>r.product===product);root.append(el('h4','',labelFor(product)));
   if(band){root.append(el('p','muted','회색: 이전 전망 · 청록: 수정 전망 · 0% 기준선'),chart(rows,product));}
   else{const t=el('table','phase15-table'),head=el('tr');for(const x of ['대상 분기','이전 전망','수정 전망','수정폭(pp)'])head.append(el('th','',x));t.append(head);for(const r of rows){const tr=el('tr'),d=r.revisedForecastPct-r.priorForecastPct;tr.append(el('td','',r.quarter),el('td','',pct(r.priorForecastPct)),el('td','',pct(r.revisedForecastPct)),el('td','',(d>0?'+':'')+Number(d.toFixed(6))));t.append(tr);}root.append(t);}
  }
 }
 root.append(el('p','warning','개인 별도 전망 참고 · 원표 11칸 또는 TrendForce 2027 Q2 미공개 수치 대체 금지 · 실측/공식 갱신/정식 수용 아님.'));
 return root;
}

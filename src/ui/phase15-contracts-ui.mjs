import {CONTRACT_SOURCE_CANDIDATES,CONTRACT_SOURCE_TERMS,CONTRACT_SOURCE_CONTEXT,contractCellSource,contractPostquarterSource} from '../market/phase15-contract-source-candidates.mjs';
import {reportLabel} from '../market/phase15-report-provenance.mjs';
import {editionSelect} from './phase15-edition-select-ui.mjs';
import {contractEditionView} from '../market/phase15-contract-editions.mjs';
import {contractTable,bandSegments,SERIES,QUARTERS,contractCoverage,contractCoverageLabel} from '../market/phase15-contracts.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const num=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
export function renderContractTable(target,rows){
 const scroll=el('div','phase15-table-scroll'),table=el('table','phase15-table'),head=el('thead'),tr=el('tr');
 for(const name of ['분기','DRAM (전분기 대비)','SSD / NAND (전분기 대비)']){const th=el('th','',name);th.scope='col';tr.append(th);}
 head.append(tr);table.append(head);
 const body=el('tbody');
 for(const row of rows){
  const line=el('tr',row.forecast?'phase15-forecast':''),q=el('th','',row.quarter+(row.forecast?' 전망':''));q.scope='row';line.append(q);
  for(const c of row.cells){const cell=el('td');cell.append(el('strong','',c.label),el('div','',c.lower===null?c.status:num(c.lower)+'% ~ '+num(c.upper)+'%'));if(c.lower!==null&&c.forecast)cell.append(el('p','warning','발표 전망 · 실제 관측 아님'));
   if(c.asOf){const link=el('a','muted',c.source+' · '+c.asOf+' · '+c.version+(c.estimated?' · 추정':''));link.href=c.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';cell.append(link);}
   const candidate=contractCellSource(c);
   if(candidate){
    const a=el('a','muted',candidate.date+' '+candidate.dateKind+' · 원천 참고');a.href=candidate.url;a.target='_blank';a.rel='noopener noreferrer';
    cell.append(a,el('p','muted',candidate.note));
   }
   const post=contractPostquarterSource(c);
   if(post){const a=el('a','muted',post.date+' '+post.dateKind+' · 사후 보고');a.href=post.url;a.target='_blank';a.rel='noopener noreferrer';cell.append(a,el('p','muted',post.note));}
   line.append(cell);
  }body.append(line);
 }table.append(body);scroll.append(table);target.replaceChildren(scroll,el('p','muted',contractCoverageLabel(contractCoverage(rows))));
}
export function renderContractBand(target,rows,{reportOnly=false,pointsOnly=false}={}){
 // Independently chosen report cells never constitute one coherent edition.
 const isolated=reportOnly||pointsOnly;
 const ns='http://www.w3.org/2000/svg',W=640,H=264,L=48,R=12,T=25,B=50;
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('role','img');svg.setAttribute('aria-label',reportOnly?'공개 보도 기준 DRAM 및 SSD/NAND 분기별 독립 범위 · 발표판 사이 연결 없음':'DRAM 및 SSD/NAND 분기 계약가격 변동 범위와 중앙선, 2027 전망');
 const add=(tag,attrs,t)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(t!==undefined)n.textContent=t;svg.append(n);return n;};
 const w=(W-L-R)/QUARTERS.length,x=q=>L+w*(QUARTERS.indexOf(q)+.5);
 const data=rows.flatMap(r=>r.cells).filter(c=>c.lower!==null),vals=data.flatMap(c=>[c.lower,c.upper]);
 // With no observations, show only zero reference and horizon, no invented scale.
 const lo=Math.min(0,...vals),hi=Math.max(0,...vals),span=hi-lo||1;
 const pad=span*.1,y=v=>T+(hi+pad-v)/(span+2*pad)*(H-T-B);
 const zeroY=data.length?y(0):T+(H-T-B)/2;
 const forecastStart=L+w*4;
 add('rect',{x:forecastStart,y:T,width:2*w,height:H-T-B,fill:'#64748b',opacity:.18});
 add('text',{x:forecastStart+6,y:T-6,fill:'#bbc7dc','font-size':12},'전망');
 add('line',{x1:L,x2:W-R,y1:zeroY,y2:zeroY,stroke:'#cbd5e1','stroke-dasharray':'4 4'});
 add('text',{x:L-5,y:zeroY+4,'text-anchor':'end',fill:'#d5dff0','font-size':11},'0%');
 if(data.length&&hi!==0)add('text',{x:L-5,y:y(hi)+4,'text-anchor':'end',fill:'#d5dff0','font-size':10},num(hi)+'%');
 if(data.length&&lo!==0)add('text',{x:L-5,y:y(lo)+4,'text-anchor':'end',fill:'#d5dff0','font-size':10},num(lo)+'%');
 for(const q of QUARTERS)add('text',{x:x(q),y:H-23,'text-anchor':'middle',fill:'#adbed7','font-size':10},q.replace('202','’2'));
 for(const [i,series] of SERIES.entries()){
  const color=['#58d6c3','#e9b96e'][i];
  const boundary=L+w*(series==='dram'?3:1);
  add('line',{x1:boundary,x2:boundary,y1:T,y2:H-B,stroke:color,'stroke-dasharray':'2 4',opacity:.8});
  for(const segment of bandSegments(rows,series).flatMap(segment=>isolated?segment.points.map(point=>({...segment,points:[point]})):[segment])){
   const points=segment.points;
   if(points.length===1){const c=points[0],xx=x(c.quarter);
    add('line',{x1:xx,x2:xx,y1:y(c.lower),y2:y(c.upper),stroke:color,'stroke-width':9,opacity:segment.forecast?.16:.28,'stroke-dasharray':segment.forecast?'3 3':'none'});
    const point=add('circle',{cx:xx,cy:y(c.midpoint),r:3,fill:color});
    if(reportOnly){const e=c.referenceEdition,tip=document.createElementNS(ns,'title');tip.textContent=[c.quarter,c.label,num(c.lower)+'% ~ '+num(c.upper)+'%',c.forecast?'발표 전망':'보고 범위','중앙점은 양끝 산술평균(원천 실측 아님)',e?.source,e?.sourceDate&&((e.dateKind||'발표일')+' '+e.sourceDate),e?.printed].filter(Boolean).join(' · ');point.append(tip);}
   }else {
    const area=[...points.map(c=>[x(c.quarter),y(c.upper)]),...points.slice().reverse().map(c=>[x(c.quarter),y(c.lower)])];
    add('polygon',{points:area.map(p=>p.join(',')).join(' '),fill:color,opacity:segment.forecast?.16:.28});
    add('polyline',{points:points.map(c=>[x(c.quarter),y(c.midpoint)].join(',')).join(' '),fill:'none',stroke:color,'stroke-width':2,'stroke-dasharray':segment.forecast?'5 4':'none'});
   }
  }
 }
 if(!data.length)add('text',{x:(W+L-R)/2,y:zeroY-12,'text-anchor':'middle',fill:'#c5d5ee','font-size':13},'원문 수치 미확보 · 밴드 표시 대기');
 const coverage=contractCoverage(rows);
 target.replaceChildren(svg,el('p','muted',reportOnly?'개별 보도 양쪽 범위 '+coverage.connected+'/'+coverage.expected+' (실적 보도 '+coverage.reported+' · 발표 전망 '+coverage.forecast+') · 공식 원표 범위와 별도 · 발표판 사이 연결 없음 · 중앙점은 양끝 산술평균':contractCoverageLabel(coverage)),el('p','muted','DRAM (청록) · SSD/NAND (황색) · 2026 Q4 DRAM 대상 전환, 2026 Q2 SSD→NAND 대상 전환 · 2027 전망 · 0% 기준선.'));
}
export function mountContractSection(tableTarget,bandTarget,records=[]){
 const table=contractTable(records);
 renderContractTable(tableTarget,table);
 renderContractBand(bandTarget,table);
}

// No source acquisition here. Render a single selected approved table edition, not per-cell latest.
export function renderContractArchive(tableTarget,bandTarget,archive,{selection,onSelect}={}){
 const view=archive?contractEditionView(archive.log,{route:archive.route,knownAt:archive.knownAt,selection,approvedReports:archive.approvedReports}):contractEditionView([]);
 renderContractTable(tableTarget,view.table);renderContractBand(bandTarget,view.table);
 const selector=editionSelect(view,{id:'phase15-contract-edition',onSelect});
 if(selector)tableTarget.append(selector);
 if(view.edition){
  const mark=(view.historical?'과거 보존판':'최신 보존판')+' · '+view.edition.asOf+' · '+view.edition.version;
  tableTarget.append(el('p','muted',mark));bandTarget.append(el('p','muted',mark));
 }
 if(!view.edition){
  tableTarget.append(el('p','muted',view.detail));
  const candidates=el('details');candidates.append(el('summary','','공표 전망 원천 후보 (계약 원표 미연결)'),el('p','muted','전망은 실제 관측값과 별도입니다. 본인 보관 공개 보도는 독립된 참고 표와 밴드로 표시되며 원표 범위에 채우지 않습니다.'));
  for(const c of CONTRACT_SOURCE_CANDIDATES){const a=el('a','muted',c.publishedOn+' · '+c.quarter+' 공표자료');a.href=c.url;a.target='_blank';a.rel='noopener noreferrer';const row=el('p');row.append(a,el('span','muted',' · '+c.scope));candidates.append(row);}
  candidates.append(el('p','muted','원천 정의·실제 실적 참고 (계약가격 수치 대체 불가)'));
  for(const c of CONTRACT_SOURCE_CONTEXT){const a=el('a','muted',c.label);a.href=c.url;a.target='_blank';a.rel='noopener noreferrer';const row=el('p');row.append(a,el('span','muted',' · '+c.scope));candidates.append(row);}
  const terms=el('a','muted','원천 이용조건');terms.href=CONTRACT_SOURCE_TERMS;terms.target='_blank';terms.rel='noopener noreferrer';candidates.append(terms);tableTarget.append(candidates);return view;
 }
 const edition=view.edition,raw=el('details');raw.append(el('summary','','보존한 원본 표·판본'));
 const info=el('p','muted','기준일 '+edition.asOf+' · 수집 '+edition.collectedAt+' · 판본 '+edition.version+(edition.estimated?' · 추정 포함':''));
 const link=el('a','muted',edition.source);link.href=edition.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';
 raw.append(info,link);
 if(edition.report){const rights=el('a','muted','이용조건');rights.href=edition.report.rightsUrl;rights.target='_blank';rights.rel='noopener noreferrer';raw.append(el('p','warning',reportLabel(edition.report)+' · 원 제공자 '+edition.report.originator+' · 보도/발표일 '+edition.report.publishedOn+' · '+edition.report.definition),rights);}
 raw.append(el('p','phase15-original',edition.originalTableText));
 if(view.history.length>1){
  const history=el('details');history.append(el('summary','','기존 판본 기록'));
  for(const h of view.history){const a=el('a','muted','출처');a.href=h.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';history.append(el('p','muted',h.asOf+' · '+h.collectedAt+' · '+h.version),a);}
  raw.append(history);
 }
 tableTarget.append(raw);return view;
}


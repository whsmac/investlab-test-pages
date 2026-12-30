import {CDX_LATEST_PUBLIC as CDX,cdxLatestPublic} from '../market/phase15-cdx-public-daily.mjs';
import {FINRA_REFERENCE as F} from '../market/phase15-finra-reference.mjs';
import {MEMORY_SPOT as M} from '../market/phase15-memory-spot-reference.mjs';
import {FNG_PUBLIC} from '../market/phase15-fng-public-reference.mjs';
import {periodView} from '../market/phase15-model.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const num=(x,d=3)=>x.toLocaleString('ko-KR',{maximumFractionDigits:d});
const pct=x=>(x>0?'+':'')+num(x,2)+'%';
function link(source,url){const a=el('a','',source);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function table(headers,rows){
 const wrap=el('div','phase15-table-scroll'),t=el('table','phase15-table'),head=el('thead'),tr=el('tr');
 for(const label of headers){const th=el('th','',label);th.setAttribute('scope','col');tr.append(th);}
 head.append(tr);t.append(head);const body=el('tbody');
 for(const row of rows){const r=el('tr');for(const v of row)r.append(el('td','',String(v)));body.append(r);}
 t.append(body);wrap.append(t);return wrap;
}
function finra(period){
 const p=el('section','phase15-public-primary');
 const [[month,value],[,prior]]=F.rows;
 p.append(el('strong','','FINRA 공식 월별 마진잔고'),el('p','latest',num(value,0)+' USD 백만'),el('p','muted',month+' · 보고 · 전월 '+pct((value/prior-1)*100)+' · Z.1 분기 대체자료와 별도'));
 const item={id:'margin_debt',label:F.source,kind:'balance',datePrecision:'month',cadence:'월간',unit:F.unit,references:[],binding:{source:F.source,sourceUrl:F.url}};
 const rows=[...F.rows].reverse().map(([m,value])=>({date:m+'-01',value,source:F.source,sourceUrl:F.url,kind:F.kind}));
 const v=periodView(item,rows,period);
 if(v.points.length>=2)p.append(renderScalarChart(item,v));
 p.append(el('p','muted',v.status+(v.change?.percent!=null?' · 선택 기간 '+pct(v.change.percent):'')+' · 보관 범위 2025-11~2026-11'));
 const d=el('details');d.dataset.detailKey='finra-primary';d.append(el('summary','','월별 원표 '+F.rows.length+'개월'),table(['기준월','USD 백만'],F.rows.map(([m,n])=>[m,num(n,0)])));p.append(d);
 p.append(el('p','muted',F.definition+' · 조회 '+F.checkedOn+' · '+F.publicationNote),link(F.source,F.url));return p;
}
function memory(id){
 const p=el('section','phase15-public-primary');
 p.append(el('strong','','TrendForce 제품별 현물 호가'),el('p','muted',M.kind+' · '+M.scope+' · 기존 가격지수와 별도 · 조회 '+M.checkedOn));
 for(const g of M.groups.filter(x=>x.id===id)){
  p.append(el('h4','',g.board),el('p','muted','세션 '+g.asOf),table(['제품','평균 USD','변화율'],g.rows.map(([sku,value,change])=>[sku,num(value),pct(change)])),el('p','muted',g.note));
 }
 p.append(link(M.source,M.url));return p;
}
function previewPanel(feed,id,reader){
 if(!reader)return null;
 const state=reader.view(feed),p=el('div','');
 p.append(el('p','muted','정기수집 후보 또는 review-replay-state.json 미리보기 · 원천 재대조/계정 저장 아님'));
 const input=el('input','');input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label',feed+' 후보 JSON 선택');input.disabled=state.status==='loading';
 input.addEventListener('change',()=>{if(input.files?.[0])reader.open(feed,input.files[0]);});
 p.append(input);
 if(state.status==='loading')p.append(el('p','muted','후보 읽는 중'));
 if(state.status==='error')p.append(el('p','warning','후보 파일 형식·기준 불일치 · 이전 미리보기 유지'));
 if(!state.data)return p;
 const d=state.data,clear=el('button','','후보 닫기');clear.type='button';clear.addEventListener('click',()=>reader.clear(feed));p.append(clear,el('p','muted','후보 파일 기준 조회시각 '+d.retrievedAt+' · 보고 · 미대조'));
 if(feed==='finra'){
  if(d.gap)p.append(el('p','warning','중간 기준월 공백 · 신규 금액 연결 보류'));
  if(d.additions.length)p.append(table(['신규 기준월','USD 백만'],d.additions.map(([m,v])=>[m,num(v,0)])));
  if(d.revisions.length)p.append(table(['수정 기준월','보관 금액','후보 금액'],d.revisions.map(r=>[r.month,num(r.previous,0),num(r.reported,0)])));
  if(d.previousReports?.length)p.append(el('p','warning','월별 복수 발표 후보 · 자동 적용 보류'),table(['이전 조회시각','기준월','USD 백만'],d.previousReports.flatMap(r=>[...r.additions,...r.revisions.map(v=>[v.month,v.reported])].map(([m,v])=>[r.retrievedAt,m,num(v,0)]))));
  if(d.olderReports?.length)p.append(el('p','warning','이전 기준월 재공표 후보 · 최신 월 보관판 유지 · 자동 적용 보류'),table(['별도 조회시각','기준월','USD 백만'],d.olderReports.flatMap(r=>[...r.additions,...r.revisions.map(v=>[v.month,v.reported])].map(([m,v])=>[r.retrievedAt,m,num(v,0)]))));
  if(d.conflictOverflow||d.olderConflictOverflow)p.append(el('p','warning','추가 수정 판본 · 기존 rolling 보관판과 별도 대조 필요'));
 }else if(feed==='fng-source'){
  p.append(el('strong','',d.status==='same-date-conflict'?'동일 기준일 수치 충돌':d.status==='gap-review'?'누락일 확인 후보':'공개 API 신규 관측 후보'),el('p','',d.asOf+' · '+d.rows[0][1]+' 포인트 · '+d.rows[0][3]+' · 보고'));
  p.append(el('p','muted','현재 후보 출처 '+d.source));
  if(d.previousRows){
   const reports=[{rows:d.previousRows,source:d.previousSource,retrievedAt:d.previousRetrievedAt},...(d.additionalReports??[])];
   p.append(el('p','warning','동일 기준일 이전 후보 · 자동 적용 보류'),table(['보고값','출처','조회시각'],reports.map(r=>[r.rows[0][1]+' 포인트 · '+r.rows[0][3],r.source??'미확인',r.retrievedAt??'정확한 조회시각 미확인'])));
  }
  if(d.missingDays)p.append(el('p','warning','기존 보관판 이후 미확인 '+d.missingDays+'일 · 기간 공백 유지'));
 }else if(feed==='cdx-note'){
  const row=d.rows.find(r=>r.id===id);
  p.append(el('strong','',d.status==='revision-review'?'수정/불일치 보고 후보':'신규 공개 보고 후보'),el('p','',d.asOf+' · '+num(row.value,4)+' '+row.unit+' · '+row.kind));
  if(row.equivalentSpread!=null)p.append(el('p','',num(row.equivalentSpread,4)+' '+row.spreadUnit+' · '+row.spreadKind));
  p.append(el('p','muted','공개 요약 보고 · 동일 시리즈/거래건수 미대조 · 계정 저장 아님'));
  if(d.mismatch.includes(id))p.append(el('p','warning','개별 거래 집계와 보고 수치 불일치'));
  if(d.previousReports?.length)p.append(el('p','warning','동일 기준일 복수 보고값 · 자동 적용 보류'),table(['원천 조회시각','이전 보고값','등가 스프레드(추정)'],d.previousReports.map(r=>{const x=r.rows.find(v=>v.id===id);return [r.retrievedAt,num(x.value,4)+' '+x.unit,x.equivalentSpread==null?'—':num(x.equivalentSpread,4)+' bp'];})));
 }else for(const g of d.groups.filter(g=>g.id===id)){
  p.append(el('strong','',g.board+' · '+(g.status==='revision-review'?'동일 세션 수정 후보':'신규 세션 후보')),el('p','muted',g.asOf+' · 원천 조회 '+g.retrievedAt),table(['제품','평균 USD','변화율'],g.rows.map(([sku,v,c])=>[sku,num(v),pct(c)])));
  if(g.previousReports?.length)p.append(el('p','warning','동일 세션 복수 보고값 · 자동 적용 보류'),table(['이전 조회시각','제품','평균 USD','변화율'],g.previousReports.flatMap(r=>r.rows.map(([sku,v,c])=>[r.retrievedAt,sku,num(v),pct(c)]))));
  if(g.conflictOverflow)p.append(el('p','warning','동일 세션 추가 판본 · 이전 rolling 보관판과 별도 대조 필요'));
 }
 return p;
}
export function renderPrimaryPublicReference(item,period,{fngReader,onRefresh,reviewReader,expanded=new Set()}={}){
 if(item.id==='margin_debt'){const p=finra(period);
  for(const n of p.children)if(n.dataset?.detailKey==='finra-primary')n.open=expanded.has('finra-primary');const preview=previewPanel('finra',item.id,reviewReader);if(preview)p.append(preview);return p;}
 if(['dram_price','nand_price'].includes(item.id)){const p=memory(item.id),preview=previewPanel('memory-spot',item.id,reviewReader);if(preview)p.append(preview);return p;}
 const cdx=cdxLatestPublic(item.id);
 if(cdx){
  const p=el('section','phase15-public-primary');
  p.append(el('strong','','CDX 공개 거래 집계'),el('p','latest',num(cdx.value,2)+' '+cdx.unit),el('p','muted',cdx.definition+' · '+cdx.kind+' · 관측 '+CDX.asOf+' · 조회 '+CDX.checkedOn));
  if(cdx.equivalentSpread!=null)p.append(el('p','',num(cdx.equivalentSpread,2)+' '+cdx.spreadUnit+' · '+cdx.spreadKind),el('p','muted',CDX.conflict));
  p.append(el('p','muted',CDX.reportStatus+' · '+CDX.note),link(CDX.source,CDX.url),link('동일 제공자 홈 · 정수 반올림 참고',CDX.crosscheck));const preview=previewPanel('cdx-note',item.id,reviewReader);if(preview)p.append(preview);return p;
 }
 if(item.id!=='fear_greed')return null;
 const latest=item.rows?.at(-1),accountDay=latest?.date||item.lastAsOf||null;
 const state=fngReader?.status(accountDay)||{current:FNG_PUBLIC},r=state.current;
 if(latest&&latest.date>=r.asOf&&latest.value===r.value&&!state.canRefresh&&!state.loading&&!state.error&&/Alternative\.me/i.test(latest.source||'')&&!reviewReader?.view('fng-source').data)return previewPanel('fng-source',item.id,reviewReader);
 const p=el('section','phase15-public-primary');
 p.append(el('strong','','Alternative.me 공개 심리지수'),el('p','latest',r.value+' 포인트 · '+r.classification),el('p','muted',r.observedAt+' · 보고 · 조회 '+r.checkedOn+' · 계정 저장/자동수집 성공 아님'));
 if(latest?.date===r.asOf&&latest.value!==r.value)p.append(el('p','warning','동일 기준일 계정 수치와 불일치 · 별도 표시'));
 if(latest?.date>r.asOf)p.append(el('p','muted','계정에 더 최근 관측 있음 · 공개 보관판 참고'));
 p.append(link(r.source,r.url));
 if(state.error)p.append(el('p','warning',state.error+' · 기존 공개 관측 유지'));
 if(state.loading||state.canRefresh){const b=el('button','','새 공개 관측 조회');b.type='button';b.disabled=!!state.loading;b.addEventListener('click',()=>onRefresh?.(accountDay));p.append(b);}
 const preview=previewPanel('fng-source',item.id,reviewReader);if(preview)p.append(preview);
 return p;
}

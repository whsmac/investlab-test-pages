import {INDEPENDENT_CHIP_GLOSSARY,CHIP_GLOSSARY_REFERENCE_LINKS} from '../market/phase15-independent-glossary.mjs';
import {reportLabel} from '../market/phase15-report-provenance.mjs';
import {editionSelect} from './phase15-edition-select-ui.mjs';
import {sectionEditionView,personalWatchlistView} from '../market/phase15-section-editions.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
function source(label,url){const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
export function renderEdition(root,view,{id,onSelect}={}){
 root.replaceChildren();const selector=editionSelect(view,{id,onSelect});if(selector)root.append(selector);if(!view.edition){
  root.append(el('p','warning',view.detail));
  if(view.status==='독립 참고 풀이'){
   const dl=el('dl','phase15-original');
   for(const t of INDEPENDENT_CHIP_GLOSSARY)dl.append(el('dt','',t.term),el('dd','',t.definition));
   root.append(dl,el('p','muted','기술 참고 출처 (시장 가격·갱신 증거 아님)'));
   for(const r of CHIP_GLOSSARY_REFERENCE_LINKS){const p=el('p','muted');p.append(source(r.label,r.url));root.append(p);}
  }return;
 }
 const r=view.edition;
 root.append(el('p','muted',(view.historical?'과거 보존판 · ':'최신 보존판 · ')+'기준일 '+r.asOf+' · 수집 '+r.collectedAt+' · 판본 '+r.version),source(r.source,r.sourceUrl));
 if(r.report)root.append(el('p','warning',reportLabel(r.report)+' · 원 제공자 '+r.report.originator+' · 보도/발표일 '+r.report.publishedOn+' · '+r.report.definition),source('이용조건',r.report.rightsUrl));
 if(r.estimated)root.append(el('p','warning','추정 내용 포함'));
 if(r.sectionId==='inventory'){
  const list=el('ul','phase15-original');for(const b of r.payload.bullets)list.append(el('li','',b.originalText+(b.estimated?' (추정)':'')));root.append(list,el('p','phase15-original',r.payload.summary));
 }else if(r.sectionId==='glossary'){
  const dl=el('dl','phase15-original');for(const t of r.payload.terms)dl.append(el('dt','',t.term),el('dd','',t.definition));root.append(dl);
 }else root.append(el('p','phase15-original',r.payload.originalText));
 if(view.history.length>1){const details=el('details');details.append(el('summary','','보존 판본 기록'));for(const h of view.history)details.append(el('p','muted',h.asOf+' · '+h.collectedAt+' · '+h.version),source('출처',h.sourceUrl));root.append(details);}
}
export function renderTextSections(roots,{rows=[],routes=new Map(),knownAt=new Date().toISOString()}={}, {selections=new Map(),onSelect}={}){
 const views=new Map();
 for(const id of ['market_summary','fed_briefing','inventory','glossary'])if(roots[id]){let view=sectionEditionView(rows,id,{routes,knownAt,selection:selections.get(id)});if(id==='glossary'&&!view.edition)view={...view,status:'독립 참고 풀이',detail:'InvestLab 독립 용어 풀이 14개 · 형님 트래커 원문·판본 복제 아님 · 자료 갱신과 별도'};renderEdition(roots[id],view,{id:'phase15-edition-'+id,onSelect:onSelect?key=>onSelect(id,key):undefined});views.set(id,view);}
 return views;
}
export function renderWatchlist(root,view){
 root.replaceChildren();if(view.status!=='본인 목록'){root.append(el('p','warning',view.detail),el('p','muted','공용 화면 데이터 및 기존 공용 브라우저 저장 키에서 개인 목록을 읽지 않음.'));return;}
 root.append(el('p','muted','본인 목록 · 수정 '+view.updatedAt+' · 판본 '+view.version));
 if(!view.items.length){root.append(el('p','muted','등록된 관심종목 없음'));return;}
 const list=el('ul','phase15-members');
 for(const x of view.items){const change=x.change?x.change.value.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+x.change.unit:'—';const li=el('li','',x.ticker+' · '+(x.latest?x.latest.value.toLocaleString('ko-KR')+' · '+x.latest.date:'가격 미확인')+' · '+change+' · '+x.status);if(x.baseline)li.append(el('span','muted',' · 비교 '+x.baseline));if(x.source)li.append(el('span','muted',' · '),source(x.source.label,x.source.url));list.append(li);}
 root.append(list);
}
// No unverified actual document is passed from the public page.
export function renderPrivateWatchlist(root,options={}){
 renderWatchlist(root,personalWatchlistView(options.document,options));
}


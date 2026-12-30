import {prepareCumulativeReviewSummary} from '../market/phase15-cumulative-review-summary.mjs';
import {renderTrackerCumulativeWorklist} from './phase15-tracker-cumulative-worklist-ui.mjs';
import {renderLocalReportCompare} from './phase15-local-report-compare-ui.mjs';
import {renderLocalHistoryCompare} from './phase15-local-history-compare-ui.mjs';
import {renderCumulativeCoverage} from './phase15-cumulative-coverage-ui.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const labels={'same-value':'동일 기준값 일치','different-value':'동일 기준값 차이','same-date-conflict':'동일 날짜 충돌','tracker-only':'트래커만','investlab-only':'InvestLab만'};
const dimensionLabels={label:'정의/규격',source:'출처',unit:'단위',kind:'보고/추정/전망',target:'대상기간',sourceDate:'공표일',dateKind:'날짜 성격','publication-link':'발표판 원천 링크','combined-basis':'복합 기준','date-axis':'관측일/발표판 날짜 구분'};
const axisLabels={'observation-reference':'관측 기준일','report-edition':'보도/발표판 날짜','mixed-axis':'같은 달력 날짜(기준 다름)'};
const reviewView=new WeakMap(),PAGE_SIZE=30;
function reviewEntries(r){
 const rank={'different-value':0,'same-date-conflict':1,'basis-gap':2,'tracker-only':3,'investlab-only':4,unknown:5};
 return [
  ...r.results.filter(x=>x.status!=='same-value').map(x=>({id:x.id,status:x.status,date:x.date,description:[axisLabels[x.axis]+' '+x.date,x.label,x.source,x.unit,x.kind,x.target,x.sourceDate?'공표일 '+x.sourceDate:null,x.dateKind,'트래커 '+x.trackerRows+'건 / InvestLab '+x.investlabRows+'건'].filter(Boolean).join(' · ')})),
  ...(r.basisGaps||[]).map(x=>({id:x.id,status:'basis-gap',date:x.date,description:axisLabels[x.axis]+' '+x.date+' · 대조 후보의 기준 차이: '+x.dimensions.map(k=>dimensionLabels[k]||k).join(', ')+' · 트래커 '+x.trackerCoordinates+'좌표 / InvestLab '+x.investlabCoordinates+'좌표 (숫자 대조 금지)'})),
  ...r.uncomparable.map(x=>({id:x.id||'미확인',status:'unknown',date:'',description:(x.side==='tracker'?'트래커':'InvestLab')+' · '+x.reason}))
 ].sort((a,b)=>rank[a.status]-rank[b.status]||a.id.localeCompare(b.id)||b.date.localeCompare(a.date));
}
function exceptionPanel(target,r){
 let v=reviewView.get(target);
 if(!v||v.result!==r){v={result:r,entries:reviewEntries(r),id:'',status:'',page:0,open:false};reviewView.set(target,v);}
 const root=el('details');root.open=v.open;root.ontoggle=()=>{v.open=root.open;};
 root.append(el('summary','','차이·미확인 좌표 상세 ('+v.entries.length+' 기록)'));
 root.append(el('p','muted','같은 날짜의 기준 차이는 단측 좌표를 함께 검토하기 위한 후보입니다. 수치 일치·차이 또는 정식 수용으로 계산하지 않습니다. 원값은 표시하지 않습니다.'));
 const makeFilter=(label,items,selected,onchange)=>{
  const wrap=el('label','',label+' '),select=el('select');
  for(const [value,name] of items){const opt=el('option','',name);opt.value=value;select.append(opt);}
  select.value=selected;select.onchange=()=>{onchange(select.value);v.page=0;draw();};wrap.append(select);return wrap;
 };
 const names={...labels,'basis-gap':'동일 날짜·기준 차이 후보',unknown:'비교 불능'};
 root.append(makeFilter('지표',[['','전체'],...[...new Set(v.entries.map(x=>x.id))].sort().map(x=>[x,x])],v.id,x=>{v.id=x;}),makeFilter('상태',[['','전체'],...Object.entries(names).filter(([k])=>k!=='same-value')],v.status,x=>{v.status=x;}));
 const content=el('div'),pager=el('div');root.append(content,pager);
 function draw(){
  const filtered=v.entries.filter(x=>(!v.id||x.id===v.id)&&(!v.status||x.status===v.status));
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));v.page=Math.min(v.page,pages-1);
  content.replaceChildren(...filtered.slice(v.page*PAGE_SIZE,(v.page+1)*PAGE_SIZE).map(x=>el('p',x.status==='different-value'||x.status==='same-date-conflict'?'warning':'muted',x.id+' · '+names[x.status]+' · '+x.description)));
  if(!filtered.length)content.append(el('p','muted','해당 좌표 없음'));
  const prev=el('button','','이전'),next=el('button','','다음');prev.type=next.type='button';prev.disabled=v.page===0;next.disabled=v.page===pages-1;
  prev.onclick=()=>{v.page--;draw();};next.onclick=()=>{v.page++;draw();};
  pager.replaceChildren(prev,el('span','muted',' '+(v.page+1)+' / '+pages+'쪽 · '+filtered.length+'기록 '),next);
 }
 draw();return root;
}
export function renderLocalCumulativeCompare(target,reader,{ready=false}={}){
 const state=reader.view(),prior=target.querySelector?.('details[open][data-detail-key]'),details=el('details','phase15-detail');
 details.dataset.detailKey='cumulative-compare';details.open=!!prior||state.status!=='idle';
 details.append(el('summary','','누적 기록 일괄 대조 (실환경 검증용)'),el('p','muted','본인 자료 복원 후 검증할 트래커 누적 JSON을 한 개 또는 여러 개 선택합니다. 여러 파일에서 동일한 근거는 한 번만 대조하고 서로 다른 값은 충돌로 남깁니다. 1단계 게시 자료와 계정의 후속 일별 관측도 출처별로 대조합니다. 장치 안에서만 비교하며 원값을 저장/전송하거나 공식 검증 결과로 바꾸지 않습니다.'));
 const label=el('label','','누적 JSON 파일 '),input=el('input');input.type='file';input.multiple=true;input.accept='.json,application/json';input.id='phase15-cumulative-local-file';label.htmlFor=input.id;label.append(input);
 const open=el('button','','일괄 대조'),clear=el('button','','대조 파일 해제');open.type=clear.type='button';open.disabled=!ready||state.status==='loading';clear.disabled=state.status==='idle';
 open.onclick=()=>void reader.openMany(Array.from(input.files??[]));clear.onclick=()=>reader.clear();
 details.append(label,open,clear,el('p',state.status==='error'?'warning':'muted',ready?state.message:'본인 보관 지표를 열면 대조할 수 있습니다.'));
 if(state.status==='ready'&&state.result){
  const r=state.result;details.append(el('p','muted','트래커 입력 '+r.trackerTotal+'건 · InvestLab 개별 근거 '+r.existingTotal+'건'));
  if(r.selectedFiles>1||r.duplicateTrackerRows>0)details.append(el('p','muted','선택 '+r.selectedFiles+'파일 · 원래 '+r.rawTrackerRows+'행 · 동일 근거 중복 '+r.duplicateTrackerRows+'행 제외'));
  const exportButton=el('button','','대조 요약 파일 저장'),exportStatus=el('p','muted');exportButton.type='button';
  exportButton.onclick=()=>{
   let url,link;
   try{
    if(reader.view().status!=='ready'||reader.view().result!==r)throw Error('stale');
    const summary=prepareCumulativeReviewSummary(r);
    url=URL.createObjectURL(new Blob([JSON.stringify(summary,null,2)+'\n'],{type:'application/json'}));
    link=el('a');link.href=url;link.download='phase15-cumulative-review-'+summary.checkedOn+'.json';link.hidden=true;document.body.append(link);link.click();
    exportStatus.textContent='값·원본·계정정보 없는 검토 요약 파일 생성 요청';
   }catch{exportStatus.textContent='대조 요약 저장 실패 · 다시 대조해 주세요.';}
   finally{link?.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),1000);}
  };
  details.append(exportButton,exportStatus);
  for(const [key,label] of Object.entries(labels))details.append(el('p',key==='different-value'||key==='same-date-conflict'?'warning':'muted',label+' '+r.counts[key]+'좌표'));
  details.append(el('p','muted','날짜/정의/판본 또는 숫자 미확인 '+r.uncomparable.length+'건 · 공식 354칸과 별도'));
  // Compact per-ID dispositions instead of rendering thousands of daily rows.
  const byId=new Map();
  for(const row of r.results){const group=byId.get(row.id)||{};group[row.status]=(group[row.status]||0)+1;byId.set(row.id,group);}
  for(const row of r.uncomparable){const id=row.id||'미확인',group=byId.get(id)||{};group.unknown=(group.unknown||0)+1;byId.set(id,group);}
  const table=el('details');table.append(el('summary','','지표별 대조 상태'));
  for(const [id,g] of byId)table.append(el('p','muted',id+' · '+Object.entries(g).map(([key,count])=>(labels[key]||'미확인')+' '+count).join(' / ')));
  details.append(table,exceptionPanel(target,r));
  const worklist=renderTrackerCumulativeWorklist(r.worklist);if(worklist)details.append(worklist);
  const coverage=renderCumulativeCoverage(target,r.coverage);if(coverage)details.append(coverage);
  const localHistory=renderLocalHistoryCompare(r.localHistory);if(localHistory)details.append(localHistory);
  const localReports=renderLocalReportCompare(r.localReports);if(localReports)details.append(localReports);
 }
 if(state.status!=='ready'){reviewView.delete(target);renderCumulativeCoverage(target,null);}
 target.replaceChildren(details);
}

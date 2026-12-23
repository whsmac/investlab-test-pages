import {researchIndexLabel} from './phase2-research-display.mjs';
// Separately declared expanded candidates; never merge with legacy anchors or model inputs.
import {readCandidateReferences,matchCandidateReferenceHistory,MAX_CANDIDATE_REFERENCES_BYTES} from '../analysis/phase2-event-candidate-references.mjs';
import {filterMarkerEvents,EVENT_MARKER_STYLES,eventMarkerFamily} from '../analysis/phase2-display-range.mjs';
import {mountMarkerTypes} from './phase2-marker-types.mjs';
import {createCandidateObservationLookup} from '../analysis/phase2-candidate-observation-context.mjs';
import {projectMatchedCandidateReferences} from '../analysis/phase2-candidate-reference-display.mjs';
const el=(t,text)=>{const n=document.createElement(t);if(text!==undefined)n.textContent=text;return n;};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확보';
const pathNames={'lower-low-after-rebound':'반등 후 저점 재이탈','rebound-retreat':'반등 후 재하락','rebound-observed':'반등 관측','up-side-only':'사건일 이상 상승 경로','down-side-only':'사건일 이하 하락 경로','within-band':'±3% 내 등락','mixed':'혼조 경로'};
const directionNames={up:'상승',down:'하락','within-band':'±3% 범위'};
function pathLabel(p){const x=p.eventCloseRecovery;const recovery=x.status==='no-threshold-decline'?'−3% 하락 없음':x.status==='not-recovered'?'사건일 종가 미회복':'최초 회복 '+x.firstRecoveryIndex+'관측일 후 · '+(x.status==='recovered-at-end'?'종료 시 회복':'종료 시 다시 하회');return directionNames[p.direction]+' · '+pathNames[p.pathType]+' · '+recovery;}
function appendObservationContext(root,e){
 const box=el('div');box.dataset.expandedObservation=e.date;root.append(box);
 const c=e.observationContext;if(!c){box.append(el('p','현재 입력 관측 경로 미확보 · 후속 관측 보류'));return;}
 box.append(el('p','입력 관측 종가 '+fmt(c.close)+' 포인트 · '+c.date+(c.priorDate?' · 직전 연속 입력 관측 '+c.priorDate+' '+fmt(c.priorClose)+' 포인트 · 변화 '+fmt(c.changePct)+(Number.isFinite(c.changePct)?'%':''):' · 직전 연속 입력 관측 미확보')),
 el('p','사후 관측 조회 기준일 '+c.cutoff+' · 해당 연속 입력구간의 마지막 관측 '+c.availableThrough+' · 거래일·출처·당시 가용성 미검증 · 인과관계 및 예측성과 아님'));
 const details=el('details'),summary=el('summary','1·3·5·10·20·60개 관측 이후 수익률·최대낙폭');details.append(summary,el('p','표시기간과 별개인 현재 입력자료의 사후 관측입니다. 결측 또는 7일 초과 공백은 연결하지 않으며 미래값은 추정하지 않습니다.'));
 for(const f of c.follow){const p=c.pathByWindow?.[f.sessions];const line=el('p',f.sessions+'개 관측 이후 · '+(f.status==='observed'?f.date+' · 수익률 '+fmt(f.returnPct)+'% · 최대낙폭 '+fmt(f.maxDrawdownPct)+'% · '+(p?pathLabel(p):'경로 일치 근거 미확인'):'연속 관측 미확보 또는 수치 계산 보류'));Object.assign(line.dataset,{expandedFollowup:String(f.sessions),status:f.status,date:f.date??'',followPath:p?.pathType??'unclassified',eventCloseRecovery:p?.eventCloseRecovery.status??'unclassified'});details.append(line);}
 box.append(details);
}
function mountObservationContext(details,e){
 const add=()=>{if(details.open&&!details.querySelector('[data-expanded-observation]'))appendObservationContext(details,e);};
 details.addEventListener('toggle',add);add();
}
export function mountExpandedCandidateHistoryOverlay(root,onChange,{idPrefix='lh',externalOnly=false}={}){
 const panel=el('details'),summary=el('summary','확장 이벤트 후보 참조 표시 (로컬)');panel.id=idPrefix+'ExpandedRefs';panel.append(summary,el('p','11번 확장 후보 참조 파일과 현재 입력 지수의 전체 관측 접두부가 같은 경우만 사후 연구 후보를 표시합니다. 탐색조건 재계산·출처 인증·당시 가용성 확인이 아니며 전망과 별개입니다. 기준일 이후 종료 기록은 표시하지 않습니다.'));
 const consent=el('input');consent.type='checkbox';consent.id=idPrefix+'ExpandedConsent';const cl=el('label',' 로컬 후보 참조 이용조건 확인');cl.prepend(consent);
 const file=el('input');file.type='file';file.id=idPrefix+'ExpandedFile';file.accept='.json,application/json';file.disabled=true;const fl=el('label','확장 후보 참조 JSON');fl.append(file);
 const show=el('input');show.id=idPrefix+'ExpandedShow';show.type='checkbox';show.checked=true;const sl=el('label',' 확장 후보 그래프 표시');sl.prepend(show);
 const clear=el('button','확장 후보 자료 지우기');clear.type='button';const status=el('p','확장 후보 참조 미연결');status.id=idPrefix+'ExpandedStatus';status.setAttribute('role','status');const list=el('div');list.id=idPrefix+'ExpandedList';list.style.overflowWrap='anywhere';
 panel.append(cl,fl,sl);const hidden=new Set();mountMarkerTypes(panel,['move','move-down','move-up','daily-ma','monthly-ma','structure','peak','compound'],hidden,onChange);panel.append(clear,status);if(!externalOnly)panel.append(list);root.append(panel);
 let packet=null,serial=0,loadSerial=0,request=null,result=null,opened=new Set(),observationLookup=()=>null;
 function resetContext(){serial++;request=null;result=null;observationLookup=()=>null;list.replaceChildren();opened.clear();}
 function clearPacket(){loadSerial++;packet=null;resetContext();file.value='';file.disabled=!consent.checked;status.textContent='확장 후보 참조 미연결';onChange();}
 consent.onchange=clearPacket;clear.onclick=()=>{consent.checked=false;clearPacket();};show.onchange=onChange;
 file.onchange=async()=>{const token=++loadSerial,f=file.files[0];packet=null;resetContext();status.textContent='후보 참조 파일 확인 중…';onChange();
  try{if(!consent.checked||!f||f.size>MAX_CANDIDATE_REFERENCES_BYTES)throw Error('이용조건 확인 및 5MB 이하 참조 파일 필요');const raw=JSON.parse(await f.text());await readCandidateReferences(raw);
   if(token!==loadSerial||!consent.checked)return;packet=raw;status.textContent='후보 참조 연결 · 현재 지수 자료 비교 필요';onChange();
  }catch(e){if(token===loadSerial)status.textContent='열기 보류: '+e.message;}
 };
 function read(ticker,rows,cutoff,from){
  if(!packet||!consent.checked)return [];
  if(!rows||!cutoff){resetContext();status.textContent='비교할 지수 자료 미연결';return [];}
  if(!request||request.ticker!==ticker||request.rows!==rows||request.cutoff!==cutoff){
   resetContext();request={ticker,rows,cutoff};const token=serial,source=packet;status.textContent='관측 입력 지문 비교 중…';
   matchCandidateReferenceHistory(source,{ticker,rows,cutoff}).then(r=>{if(token!==serial||source!==packet)return;result=r;if(r.status==='observed-prefix-match')observationLookup=createCandidateObservationLookup(rows,cutoff);onChange();}).catch(e=>{if(token!==serial||source!==packet)return;result={status:'error',events:[],error:e.message};onChange();});return [];
  }
  if(!result)return [];
  const labels={'index-unavailable':'참조 지수 없음','record-after-cutoff':'참조 종료일이 현재 기준일 이후 · 표시 보류','prefix-unavailable':'전체 유효 관측 접두부 미확보','prefix-mismatch':'관측 입력 지문 불일치','observed-prefix-match':'입력 관측 접두부 일치','error':'비교 보류'};
  const previous=[...list.querySelectorAll('details[data-expanded-candidate]')];if(previous.length)opened=new Set(previous.filter(n=>n.open).map(n=>n.dataset.expandedCandidate));
  list.replaceChildren();
  const events=result.events.filter(e=>e.date>=from&&e.date<=cutoff).slice().sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
  status.textContent=labels[result.status]+' · '+events.length+'개 표시범위 후보'+(result.error?' · '+result.error:'')+' · 탐색조건·출처·당시 가용성 미검증';
  const shown=events.slice(-100).map((e,i)=>({...e,number:i+1,key:e.ticker+'|'+e.id,observationContext:observationLookup(e.date)}));
  for(const e of shown){const d=el('details');d.dataset.expandedCandidate=e.id;d.open=opened.has(e.id);const style=EVENT_MARKER_STYLES[eventMarkerFamily(e.kind,e.direction)];d.append(el('summary',e.number+'. '+e.date+' · '+style.label),el('p','후보 ID '+e.id+' · 유형 '+e.kind+' · 방향 '+e.direction+' · 참조 파일 관측 종료일 '+e.recordThrough+' · 현재 관측 지문 일치, 영구 ID·출처 미검증'),el('p','참조 기록 지문 '+e.recordDigest+' · 탐색 조건 지문 '+result.profileDigest+' · 조건 재계산 아님'));mountObservationContext(d,e);list.append(d);}
  if(events.length>100)list.append(el('p','최근 100건 표시 · 과거 조회기간을 축소하세요.'));
  return show.checked?filterMarkerEvents(shown,hidden):[];
 }
 async function externalReview(ticker,rows,cutoff,visible){
  if(!packet||!consent.checked)return {status:'no-reference',events:[],markers:[],total:0};
  const source=packet,token=loadSerial;const r=await matchCandidateReferenceHistory(source,{ticker,rows,cutoff});
  if(source!==packet||token!==loadSerial||!consent.checked)return {status:'stale',events:[],markers:[],total:0};
  // The hash check is shared, but the display range and capacity are independent
  // for each chart. A stale projector never yields references after replacement/withdrawal.
  const lookup=r.status==='observed-prefix-match'?createCandidateObservationLookup(rows,cutoff):()=>null;
  const project=(scope,options={})=>{
   if(source!==packet||token!==loadSerial||!consent.checked)return {status:'stale',events:[],markers:[],total:0};
   const scoped=projectMatchedCandidateReferences(r,scope,{...options,show:show.checked,hidden}),events=scoped.events.map(e=>({...e,observationContext:lookup(e.date)})),byKey=new Map(events.map(e=>[e.key,e]));
   return {...scoped,events,markers:scoped.markers.map(e=>byKey.get(e.key))};
  };
  return {...project(visible),project};
 }
 return {review:read,externalReview,clear(){consent.checked=false;clearPacket();},select(e,group=[e]){panel.open=true;const keys=new Set(group.map(x=>x.id));const ds=[...list.querySelectorAll('details')].filter(n=>keys.has(n.dataset.expandedCandidate));for(const d of ds)d.open=true;ds.find(n=>n.dataset.expandedCandidate===e.id)?.querySelector('summary')?.focus({preventScroll:true});}};
}

// Shared display of independently matched reference rows, never legacy anchors.
// The caller supplies its actual visible range and controls the marker layer.
export function renderExternalCandidateList(root,context,{label='관측 입력'}={}){
 const opened=new Set([...root.querySelectorAll('details[data-expanded-candidate]')].filter(n=>n.open).map(n=>n.dataset.expandedCandidate));
 root.replaceChildren();root.hidden=context.status==='no-reference'||context.status==='stale';
 if(root.hidden)return ()=>{};
 const labels={'index-unavailable':'참조 지수 없음','record-after-cutoff':'참조 종료일이 현재 기준일 이후 · 표시 보류','prefix-unavailable':'전체 유효 관측 접두부 미확보','prefix-mismatch':'관측 입력 지문 불일치','observed-prefix-match':label+' 접두부 일치','error':'비교 보류'};
 const p=el('p',(labels[context.status]??'비교 중')+' · 현재 표시범위 '+context.total+'개 확장 후보 · 탐색조건·출처·가용성 미검증');p.setAttribute('role','status');p.dataset.expandedContextStatus=context.status;root.append(p);
 const outer=el('details');outer.open=opened.size>0;outer.append(el('summary','확장 후보 참조 목록'),el('p','번호는 각 그래프의 표시 순번이며 영구 사건번호가 아닙니다.'));root.append(outer);
 const nodes=new Map();
 for(const e of context.events){
  const d=el('details');d.dataset.expandedCandidate=e.id;d.open=opened.has(e.id);
  const style=EVENT_MARKER_STYLES[eventMarkerFamily(e.kind,e.direction)];
  d.append(el('summary',e.number+'. '+e.date+' · '+style.label),el('p','후보 ID '+e.id+' · 유형 '+e.kind+' · 방향 '+e.direction+' · 기록 관측 종료일 '+e.recordThrough+' · '+(e.exactBar?'관측일 일치':'유효 관측점 미확보 · 목록만')),el('p','참조 기록 지문 '+e.recordDigest+' · 탐색 조건 지문 '+e.profileDigest+' · 조건 재계산 아님'));d.style.overflowWrap='anywhere';mountObservationContext(d,e);outer.append(d);nodes.set(e.key,d);
 }
 if(context.total>100)outer.append(el('p','최근 100건 표시 · 조회범위를 축소하세요.'));
 return (e,group=[e])=>{outer.open=true;for(const x of group){const d=nodes.get(x.key);if(d)d.open=true;}nodes.get(e.key)?.querySelector('summary')?.focus({preventScroll:true});};
}

// The selected current reference is in memory only. No permanent route, external resource,
// source inference, storage or model input is opened by the dialog. Selected local input context only.
export function closeExpandedCandidatePopup(){const d=document.getElementById('expandedCandidatePopup');if(d){if(d.open)d.close();d.remove();}}
export function showExpandedCandidatePopup(event,group=[event]){
 closeExpandedCandidatePopup();
 const d=el('dialog');d.id='expandedCandidatePopup';d.setAttribute('aria-labelledby','expandedCandidatePopupTitle');d.style.cssText='max-width:min(92vw,560px);max-height:85vh;overflow:auto;background:#101b30;color:#edf3ff;border:1px solid #50617d;border-radius:10px;padding:16px;box-sizing:border-box;overflow-wrap:anywhere';
 const title=el('h3','확장 이벤트 후보 참조');title.id='expandedCandidatePopupTitle';d.append(title,el('p','입력 지문 일치 및 연구 기준일 이내 참조만 표시합니다. 탐색조건·출처·당시 가용성은 미검증이며 영구 사건번호가 아닙니다.'));
 for(const e of group){const item=el('section');item.dataset.expandedPopupRef=e.key;item.append(el('h4',researchIndexLabel(e.ticker)+' · '+e.date+' · '+EVENT_MARKER_STYLES[eventMarkerFamily(e.kind,e.direction)].label),el('p','후보 ID '+e.id+' · 유형 '+e.kind+' · 방향 '+e.direction+' · 기록 관측 종료일 '+e.recordThrough),el('p','참조 기록 지문 '+e.recordDigest+' · 탐색 조건 지문 '+e.profileDigest));appendObservationContext(item,e);d.append(item);}
 const close=el('button','닫기');close.type='button';close.onclick=()=>d.close();d.append(close);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();close.focus();
}

import {reviewForecastDetailNotes,FORECAST_DETAIL_NOTE_FORMAT,MAX_DETAIL_NOTE_BYTES} from '../analysis/phase2-forecast-detail-notes.mjs';
const el=(root,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;root.append(e);return e;};
const labels={'input-source':'당시 활용 자료','decision-basis':'당시 판단 근거','error-hypothesis':'사후 오차 원인 가설'};
export function mountForecastDetailNotesPanel(root,{recordRoot,getSource}){
 const panel=el(root,'details');panel.id='fvDetailNotes';el(panel,'summary','예측 기록별 당시 자료·판단 근거·오차 원인 (로컬)');
 el(panel,'p','지원 형식: '+FORECAST_DETAIL_NOTE_FORMAT+' · 예측 버전·지수·모델·시각·입력/설정 해시가 일치하는 메모만 연결합니다. 당시 자료는 자료 마감 이전 가용·발행 이전 기록이 입력된 경우에만 표시하며, 사후 오차 원인은 목표 관측 이후 가설로 분리합니다. 입력 선언과 원문 진위·인과관계는 독립 검증되지 않습니다.');
 const help=el(panel,'details');el(help,'summary','상세 자료 파일 작성 조건');
 el(help,'p','최상위 format, notes 배열. 각 메모는 id, reference, kind, sourceRef, availableAt, recordedAt, text 항목으로 구성합니다. kind: input-source(당시 활용 자료), decision-basis(당시 판단 근거), error-hypothesis(사후 오차 가설).');
 el(help,'p','reference에는 해당 원본 예측 기록의 seriesId, version, ticker, modelId, modelVersion, mode, baseDate, targetDate, issuedAt, recordedAt, inputAvailableThrough, inputHash, parametersHash를 그대로 사용하세요. 메모 시각은 ISO 날짜·시각, sourceRef는 실제 보유 출처, text는 메모 원문입니다.');
 const consentLabel=el(panel,'label',' 메모 자료의 이용조건 확인');const consent=document.createElement('input');consent.type='checkbox';consent.id='fvDetailNotesConsent';consentLabel.prepend(consent);
 const label=el(panel,'label','상세 자료 JSON (최대 1MB)');const file=el(label,'input');file.type='file';file.accept='.json,application/json';file.id='fvDetailNotesFile';file.disabled=true;
 const button=el(panel,'button','상세 자료 지우기');button.type='button';button.id='fvDetailNotesClear';
 const status=el(panel,'p','상세 자료 미연결');status.id='fvDetailNotesStatus';status.setAttribute('role','status');
 let result=null,records=[],generation=0,warning='';
 function sync(next=records){
  records=next??[];file.disabled=!consent.checked||!getSource();
  const map=new Map(records.map(r=>[r.seriesId+'|'+r.version,r])),byRecord=new Map();
  for(const n of result?.accepted??[]){const a=byRecord.get(n.recordKey)??[];a.push(n);byRecord.set(n.recordKey,a);}
  let count=0;
  for(const node of recordRoot.querySelectorAll('[data-fv-detail-note-record]')){
   node.replaceChildren();const r=map.get(node.dataset.fvDetailNoteRecord);if(!r)continue;
   const notes=byRecord.get(node.dataset.fvDetailNoteRecord)??[],pre=notes.filter(n=>n.kind!=='error-hypothesis'),post=notes.filter(n=>n.kind==='error-hypothesis');
   const d=el(node,'details');el(d,'summary','당시 자료·판단 근거 및 사후 오차 원인 보기');
   for(const n of pre){const article=el(d,'article');article.dataset.fvDetailNote=n.id;el(article,'h4',labels[n.kind]+' · 사용자 입력 시점 선언');el(article,'p',n.text);el(article,'p','출처: '+n.sourceRef+' · 가용 '+n.availableAt+' · 기록 '+n.recordedAt);count++;}
   if(!pre.length)el(d,'p','해당 예측 버전의 당시 자료·판단 근거 미확보');
   if(r.targetInView&&r.status==='local-target-comparison'){
    for(const n of post){const article=el(d,'article');article.dataset.fvDetailNote=n.id;el(article,'h4',labels[n.kind]+' · 인과관계 미검증');el(article,'p',n.text);el(article,'p','출처: '+n.sourceRef+' · 가용 '+n.availableAt+' · 기록 '+n.recordedAt);count++;}
    if(!post.length)el(d,'p','해당 목표일 오차 원인 가설 미확보');
   }else el(d,'p','목표일이 조회범위 밖이거나 관측 미확정 · 사후 오차 원인 열람 보류');
  }
  status.textContent=warning||(!result?'상세 자료 미연결':'입력 연결 '+result.accepted.length+'건 · 시점/기록 불일치 보류 '+result.rejected.length+'건 · 현재 표시 '+count+'건 · 독립 검증 0건');
 }
 function invalidate(){++generation;result=null;warning='';file.value='';sync();}
 consent.onchange=invalidate;button.onclick=()=>{consent.checked=false;invalidate();};
 file.onchange=async()=>{const token=++generation,f=file.files[0],source=getSource();result=null;warning='상세 자료 확인 중…';sync();try{
  if(!source||!consent.checked||!f||!f.size||f.size>MAX_DETAIL_NOTE_BYTES)throw Error('예측자료 및 메모 이용조건·파일 크기 확인');
  const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
  if(token!==generation||!consent.checked||!getSource())return;
  result=reviewForecastDetailNotes(raw,source.packet,{consent:true,asOf:source.asOf});warning='';sync();
 }catch(e){if(token===generation){warning='상세 자료 검토 보류: '+e.message;sync();}}};
 return {sync,clear(){consent.checked=false;records=[];invalidate();}};
}

import {reviewScheduledEvents,MAX_SCHEDULED_EVENT_BYTES} from '../analysis/shared-scheduled-event-review.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function attachScheduledEventReview(dialog,onSchedule=()=>{}){
 const root=el('details');root.id='caScheduledEvents';root.append(el('summary','예정 시장 이벤트 (연구용)'),el('p','수동 입력 자료의 한국시간 일정입니다. 일정 및 출처 미검증 · 실제 알림 없음.'));
 const consent=el('input');consent.type='checkbox';consent.id='csConsent';const label=el('label',' 연구 자료 이용조건 확인');label.prepend(consent);
 const file=el('input');file.type='file';file.id='csFile';file.accept='.json,application/json';file.disabled=true;const fl=el('label','예정 이벤트 JSON');fl.append(file);
 const days=el('select');days.id='csDays';for(const n of [7,30])days.append(new Option(n+'일',String(n)));const dl=el('label','예정 기간');dl.append(days);
 const run=el('button','예정 일정 확인');run.type='button';run.id='csRun';run.disabled=true;
 const reset=el('button','자료 지우기');reset.type='button';reset.id='csClear';
 const status=el('p','예정 자료 미연결');status.id='csStatus';status.setAttribute('role','status');const output=el('div');output.id='csResults';root.append(label,fl,dl,run,reset,status,output);dialog.append(root);
 let epoch=0;function clear(){epoch++;onSchedule(null);output.replaceChildren();status.textContent='예정 자료 미연결';run.disabled=!consent.checked||!file.files.length;}
 function resetFile(){file.value='';file.disabled=!consent.checked;clear();}
 consent.onchange=resetFile;file.onchange=days.onchange=clear;reset.onclick=()=>{consent.checked=false;resetFile();};dialog.addEventListener('close',resetFile,{once:true});
 const labels={cancelled:'취소',restored:'재등록',rescheduled:'일정 변경',metadata:'기록 갱신'};
 const when=x=>x.scheduledDate+' '+(x.scheduledAt?new Date(Date.parse(x.scheduledAt)+9*3600000).toISOString().slice(11,16):'시각 미확인');
 function showEvent(parent,x){
  const a=el('article');
  a.append(el('h4',x.title+' · v'+x.version),el('p','한국시간 '+when(x)),el('p','기록 '+x.recordedAt+' · 출처 '+x.sourceUrl));
  if(x.recordTiming){
   const timing={unknown:'예정 시각 미상 · 사전 기록 여부 미확인',before:'예정 시각 전 기록','at-or-after':'예정 시각과 같거나 이후에 기록'};
   a.append(el('p','해당 버전 · '+timing[x.recordTiming]));
  }
  parent.append(a);
 }
 run.onclick=async()=>{clear();const g=epoch;try{
  const f=file.files[0];
  if(!consent.checked||!f||f.size>MAX_SCHEDULED_EVENT_BYTES)throw Error('파일 및 이용조건 확인');
  run.disabled=true;
  const p=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()));
  if(g!==epoch||!dialog.open||!consent.checked)return;
  const asOf=new Date().toISOString();
  const r=reviewScheduledEvents(p,{asOf,consent:true,days:Number(days.value)});
  onSchedule({packet:p,asOf});
  status.textContent=r.start+' ~ '+r.end+' · 예정 후보 '+r.rows.length+'건 · 취소 기록 '+r.cancelledCount+'건 (입력 전체 최신 상태)';
  for(const x of r.rows)showEvent(output,x);
  if(r.elapsed.length){
   const d=el('details');d.id='csElapsed';
   d.append(el('summary','예정 시각 경과 · 실제 발표 미확인 '+r.elapsed.length+'건'));
   for(const x of r.elapsed)showEvent(d,x);
   output.append(d);
  }
  if(r.previous.length){
   const d=el('details');d.id='csPrevious';
   d.append(el('summary','지난 '+days.value+'일 일정 · 실제 발표 미확인 '+r.previous.length+'건'),
    el('p','한국시간 '+r.previousStart+'부터 어제까지 최신 유효 버전만 표시합니다. 취소한 일정과 오늘 일정은 제외합니다. 예정 건수나 실제 발생 건수에 더하지 않습니다.'));
   for(const x of r.previous)showEvent(d,x);
   output.append(d);
  }
  if(r.changes.length){
   const d=el('details');d.id='csChanges';
   d.append(el('summary','조회 기간에 걸친 일정 수정 이력 '+r.changes.length+'건'),el('p','변경 전이나 후가 조회 기간에 해당하는 기록입니다. 과거 버전은 예정 건수에 더하지 않습니다.'));
   for(const {kind,before,after,latestVersion} of r.changes){
    const a=el('article');
    a.append(el('h4',labels[kind]+' · '+after.title+' · '+after.id),
     el('p','한국시간 v'+before.version+' '+when(before)+' → v'+after.version+' '+when(after)+(after.status==='cancelled'?' (취소)':'')),
     el('p','최신 v'+latestVersion+' · 기록 '+after.recordedAt+' · 출처 '+after.sourceUrl));
    d.append(a);
   }
   output.append(d);
  }
  output.append(el('p','일정 미검증 · 후보 없음은 일정 없음의 의미가 아닙니다. 실제 팝업·이메일 없음'));
 }catch(e){if(g===epoch)status.textContent='검토 보류: '+e.message;}finally{if(g===epoch)run.disabled=!consent.checked||!file.files.length;}};
}

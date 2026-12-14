import {reviewScheduledEvents,MAX_SCHEDULED_EVENT_BYTES} from '../analysis/shared-scheduled-event-review.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function attachScheduledEventReview(dialog){
 const root=el('details');root.id='caScheduledEvents';root.append(el('summary','예정 시장 이벤트 (연구용)'),el('p','수동 입력 자료의 한국시간 일정입니다. 일정 및 출처 미검증 · 실제 알림 없음.'));
 const consent=el('input');consent.type='checkbox';consent.id='csConsent';const label=el('label',' 연구 자료 이용조건 확인');label.prepend(consent);
 const file=el('input');file.type='file';file.id='csFile';file.accept='.json,application/json';file.disabled=true;const fl=el('label','예정 이벤트 JSON');fl.append(file);
 const days=el('select');days.id='csDays';for(const n of [7,30])days.append(new Option(n+'일',String(n)));const dl=el('label','예정 기간');dl.append(days);
 const run=el('button','예정 일정 확인');run.type='button';run.id='csRun';run.disabled=true;
 const reset=el('button','자료 지우기');reset.type='button';reset.id='csClear';
 const status=el('p','예정 자료 미연결');status.id='csStatus';status.setAttribute('role','status');const output=el('div');output.id='csResults';root.append(label,fl,dl,run,reset,status,output);dialog.append(root);
 let epoch=0;function clear(){epoch++;output.replaceChildren();status.textContent='예정 자료 미연결';run.disabled=!consent.checked||!file.files.length;}
 function resetFile(){file.value='';file.disabled=!consent.checked;clear();}
 consent.onchange=resetFile;file.onchange=days.onchange=clear;reset.onclick=()=>{consent.checked=false;resetFile();};dialog.addEventListener('close',resetFile,{once:true});
 run.onclick=async()=>{clear();const g=epoch;try{const f=file.files[0];if(!consent.checked||!f||f.size>MAX_SCHEDULED_EVENT_BYTES)throw Error('파일 및 이용조건 확인');run.disabled=true;const p=JSON.parse(await f.text());if(g!==epoch||!dialog.open||!consent.checked)return;const r=reviewScheduledEvents(p,{asOf:new Date().toISOString(),consent:true,days:Number(days.value)});status.textContent=r.start+' ~ '+r.end+' · 예정 후보 '+r.rows.length+'건 · 취소 기록 '+r.cancelledCount+'건';for(const x of r.rows){const a=el('article');a.append(el('h4',x.title+' · v'+x.version),el('p','한국시간 '+x.scheduledDate+' · '+(x.scheduledAt?new Date(Date.parse(x.scheduledAt)+9*3600000).toISOString().slice(11,16):'시각 미확인')),el('p','기록 '+x.recordedAt+' · 출처 '+x.sourceUrl));output.append(a);}output.append(el('p','일정 미검증 · 후보 없음은 일정 없음의 의미가 아닙니다. 실제 팝업·이메일 없음'));
 }catch(e){if(g===epoch)status.textContent='검토 보류: '+e.message;}finally{if(g===epoch)run.disabled=!consent.checked||!file.files.length;}};
}

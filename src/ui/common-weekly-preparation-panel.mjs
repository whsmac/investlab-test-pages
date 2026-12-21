// Explicit preparation from saved shared weekly report; no recipients, transport or network.
import {prepareWeeklyReview,weeklyReviewText,weeklyScreenText} from '../analysis/shared-weekly-delivery-review.mjs';
import {MAX_REPORT_BYTES} from '../analysis/shared-report-demo.mjs';
import {MAX_SCHEDULED_EVENT_BYTES} from '../analysis/shared-scheduled-event-review.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function attachWeeklyPreparation(dialog){
 const root=el('details');root.id='caWeeklyPreparation';root.append(el('summary','주간 종합보고서 화면 검토 및 발송 준비 (실제 미발송)'),el('p','저장한 합성 주간보고서를 화면에서 직접 확인합니다. 발송 준비는 별도 검토이며 실제 이메일은 발송하지 않습니다.'));
 const consent=el('input');consent.type='checkbox';consent.id='wpConsent';const label=el('label',' 합성 자료 이용조건 확인');label.prepend(consent);root.append(label);
 const field=(id,tag,type,title)=>{const x=el(tag);x.id=id;if(type)x.type=type;const l=el('label',title);l.append(x);root.append(l);return x;};
 const report=field('wpReport','input','file','저장한 주간보고서 JSON');report.accept='.json,application/json';
 const time=field('wpSchedule','input','datetime-local','검토용 예정시각 (한국시간)');
 const ndx=field('wpNDX','textarea',null,'나스닥100 최신 급등·급락 자료 부족 사유');ndx.maxLength=1000;
 const spx=field('wpSPX','textarea',null,'S&P500 최신 급등·급락 자료 부족 사유');spx.maxLength=1000;
 const events=field('wpEvents','input','file','예정 이벤트 JSON (선택)');events.accept='.json,application/json';
 const screen=el('button','화면에서 바로 보기');screen.type='button';screen.id='wpScreen';
 const run=el('button','발송 준비 검토');run.type='button';run.id='wpRun';
 const save=el('button','검토 원본 JSON 저장');save.type='button';save.id='wpSave';save.disabled=true;
 const status=el('p','미연결 · 실제 발송 없음');status.id='wpStatus';status.setAttribute('role','status');
 const preview=el('details');preview.append(el('summary','화면 검토 내용 펼쳐보기'));const output=el('pre');output.id='wpText';output.style.whiteSpace='pre-wrap';output.style.overflowWrap='anywhere';preview.append(output);root.append(screen,run,save,status,preview);dialog.append(root);
 let epoch=0,packet=null;
 function clear(){epoch++;packet=null;save.disabled=true;output.textContent='';status.textContent='발송 준비 미검토 · 실제 발송 없음';run.disabled=screen.disabled=!consent.checked;for(const x of [report,time,ndx,spx,events])x.disabled=!consent.checked;}
 function reset(){report.value=events.value=time.value=ndx.value=spx.value='';clear();}
 consent.onchange=()=>{if(!consent.checked)reset();else clear();};for(const x of [report,time,ndx,spx,events])x.addEventListener(x.tagName==='TEXTAREA'?'input':'change',clear);dialog.addEventListener('close',reset,{once:true});
 screen.onclick=async()=>{clear();const g=epoch;try{const f=report.files[0];if(!consent.checked||!f||f.size>MAX_REPORT_BYTES)throw Error('주간보고서·이용조건 확인');screen.disabled=true;
 const raw=JSON.parse(await f.text());if(g!==epoch||!dialog.open||!consent.checked)return;
 const v=weeklyScreenText(raw,{asOf:new Date().toISOString(),consent:true,requested:true});if(g!==epoch||!dialog.open||!consent.checked)return;
 output.textContent=v.text;preview.open=true;status.textContent=(v.stale?'과거 주간자료 · 최신 자료 아님':'주간자료 화면 표시')+' · 실제 이메일 미발송';
 }catch(e){if(g===epoch)status.textContent='화면 검토 보류: '+e.message;}finally{if(g===epoch)screen.disabled=!consent.checked;}};
 run.onclick=async()=>{clear();const g=epoch;try{const f=report.files[0],c=events.files[0];if(!consent.checked||!f||f.size>MAX_REPORT_BYTES||(c&&c.size>MAX_SCHEDULED_EVENT_BYTES)||!time.value)throw Error('주간보고서·검토 시각·이용조건 확인');run.disabled=true;
 const raw=JSON.parse(await f.text()),calendar=c?JSON.parse(await c.text()):null;if(g!==epoch||!dialog.open||!consent.checked)return;
 const now=new Date().toISOString(),prepared=await prepareWeeklyReview({report:raw,scheduledAt:time.value+':00+09:00',reviewedAt:now,marketReview:[{ticker:'NDX',status:'insufficient',note:ndx.value},{ticker:'SPX',status:'insufficient',note:spx.value}],scheduledEvents:calendar},{asOf:now,consent:true});const text=await weeklyReviewText(prepared,{asOf:now,consent:true});if(g!==epoch||!dialog.open||!consent.checked)return;packet=prepared;output.textContent=text;status.textContent='주간보고서 v'+raw.version+' 검토 원본 확인 · 실제 발송 없음';save.disabled=false;
 }catch(e){if(g===epoch)status.textContent='준비 보류: '+e.message;}finally{if(g===epoch)run.disabled=!consent.checked;}};
 save.onclick=()=>{if(!packet||!consent.checked)return;const u=URL.createObjectURL(new Blob([JSON.stringify(packet)],{type:'application/json'})),a=el('a');a.href=u;a.download='INVESTLAB-weekly-review-'+packet.report.end+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);status.textContent='검토 파일 저장 요청 완료 · 실제 미발송';};
 clear();
}


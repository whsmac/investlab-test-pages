import {reviewForecastChanges} from '../analysis/shared-forecast-change-review.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function attachForecastChangeReview(dialog){
 const root=el('details');root.id='caForecastChanges';root.append(el('summary','시장전망 변경 검토 (실제 알림 아님)'),el('p','12번 예측 버전 파일을 동일 기준일·목표일에서 비교합니다. 중요도·변경 원인은 독립 검증 전입니다.'));
 const consent=el('input');consent.type='checkbox';consent.id='cfConsent';const label=el('label',' 연구 자료 이용조건 확인');label.prepend(consent);
 const file=el('input');file.type='file';file.id='cfFile';file.accept='.json,application/json';file.disabled=true;const fl=el('label','예측 버전 JSON');fl.append(file);
 const days=el('select');days.id='cfDays';for(const n of [7,30,90])days.append(new Option(n+'일',String(n)));const dl=el('label','최근 기록 기간');dl.append(days);
 const run=el('button','전망 변경 비교');run.type='button';run.id='cfRun';run.disabled=true;
 const reset=el('button','자료 지우기');reset.type='button';reset.id='cfClear';
 const status=el('p','전망 변경 자료 미연결');status.id='cfStatus';status.setAttribute('role','status');const output=el('div');output.id='cfResults';root.append(label,fl,dl,run,reset,status,output);dialog.append(root);
 let epoch=0;function clear(){epoch++;output.replaceChildren();status.textContent='전망 변경 자료 미연결';run.disabled=!consent.checked||!file.files.length;}
 function resetFile(){file.value='';file.disabled=!consent.checked;clear();}
 consent.onchange=resetFile;file.onchange=days.onchange=clear;reset.onclick=()=>{consent.checked=false;resetFile();};
 dialog.addEventListener('close',()=>{epoch++;output.replaceChildren();file.value='';},{once:true});
 run.onclick=async()=>{clear();const g=epoch;try{const f=file.files[0];if(!consent.checked||!f||f.size>8000000)throw Error('파일 및 이용조건 확인');run.disabled=true;const p=JSON.parse(await f.text());if(g!==epoch||!dialog.open||!consent.checked)return;const r=reviewForecastChanges(p,{asOf:new Date().toISOString(),consent:true,days:Number(days.value)});status.textContent='변경 후보 '+r.total+'건 · 제외 '+r.excluded.length+'건 · 실제 알림 없음';
 for(const x of r.rows){const a=el('article');a.append(el('h4',x.ticker+' · '+x.modelId+' · v'+x.previousVersion+' → v'+x.version),el('p','기준 '+x.baseDate+' · 목표 '+x.targetDate+' · '+x.previousTarget.toFixed(2)+' → '+x.currentTarget.toFixed(2)+' · 변화 '+x.changeReturnPctPoints.toFixed(2)+'%p'),el('p','기록 '+x.previousRecordedAt+' → '+x.recordedAt),el('p','모델 설정 '+(x.modelConfigurationChanged?'변경':'동일 선언')+' · 입력 해시 '+(x.inputHashChanged?'변경':'동일 선언')+' · 원인·중요도 미확인'));output.append(a);}
 if(r.omittedCount)output.append(el('p','미표시 '+r.omittedCount+'건'));output.append(el('p','실제 전망·경보·모델 반영 없음'));const link=el('a','12번 예측성과·자료 관리 열기');link.href='model-review.html';link.target='_blank';link.rel='noopener noreferrer';output.append(link);
 }catch(e){if(g===epoch)status.textContent='검토 보류: '+e.message;}finally{if(g===epoch)run.disabled=!consent.checked||!file.files.length;}};
}

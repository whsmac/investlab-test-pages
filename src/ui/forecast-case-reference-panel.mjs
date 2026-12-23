import {researchIndexLabel,researchModelLabel} from './phase2-research-display.mjs';
import {compareForecastCaseReference} from '../analysis/forecast-case-reference-review.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function mountForecastCaseRecall(root,{getSource,openExact}){
 const details=el('details');details.id='fvCaseRecall';
 details.append(el('summary','개별 예측 사례 원본 대조'),el('p','국면 연구 등에서 저장한 사례 JSON과 위의 예측·관측 JSON을 각각 직접 선택하세요. 선언된 사례 요약 필드만 대조하며 전체 예측경로 및 실제 발행 원본 동일성은 확인하지 않습니다.'));
 const consent=el('input');consent.id='fcrConsent';consent.type='checkbox';const label=el('label',' 두 자료 로컬 이용조건 확인');label.prepend(consent);
 const file=el('input');file.id='fcrFile';file.type='file';file.accept='.json,application/json';const fl=el('label','사례 요약 JSON');fl.append(file);
 const run=el('button','사례 원본 대조');run.id='fcrRun';run.type='button';
 const open=el('button','일치 버전 상세 열기');open.id='fcrOpen';open.type='button';
 const reset=el('button','사례 자료 지우기');reset.id='fcrClear';reset.type='button';
 const status=el('p');status.id='fcrStatus';status.setAttribute('role','status');const output=el('div');output.id='fcrOutput';
 details.append(label,fl,run,open,reset,status,output);root.after(details);
 let generation=0,result=null,opening=false,busy=false;
 function invalidate(){++generation;result=null;busy=false;open.disabled=true;output.replaceChildren();const enabled=!!getSource()&&consent.checked;consent.disabled=!getSource();file.disabled=!enabled;run.disabled=!enabled||!file.files.length;status.textContent=!getSource()?'먼저 예측·관측 JSON을 불러오세요':file.files.length&&consent.checked?'사례 대조 대기':'사례 요약 자료 미연결';}
 function clear(){consent.checked=false;file.value='';invalidate();}
 consent.onchange=()=>{file.value='';invalidate();};file.onchange=invalidate;reset.onclick=clear;
 function sourceChanged(){clear();}
 function viewChanged(){if(!opening){invalidate();}}
 run.onclick=async()=>{invalidate();const token=generation,s=getSource();try{
  const f=file.files[0];if(!s||!consent.checked||!f||f.size>100000)throw Error('두 로컬 자료 및 100KB 이하 사례 확인');
  busy=true;run.disabled=true;const raw=JSON.parse(await f.text());if(token!==generation||!consent.checked||getSource()?.packet!==s.packet)return;
  const r=compareForecastCaseReference(raw,s.packet,{consent:true,asOf:s.asOf});
  status.textContent=({'summary-match':'선언한 요약 필드 일치 · 실제 원본 독립 검증 전','missing-version':'동일 사례 ID·버전 미확보 · 자동 대체 안 함','conflict':'동일 ID·버전의 요약 필드 불일치 · 상세 선택 보류','incomplete':'기준/목표 관측 또는 사례 시점 조건 미확보'})[r.status];
  output.append(el('p',researchIndexLabel(r.ticker)+' · '+r.mode+' · '+researchModelLabel(r.modelId)+' · '+r.seriesId+' v'+r.version),el('p','기준 '+r.baseDate+' · 목표 '+r.targetDate));
  if(r.differentFields.length)output.append(el('p','불일치 필드: '+r.differentFields.join(', ')));
  output.append(el('p','전체 경로 및 발행·실측 출처 독립 검증 전 · 모델 반영 금지'));
  if(r.status==='summary-match'){result=r;open.disabled=false;}
 }catch(e){if(token===generation)status.textContent='사례 대조 보류: '+e.message;}finally{if(token===generation){busy=false;run.disabled=!getSource()||!consent.checked||!file.files.length;}}};
 open.onclick=()=>{if(!result||busy||!consent.checked||!getSource())return;opening=true;try{const ok=openExact(result);status.textContent=ok?'일치 요약의 정확한 버전 상세 열림 · 원본 독립 검증 전':'일치 요약 확인 · 기존 화면 표시 한도 또는 조회 조건으로 상세 열기 보류';}catch(e){status.textContent='상세 열기 보류: '+e.message;}finally{opening=false;}};
 if(location.hash==='#fvCaseRecall')details.open=true;
 invalidate();return {sourceChanged,viewChanged};
}

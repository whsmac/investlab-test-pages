import {reviewRegimeContext} from '../analysis/shared-regime-context-review.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function attachRegimeContextReview(dialog){
 const root=el('details');root.id='caRegimeContext';root.append(el('summary','시장 국면·유사사례·예측성과 검토'),el('p','09·10번 참고자료와 11번 이벤트, 12번 예측 사례의 지수 및 날짜를 비교합니다. 자료는 합성 연구용이며 국면 전환을 확정하지 않습니다.'));
 const consent=el('input');consent.type='checkbox';consent.id='rgConsent';const label=el('label',' 합성 자료 이용조건 확인');label.prepend(consent);
 const file=el('input');file.type='file';file.id='rgFile';file.accept='.json,application/json';const fl=el('label','국면 연구 JSON');fl.append(file);
 const run=el('button','관련 근거 확인');run.type='button';run.id='rgRun';
 const clear=el('button','자료 지우기');clear.type='button';clear.id='rgClear';
 const status=el('p','국면 연구자료 미연결');status.id='rgStatus';status.setAttribute('role','status');
 const out=el('div');out.id='rgResults';root.append(label,fl,run,clear,status,out);dialog.append(root);
 let epoch=0;function invalidate(){epoch++;out.replaceChildren();status.textContent='국면 연구자료 미연결';file.disabled=!consent.checked;run.disabled=!consent.checked||!file.files.length;}
 function reset(){file.value='';invalidate();}
 consent.onchange=reset;file.onchange=invalidate;clear.onclick=()=>{consent.checked=false;reset();};dialog.addEventListener('close',reset,{once:true});
 run.onclick=async()=>{invalidate();const g=epoch;try{const f=file.files[0];if(!consent.checked||!f||f.size>2000000)throw Error('파일 및 이용조건 확인');run.disabled=true;const p=JSON.parse(await f.text());if(g!==epoch||!dialog.open||!consent.checked)return;const r=reviewRegimeContext(p,{asOf:new Date().toISOString(),consent:true});status.textContent='시장 이벤트 '+r.rows.length+'건 · 실제 국면 판단 보류';
 for(const row of r.rows){const a=el('article');a.append(el('h4',row.event.ticker+' · '+row.event.title),el('p','관측 '+row.event.observationDate+' · 확인 '+row.event.confirmationDate+' · 전환 미검증'));for(const x of row.relatedRefs){const v=x.reference;a.append(el('p',x.module+'번 선언 · '+v.model+' · '+v.asOf+' · '+v.horizon+' 관측일 · 사례 '+v.matchCount+'개 · 중앙값 '+v.historicalMedianPct.toFixed(2)+'% · 당시 가용시점 미확인'));}for(const x of row.relatedCases){const v=x.packet.case;a.append(el('p','12번 · '+v.modelId+' '+v.modelVersion+' · '+v.mode+' · '+v.targetDate+' · 오차 '+x.errorPctPoints.toFixed(2)+'%p'+(x.confirmationAfterTarget?' · 목표일 이후 확인':'')));}out.append(a);}
 out.append(el('p','사례 중앙값은 미래 확률이 아님 · 인과관계 및 실제 전환 미검증 · 실제 알림 없음'));for(const [name,href] of [['09 유사패턴','pattern-research.html'],['10 중장기 전망','long-risk-research.html'],['11 이벤트 연구','market-inflection-research.html'],['12 예측성과','model-review.html']]){const a=el('a',name);a.href=href;a.target='_blank';a.rel='noopener noreferrer';const line=el('p');line.append(a);out.append(line);}
 }catch(e){if(g===epoch)status.textContent='검토 보류: '+e.message;}finally{if(g===epoch)run.disabled=!consent.checked||!file.files.length;}};
 invalidate();
}

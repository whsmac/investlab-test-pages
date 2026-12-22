import {setCurrentBrief} from './phase2-private-brief-review.mjs';
import {discussionAgenda,STRATEGY_BRIEF_TOPICS,buildStrategyBrief} from '../analysis/phase2-strategy-brief.mjs';
const $=id=>document.getElementById(id),consent=$('sbConsent'),fields=$('sbFields'),text=$('sbText'),status=$('sbStatus'),preview=$('sbPreview'),copy=$('sbCopy');
const notes=new Map();let epoch=0;
for(const t of STRATEGY_BRIEF_TOPICS){const a=document.createElement('article'),label=document.createElement('label'),input=document.createElement('textarea'),q=document.createElement('p'),link=document.createElement('a');label.textContent=t.label+' (선택 연구 메모·출처)';input.maxLength=500;input.rows=2;input.dataset.strategyTopic=t.id;label.append(input);q.textContent=t.question;link.textContent='관련 기존 연구 화면';link.href=t.href;link.target='_blank';link.rel='noopener noreferrer';a.append(label,q,link);$('sbTopics').append(a);notes.set(t.id,input);}
const agenda=document.createElement('textarea');
agenda.readOnly=true;agenda.rows=10;agenda.id='sbAgenda';agenda.setAttribute('aria-label','메모 제외 토의 안건');
const heading=document.createElement('h4');heading.textContent='토의 안건 · 메모 내용과 개인 계획 제외';
const agendaCopy=document.createElement('button');agendaCopy.type='button';agendaCopy.id='sbAgendaCopy';agendaCopy.textContent='안건만 복사';
preview.append(heading,agenda,agendaCopy);
function clearResult(){setCurrentBrief(null);agenda.value='';epoch++;text.value='';preview.hidden=true;copy.disabled=true;status.textContent='연구 자료 미연결 · 다시 정리 필요';}
function resetDate(){const k=new Date(Date.now()+9*3600000),month=k.getUTCMonth()+1,m=$('sbMonths').value==='3'?Math.floor((month-1)/3)*3+1:month;$('sbStart').value=k.getUTCFullYear()+'-'+String(m).padStart(2,'0')+'-01';}
function reset(){for(const e of notes.values())e.value='';clearResult();$('sbMonths').value='3';$('sbTicker').value='NDX';resetDate();}
fields.addEventListener('input',clearResult);fields.addEventListener('change',clearResult);$('sbMonths').addEventListener('change',resetDate);
consent.onchange=()=>{fields.disabled=!consent.checked;if(!consent.checked)reset();};
$('sbBuild').onclick=()=>{clearResult();try{const v=buildStrategyBrief({ticker:$('sbTicker').value,start:$('sbStart').value,months:Number($('sbMonths').value),notes:Object.fromEntries([...notes].map(([key,input])=>[key,input.value]))},{consent:consent.checked,asOf:new Date().toISOString()});text.value=v.text;agenda.value=discussionAgenda(v).text;setCurrentBrief(v);preview.hidden=false;copy.disabled=false;status.textContent='8개 연구항목 · 사용자 입력 '+v.rows.filter(x=>x.status==='user-declared').length+'건 · 미확인 '+v.rows.filter(x=>x.status==='missing').length+'건 · 현재 탭';}catch(e){status.textContent=e.message;}};
$('sbClear').onclick=reset;
function copyFrom(source){return async()=>{if(!consent.checked||preview.hidden)return;const g=++epoch;try{await navigator.clipboard.writeText(source.value);if(g===epoch)status.textContent='초안 복사 완료 · 외부 자동 전송 없음';}catch{if(g===epoch){source.focus();source.select();status.textContent='자동 복사 불가 · 선택 텍스트를 직접 복사하세요';}}};}
copy.onclick=copyFrom(text);agendaCopy.onclick=copyFrom(agenda);
reset();

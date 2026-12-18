import {captureHorizonResearch,compareHorizonResearch,horizonRole,HORIZON_RISK} from '../analysis/phase2-horizon-research.mjs';
const $=id=>document.getElementById(id),add=(parent,tag,txt='')=>{const el=document.createElement(tag);el.textContent=txt;parent.append(el);return el;};
const area=add($('longScenario'),'details');area.id='lsHorizonResearch';
add(area,'summary','3개월~3년 전망 가정 비교 · 판단 근거');
add(area,'p','위 가정 비교 계산에서 선택한 기간의 지수 가정만 기록합니다. 같은 지수와 기준일의 다섯 기간을 비교할 수 있습니다. 기기 내 임시 기록이며 실제 전망, 실제 위험수준 또는 검증된 출처가 아닙니다. 개인자료 및 원자료 입력 금지.');
const cl=add(area,'label',' 로컬 연구 메모 이용조건 확인'),consent=add(cl,'input');consent.type='checkbox';consent.id='hrConsent';cl.prepend(consent);
const form=add(area,'fieldset');form.id='hrForm';add(form,'legend','선택 기간 기록');
const contextLine=add(form,'p');contextLine.id='hrContext';
const riskLabels={unknown:'미확인',low:'낮음',watch:'주의',warning:'경고'};
const riskWrap=add(form,'label','사용자 선언 위험 판단'),risk=add(riskWrap,'select');risk.id='hrRisk';
for(const key of HORIZON_RISK){const o=add(risk,'option',riskLabels[key]);o.value=key;}
const input=(id,label)=>{const wrap=add(form,'label',label),el=add(wrap,'textarea');el.id=id;el.maxLength=600;el.rows=2;return {wrap,el};};
const judgment=input('hrJudgment','핵심 판단'),industry=input('hrIndustry','산업구조 변화 가설'),environment=input('hrEnvironment','장기 투자환경 가설'),source=input('hrSource','연구 출처·근거 메모 (미검증)');
const save=add(form,'button','선택 기간 기록');save.type='button';save.id='hrSave';
const remove=add(form,'button','선택 기간 기록 삭제');remove.type='button';remove.id='hrRemove';
const clear=add(area,'button','전체 기록 지우기');clear.type='button';clear.id='hrClear';
const status=add(area,'p');status.id='hrStatus';status.setAttribute('role','status');
const output=add(area,'div');output.id='hrOutput';
let draft=null,context=null,records=new Map();
const horizonText=m=>m===12?'1년':m===24?'2년':m===36?'3년':m+'개월';
const roleText=r=>r==='market'?'기본 시장전망 연구':'산업구조·장기 투자환경 연구';
function resetFields(){risk.value='unknown';for(const o of [judgment,industry,environment,source])o.el.value='';}
function draw(){
 form.disabled=!draft||!consent.checked;clear.disabled=!records.size;remove.disabled=!draft||!records.has(draft.months);
 const role=draft?horizonRole(draft.months):'market';riskWrap.hidden=judgment.wrap.hidden=role!=='market';industry.wrap.hidden=environment.wrap.hidden=role!=='structural';
 contextLine.textContent=draft?horizonText(draft.months)+' · '+roleText(role):'먼저 위 가정 비교 계산을 실행하세요.';
 output.replaceChildren();
 if(!context||!consent.checked)return;
 add(output,'p',(context.ticker==='NDX'?'나스닥100':'S&P500')+' · '+context.baseDate+' 기준 · 사용자 가정 기록 '+records.size+'/5');
 for(const x of compareHorizonResearch(context,[...records.values()])){
  const card=add(output,'article');card.dataset.horizonResearch=String(x.months);
  add(card,'h4',horizonText(x.months)+' · '+roleText(x.role));add(card,'p','달력 목표일 '+x.targetDate);
  const r=x.record;if(!r){add(card,'p','미기록 · 가정/판단 미확인');continue;}
  add(card,'p','지수 등락 가정: '+r.returns.map((v,i)=>['낙관','기준','비관'][i]+' '+(v===null?'미입력':v+'%')).join(' / '));
  if(x.role==='market'){add(card,'p','사용자 선언 위험 판단: '+riskLabels[r.risk]);add(card,'p','핵심 판단: '+(r.judgment||'미확인'));}
  else {add(card,'p','산업구조 변화 가설: '+(r.industry||'미확인'));add(card,'p','장기 투자환경 가설: '+(r.environment||'미확인'));}
  add(card,'p','출처·근거 메모: '+(r.source||'미확인')+' · 독립 검증 안 됨');
 }
}
export function setHorizonResearchScenario(result){
 draft=result;resetFields();
 if(result&&consent.checked){
  if(!context||context.ticker!==result.ticker||context.baseDate!==result.baseDate){records.clear();context={ticker:result.ticker,baseDate:result.baseDate};}
  const r=records.get(result.months);if(r){risk.value=r.risk;judgment.el.value=r.judgment;industry.el.value=r.industry;environment.el.value=r.environment;source.el.value=r.source;}
 }
 status.textContent=result?'계산 완료 · 기록 버튼으로 선택 기간 가정을 갱신하세요.':'현재 계산 없음 · 기존 기록은 명시적으로 갱신하기 전까지 유지됩니다.';
 draw();
}
function resetContext(){records.clear();context=null;draft=null;resetFields();status.textContent='기준 변경 또는 초기화 · 전체 기간 기록 삭제';draw();}
for(const id of ['lsTicker','lsDate'])$(id).addEventListener('input',resetContext);
$('lsClear').addEventListener('click',resetContext);
consent.onchange=()=>{if(!consent.checked){records.clear();context=null;resetFields();status.textContent='이용조건 철회 · 전체 기록 삭제';draw();}else setHorizonResearchScenario(draft);};
clear.onclick=()=>{records.clear();resetFields();status.textContent='전체 기록 삭제';draw();};
remove.onclick=()=>{if(draft){records.delete(draft.months);resetFields();status.textContent='선택 기간 기록 삭제';draw();}};
save.onclick=()=>{try{
 const r=captureHorizonResearch(draft,{risk:risk.value,judgment:judgment.el.value,industry:industry.el.value,environment:environment.el.value,source:source.el.value},{consent:consent.checked});
 if(!context||context.ticker!==r.ticker||context.baseDate!==r.baseDate)throw Error('동일 지수·기준일 확인 필요');
 records.set(r.months,r);status.textContent=horizonText(r.months)+' 사용자 가정 기록 완료 ('+records.size+'/5)';draw();
 }catch(e){status.textContent='기록 보류: '+e.message;}};
draw();

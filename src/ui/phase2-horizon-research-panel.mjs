import {marketHorizonComparison,structuralComparison,changedStructuralRecord,captureHorizonResearch,compareHorizonResearch,compareStructuralHorizonResearch,horizonRole,HORIZON_RISK} from '../analysis/phase2-horizon-research.mjs';
const $=id=>document.getElementById(id),add=(parent,tag,txt='')=>{const el=document.createElement(tag);el.textContent=txt;parent.append(el);return el;};
const area=add($('longScenario'),'details');area.id='lsHorizonResearch';
add(area,'summary','3개월~3년 전망 가정 비교 · 판단 근거');
add(area,'p','위 가정 비교 계산에서 선택한 기간의 지수 가정만 기록합니다. 같은 지수와 기준일의 다섯 기간을 비교할 수 있습니다. 기기 내 임시 기록이며 실제 전망, 실제 위험수준 또는 검증된 출처가 아닙니다. 개인자료 및 원자료 입력 금지.');
const cl=add(area,'label',' 로컬 연구 메모 이용조건 확인'),consent=add(cl,'input');consent.type='checkbox';consent.id='hrConsent';cl.prepend(consent);
const form=add(area,'fieldset');form.id='hrForm';add(form,'legend','선택 기간 기록');
const contextLine=add(form,'p');contextLine.id='hrContext';
const riskLabels={unknown:'미확인',normal:'정상',attention:'관심',severe:'심각',low:'낮음',watch:'주의',warning:'경고'};
const riskWrap=add(form,'label','사용자 선언 위험 판단'),risk=add(riskWrap,'select');risk.id='hrRisk';
for(const key of HORIZON_RISK){const o=add(risk,'option',riskLabels[key]);o.value=key;}
const input=(id,label)=>{const wrap=add(form,'label',label),el=add(wrap,'textarea');el.id=id;el.maxLength=600;el.rows=2;return {wrap,el};};
const judgment=input('hrJudgment','핵심 판단'),industry=input('hrIndustry','산업구조 변화 가설'),environment=input('hrEnvironment','장기 투자환경 가설'),source=input('hrSource','연구 출처·근거 메모 (미검증)');
const conditions=add(form,'div');conditions.id='hrScenarioConditions';add(conditions,'h4','2·3년 시나리오별 조건 (선택)');add(conditions,'p','낙관·기준·비관 각각의 산업구조·장기 환경·재검토 조건을 별도로 가정합니다. 실제 분석결과가 아닙니다.');
const conditionLabel=add(conditions,'label','입력할 시나리오'),conditionSelect=add(conditionLabel,'select');conditionSelect.id='hrConditionScenario';const scenarioNames={optimistic:'낙관',base:'기준',pessimistic:'비관'};for(const [id,name] of Object.entries(scenarioNames))add(conditionSelect,'option',name).value=id;
const conditionInputs={};for(const [id,title] of [['industry','산업구조 조건'],['environment','장기 투자환경 조건'],['reviewTrigger','가정 재검토 조건']]){const label=add(conditions,'label',title),el=add(label,'textarea');el.id='hrCondition-'+id;el.rows=2;el.maxLength=600;conditionInputs[id]=el;}
let conditionDraft=[];const emptyConditions=()=>Object.keys(scenarioNames).map(scenario=>({scenario,industry:'',environment:'',reviewTrigger:''}));
function loadCondition(){const c=conditionDraft.find(x=>x.scenario===conditionSelect.value);for(const [key,el] of Object.entries(conditionInputs))el.value=c?.[key]??'';}
conditionSelect.onchange=loadCondition;for(const [key,el] of Object.entries(conditionInputs))el.oninput=()=>{const c=conditionDraft.find(x=>x.scenario===conditionSelect.value);if(c)c[key]=el.value;};
const save=add(form,'button','선택 기간 기록');save.type='button';save.id='hrSave';
const remove=add(form,'button','선택 기간 기록 삭제');remove.type='button';remove.id='hrRemove';
const clear=add(area,'button','전체 기록 지우기');clear.type='button';clear.id='hrClear';
const status=add(area,'p');status.id='hrStatus';status.setAttribute('role','status');
const output=add(area,'div');output.id='hrOutput';
const previous=new Map();
let draft=null,context=null,records=new Map();
const horizonText=m=>m===12?'1년':m===24?'2년':m===36?'3년':m+'개월';
const roleText=r=>r==='market'?'기본 시장전망 연구':'산업구조·장기 투자환경 연구';
function resetFields(){risk.value='unknown';for(const o of [judgment,industry,environment,source])o.el.value='';conditionDraft=emptyConditions();conditionSelect.value='base';loadCondition();}
function showStructuralChanges(summary){
 const r=structuralComparison(context,[...records.values()],[...previous.values()]);
 const names={industry:'산업구조',environment:'투자환경',reviewTrigger:'재검토 조건',source:'출처·근거',returnPct:'지수 등락 가정'};
 const fmt=(n,unit='%')=>n===null?'미입력':(Math.abs(n)<0.0005?0:n).toLocaleString('ko-KR',{maximumFractionDigits:3})+unit;
 const show=(key,v)=>key==='returnPct'?fmt(v):v||'미입력';
 const change=(box,x)=>add(box,'p',names[x.key]+' · '+show(x.key,x.from)+' → '+show(x.key,x.to));
 const annual=add(summary,'details');annual.id='hrAnnualCompare';
 add(annual,'summary','같은 1년 기준으로 가정과 조건 비교');
 add(annual,'p','각 누적 등락 가정을 연복리로 환산합니다. 3년 차의 실제 수익률이나 연도별 예상 경로를 의미하지 않습니다.');
 for(const x of r.rows){
  const box=add(annual,'section');box.dataset.annualScenario=x.scenario;
  add(box,'h5',scenarioNames[x.scenario]);
  for(const p of x.periods){
   const gaps=p.missing.map(k=>names[k]);
   add(box,'p',horizonText(p.months)+' · '+(!p.recorded?'미기록':'연환산 '+fmt(p.annualPct)+' · '+(gaps.length?'조건 미입력 '+gaps.join(' / '):'세 조건 입력')));
  }
  if(x.annualGap!==null)add(box,'p','3년−2년 연환산 차이 '+fmt(x.annualGap,'%p'));
  if(x.conditionDifferences.length)add(box,'p','2년과 3년의 입력이 다른 항목 · '+x.conditionDifferences.map(c=>names[c.key]).join(' / '));
 }
 if(!previous.size)return;
 const history=add(summary,'details');history.id='hrStructuralChanges';
 add(history,'summary','직전 기록에서 달라진 가정');
 add(history,'p','같은 기준일과 기간에서 마지막으로 변경한 내용을 비교합니다. 전체 삭제 또는 동의 철회 시 함께 지웁니다.');
 for(const x of r.common){
  if(!previous.has(x.months))continue;
  const group=add(history,'section');group.dataset.changedHorizon=x.months;
  add(group,'h5',horizonText(x.months)+' · 직전 → 현재');
  for(const c of x.changes)change(group,c);
  for(const s of r.rows){
   const edits=s.periods.find(p=>p.months===x.months).revisions;
   if(!edits.length)continue;
   add(group,'strong',scenarioNames[s.scenario]);
   for(const edit of edits)change(group,edit);
  }
 }
}
function showMarketComparison(){
 const rows=marketHorizonComparison(context,[...records.values()]);
 if(!rows.some(x=>x.record))return;
 const box=add(output,'section');box.id='hrMarketComparison';
 add(box,'h4','기본 전망 가정 · 3개월부터 1년까지');
 add(box,'p','같은 분석 기준일에서 각 목표일까지의 누적 등락 가정입니다. 위험과 판단은 사용자가 입력했으며 출처는 미검증입니다.');
 const names={...scenarioNames,risk:'위험',judgment:'핵심 판단',source:'근거'};
 const grid=add(box,'div');grid.className='hr-structural-grid';
 for(const x of rows){
  const cell=add(grid,'article');cell.dataset.marketMonths=x.months;
  add(cell,'h5',horizonText(x.months)+' · '+x.targetDate);
  if(!x.record){add(cell,'p','미기록');continue;}
  for(const [i,label] of Object.values(scenarioNames).entries())
   add(cell,'p',label+' '+(x.returns[i]===null?'미입력':x.returns[i]+'%'));
  add(cell,'p','낙관−비관 차이 '+(x.spread===null?'산출 보류':x.spread.toLocaleString('ko-KR',{maximumFractionDigits:4})+'%p'));
  add(cell,'strong','위험 '+riskLabels[x.record.risk]);
  add(cell,'p','핵심 판단 '+(x.record.judgment||'미확인'));
  add(cell,'p','근거 '+(x.record.source||'미확인'));
  if(x.missing.length)add(cell,'p','미확인 항목 · '+x.missing.map(k=>names[k]).join(' / '));
 }
}
function draw(){
 form.disabled=!draft||!consent.checked;clear.disabled=!records.size;remove.disabled=!draft||!records.has(draft.months);
 const role=draft?horizonRole(draft.months):'market';riskWrap.hidden=judgment.wrap.hidden=role!=='market';industry.wrap.hidden=environment.wrap.hidden=conditions.hidden=role!=='structural';
 contextLine.textContent=draft?horizonText(draft.months)+' · '+roleText(role):'먼저 위 가정 비교 계산을 실행하세요.';
 output.replaceChildren();
 if(!context||!consent.checked)return;
 add(output,'p',(context.ticker==='NDX'?'나스닥100':'S&P500')+' · '+context.baseDate+' 기준 · 사용자 가정 기록 '+records.size+'/5');
 showMarketComparison();
 for(const x of compareHorizonResearch(context,[...records.values()])){
  const card=add(output,'article');card.dataset.horizonResearch=String(x.months);
  add(card,'h4',horizonText(x.months)+' · '+roleText(x.role));add(card,'p','달력 목표일 '+x.targetDate);
  const r=x.record;if(!r){add(card,'p','미기록 · 가정/판단 미확인');continue;}
  add(card,'p','지수 등락 가정: '+r.returns.map((v,i)=>['낙관','기준','비관'][i]+' '+(v===null?'미입력':v+'%')).join(' / '));
  if(x.role==='market'){add(card,'p','사용자 선언 위험 판단: '+riskLabels[r.risk]);add(card,'p','핵심 판단: '+(r.judgment||'미확인'));}
  else {add(card,'p','산업구조 변화 가설: '+(r.industry||'미확인'));add(card,'p','장기 투자환경 가설: '+(r.environment||'미확인'));}
  add(card,'p','출처·근거 메모: '+(r.source||'미확인')+' · 독립 검증 안 됨');
 }
 if(records.has(24)||records.has(36)){const summary=add(output,'section');summary.id='hrStructuralCompare';add(summary,'h4','2년·3년 시나리오 조건 비교');add(summary,'p','차이는 두 누적 기간 가정의 %p 차이입니다. 2년 이후 1년간 수익률 또는 실제 전망 경로가 아닙니다.');const compared=compareStructuralHorizonResearch(context,[...records.values()]);for(const r of compared.rows){const group=add(summary,'article');group.dataset.hrStructuralScenario=r.scenario;add(group,'h4',scenarioNames[r.scenario]);const grid=add(group,'div');grid.className='hr-structural-grid';for(const p of [r.two,r.three]){const cell=add(grid,'div');cell.dataset.hrStructuralPeriod=String(p.months);add(cell,'h5',horizonText(p.months));add(cell,'p',p.recorded?'지수 등락 가정 '+(p.returnPct===null?'미입력':p.returnPct+'%'):'미기록');if(p.recorded){add(cell,'p','산업구조: '+(p.industry??'미입력'));add(cell,'p','투자환경: '+(p.environment??'미입력'));add(cell,'p','재검토 조건: '+(p.reviewTrigger??'미입력'));add(cell,'p','출처·근거: '+(p.source??'미확인')+' · 미검증');}}add(group,'p','3년−2년 누적 가정 차이 '+(r.differencePctPoints===null?'미확인':r.differencePctPoints.toLocaleString('ko-KR',{maximumFractionDigits:4})+'%p')).dataset.hrStructuralDifference=r.scenario;}showStructuralChanges(summary);}
}
export function setHorizonResearchScenario(result){
 draft=result;resetFields();
 if(result&&consent.checked){
  if(!context||context.ticker!==result.ticker||context.baseDate!==result.baseDate){previous.clear();records.clear();context={ticker:result.ticker,baseDate:result.baseDate};}
  const r=records.get(result.months);if(r){risk.value=r.risk;judgment.el.value=r.judgment;industry.el.value=r.industry;environment.el.value=r.environment;source.el.value=r.source;if(r.conditions)conditionDraft=r.conditions.map(c=>({...c}));loadCondition();}
 }
 status.textContent=result?'계산 완료 · 기록 버튼으로 선택 기간 가정을 갱신하세요.':'현재 계산 없음 · 기존 기록은 명시적으로 갱신하기 전까지 유지됩니다.';
 draw();
}
function resetContext(){previous.clear();records.clear();context=null;draft=null;resetFields();status.textContent='기준 변경 또는 초기화 · 전체 기간 기록 삭제';draw();}
for(const id of ['lsTicker','lsDate'])$(id).addEventListener('input',resetContext);
$('lsClear').addEventListener('click',resetContext);
consent.onchange=()=>{if(!consent.checked){previous.clear();records.clear();context=null;resetFields();status.textContent='이용조건 철회 · 전체 기록 삭제';draw();}else setHorizonResearchScenario(draft);};
clear.onclick=()=>{previous.clear();records.clear();resetFields();status.textContent='전체 기록 삭제';draw();};
remove.onclick=()=>{if(draft){previous.delete(draft.months);records.delete(draft.months);resetFields();status.textContent='선택 기간 기록 삭제';draw();}};
save.onclick=()=>{try{
 const r=captureHorizonResearch(draft,{risk:risk.value,judgment:judgment.el.value,industry:industry.el.value,environment:environment.el.value,source:source.el.value},{consent:consent.checked,structuralConditions:draft&&horizonRole(draft.months)==='structural'?conditionDraft:null});
 if(!context||context.ticker!==r.ticker||context.baseDate!==r.baseDate)throw Error('동일 지수·기준일 확인 필요');
 const old=records.get(r.months);
 if(changedStructuralRecord(old,r))previous.set(r.months,old);
 records.set(r.months,r);status.textContent=horizonText(r.months)+' 사용자 가정 기록 완료 ('+records.size+'/5)';draw();
 }catch(e){status.textContent='기록 보류: '+e.message;}};
resetFields();draw();

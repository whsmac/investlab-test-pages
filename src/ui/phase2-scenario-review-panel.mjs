import {researchIndexLabel} from './phase2-research-display.mjs';
import {compareScenarioBands,scenarioCheckChanges,reviewScenarioLog,appendScenarioReview,TRIGGER_IDS,SCENARIO_REVIEW_FORMAT} from '../analysis/phase2-scenario-review.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const labels={options:'옵션 구조 변화',price:'가격대 이탈·회복',credit:'신용위험 급증',fx:'외환위험 급증',shock:'돌발 충격',maintain:'유지 선언',revise:'수정 선언',invalidate:'폐기 선언',hold:'판단 보류',initial:'최초 가정',met:'충족', 'not-met':'미충족',unknown:'미확인'};
let packet=null,epoch=0;const opts=()=>({consent:$('srConsent').checked,asOf:new Date().toISOString()});
function num(id){const e=$(id);if(!e.value.trim()||!Number.isFinite(Number(e.value)))throw Error('수익률 경계 입력');return Number(e.value);}
function reset(){++epoch;packet=null;$('srFile').value='';$('srOutput').replaceChildren();$('srExport').disabled=true;$('srInitial').disabled=!$('srConsent').checked;$('srReview').disabled=true;for(const el of $('srInitial').querySelectorAll('input,textarea'))el.value='';$('srTicker').value='NDX';$('srHorizon').value='5';clearDraft();$('srStatus').textContent='로컬 시나리오 미연결';}
function clearDraft(){for(const el of $('srReview').querySelectorAll('input,textarea'))el.value='';for(const k of TRIGGER_IDS)$('sr-'+k+'-status').value='unknown';$('srAction').value='hold';}
function describe(b){return '하락: -100% 이상 '+b.decline.maxExclusive+'% 미만 · 횡보: '+b.sideways.min+'% 이상 '+b.sideways.maxExclusive+'% 미만 · 상승: '+b.rise.min+'% 이상';}
function draw(){const r=reviewScenarioLog(packet,opts()),root=$('srOutput');root.replaceChildren();add(root,'p',r.id+' · '+researchIndexLabel(r.ticker)+' · '+r.issuedAt+' · '+r.horizon+' 관측점 · v'+r.version+' · '+labels[r.state]);add(root,'p','최초 가정: '+describe(r.original));add(root,'p','최신 가정: '+describe(r.current));add(root,'p','최초 근거: '+r.rationale);for(const k of TRIGGER_IDS)add(root,'p',labels[k]+': '+r.conditions[k]);renderScenarioComparison(root,r);
 const changes=scenarioCheckChanges(r);
 for(const [index,v] of r.history.entries()){const d=add(root,'details');add(d,'summary',v.reviewedAt+' · '+labels[v.action]+' · v'+v.version);add(d,'p',v.reason+' · '+describe(v.bands));for(const item of changes[index].checks){
 const k=item.key,c=v.checks[k];
 const change=item.changed===null?'변화 비교 보류':item.changed?'판정 변경':'판정 동일';
 const timing=item.newlyAvailable===null?'근거 시각 미확인':item.newlyAvailable?'직전 판단 후 가용':'직전 판단 시각 이전 또는 동시 가용';
 add(d,'p',labels[k]+' · '+(item.previous?labels[item.previous]+' → ':'')+labels[item.current]+' · '+change+' · '+timing);add(d,'p',(c.evidence??'근거 미확인')+' · '+(c.availableAt??'가용시각 미확인'));if(c.sourceUrl){const a=add(d,'a','선언 출처');a.href=c.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';}}} $('srInitial').disabled=true;$('srReview').disabled=r.state==='invalidate';$('srExport').disabled=false;$('srStatus').textContent='로컬 선언 시나리오 · 실제 발행/확률/시각 인증 없음 · 자동 모델 변경 없음';}
function submitInitial(){try{if(packet)throw Error('기존 기록 보존 후 초기화 필요');const p={format:SCENARIO_REVIEW_FORMAT,id:$('srId').value.trim(),ticker:$('srTicker').value,issuedAt:new Date().toISOString(),horizon:Number($('srHorizon').value),initialBands:{lowerPct:num('srLower'),upperPct:num('srUpper')},conditions:Object.fromEntries(TRIGGER_IDS.map(k=>[k,$('sr-condition-'+k).value.trim()])),rationale:$('srRationale').value.trim(),reviews:[]};reviewScenarioLog(p,opts());packet=p;++epoch;draw();}catch(e){$('srStatus').textContent='작성 보류: '+e.message;}}
function submitReview(){try{if(!packet)throw Error('최초 시나리오 필요');const action=$('srAction').value,checks=Object.fromEntries(TRIGGER_IDS.map(k=>{const status=$('sr-'+k+'-status').value;return [k,{status,evidence:$('sr-'+k+'-evidence').value.trim()||null,sourceUrl:$('sr-'+k+'-source').value.trim()||null,availableAt:$('sr-'+k+'-available').value.trim()||null}];}));packet=appendScenarioReview(packet,{reviewedAt:new Date().toISOString(),action,reason:$('srReason').value.trim(),checks,replacementBands:action==='revise'?{lowerPct:num('srNewLower'),upperPct:num('srNewUpper')}:null},opts());++epoch;clearDraft();draw();}catch(e){$('srStatus').textContent='검토 보류: '+e.message;}}
function field(p,l,id,type='input'){const a=add(p,'label',l),e=add(a,type);e.id=id;return e;}
for(const k of TRIGGER_IDS){field($('srConditions'),labels[k]+' 재검토 기준','sr-condition-'+k,'textarea');const box=add($('srChecks'),'fieldset');add(box,'legend',labels[k]);const s=field(box,'조건 판정','sr-'+k+'-status','select');for(const v of ['unknown','met','not-met']){const o=add(s,'option',labels[v]);o.value=v;}field(box,'근거 설명','sr-'+k+'-evidence','textarea');field(box,'출처 HTTPS','sr-'+k+'-source');field(box,'가용시각 ISO','sr-'+k+'-available');}
$('srConsent').onchange=()=>{reset();$('srFile').disabled=!opts().consent;};$('srClear').onclick=()=>{ $('srConsent').checked=false;reset();$('srFile').disabled=true;};$('srCreate').onclick=submitInitial;$('srAppend').onclick=submitReview;
$('srFile').onchange=async()=>{const f=$('srFile').files[0],n=++epoch;$('srFile').value='';try{if(packet)throw Error('기존 기록 저장 후 초기화 필요');if(!f||f.size>4000000||!opts().consent)throw Error('자료 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!opts().consent)return;reviewScenarioLog(p,opts());packet=p;draw();}catch(e){if(n===epoch)$('srStatus').textContent='열기 보류: '+e.message;}};
$('srExport').onclick=()=>{if(!packet||!opts().consent)return;const u=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-local-scenario-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};
$('srConsent').checked=false;reset();$('srFile').disabled=true;

function renderScenarioComparison(root,r){
 const section=add(root,'section');
 add(section,'h3','같은 수익률로 버전별 경계 비교');
 add(section,'p',(r.state==='invalidate'?'폐기된 가정의 과거 경계입니다. ':r.state==='hold'?'현재 판단 보류 중입니다. ':'')+'가정값만 비교하며 실제 성과나 발생 확률을 뜻하지 않습니다. 입력값은 저장하지 않습니다.');
 const input=field(section,'가정 수익률 (%) ','srReturn');
 input.type='number';input.min='-100';input.step='any';
 input.style.maxWidth='100%';
 const output=add(section,'div');output.id='srVersions';output.setAttribute('role','status');
 input.oninput=()=>{
  output.replaceChildren();
  if(!input.value)return;
  const name={decline:'하락',sideways:'횡보',rise:'상승'};
  try{
   for(const x of compareScenarioBands(r,input.valueAsNumber))
    add(output,'p','v'+x.version+' · '+name[x.category]+' · '+x.at);
  }catch(e){add(output,'p',e.message);}
 };
}

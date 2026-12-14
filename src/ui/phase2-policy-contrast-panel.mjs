import {comparePolicyEnvironments,POLICY_REFERENCE_FORMAT} from '../analysis/phase2-policy-contrast.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미확인';
const dir={increasing:'증가',decreasing:'감소',unchanged:'유지'};
let review=null,risk=null,result=null,epoch=0;
function invalidate(){result=null;$('pcOutput').replaceChildren();$('pcExport').disabled=true;$('pcStatus').textContent='비교 조건 및 자료 연결 확인';}
function forget(){++epoch;risk=null;$('pcFile').value='';invalidate();}
export function setPolicyContrastReview(r){review=r;forget();$('pcConsent').checked=false;$('pcFile').disabled=true;const root=$('pcChoose');root.replaceChildren();for(const c of r?.cases??[]){if(!/^[A-Za-z0-9._-]{1,80}$/.test(c.id))continue;const l=add(root,'label'),i=add(l,'input');i.type='checkbox';i.value=c.id;i.onchange=invalidate;l.append(document.createTextNode(' '+c.id+' · '+c.publishedAt));}}
function render(){invalidate();try{
 if(!review||!risk||!$('pcConsent').checked)throw Error('가격·정책 사건 및 위험자료 미연결');
 const reference={format:POLICY_REFERENCE_FORMAT,researchId:$('pcId').value,dataVersion:$('pcVersion').value,ticker:review.ticker,baseDate:$('pcDate').value,cutoff:$('pcCutoff').value,caseIds:[...$('pcChoose').querySelectorAll('input:checked')].map(x=>x.value)};
 const r=comparePolicyEnvironments(review,risk,reference,{consent:true,asOf:new Date().toISOString()});
 const root=$('pcOutput');add(root,'p',r.reference.researchId+' · '+r.reference.ticker+' · 기준일 '+r.reference.baseDate+' · 자료 버전 '+r.reference.dataVersion+' (사용자 선언, 기준점 미검증)');
 for(const c of r.cases){add(root,'h3',c.id+' · '+(c.cohort==='other'?'기타 연도':c.cohort+'년')+' · '+c.kind);add(root,'p','회복 후보 확인 시차 '+fmt(c.lag)+' 관측일 · '+(c.overlap?'중첩 기간 있음':'입력 사례 내 중첩 없음')+' · '+c.windows.map(w=>w.observations+'일 '+fmt(w.returnPct)+'% / MDD '+fmt(w.maxDrawdownPct)+'%').join(' · '));
 const wrap=add(root,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),h=add(add(t,'thead'),'tr');for(const x of ['지표','과거 D-1 값 / 방향','비교시점 값 / 방향','원수치 방향 비교'])add(h,'th',x);
 for(const e of c.evidence){const tr=add(t,'tr');for(const x of [e.historical.label,fmt(e.historical.value)+' '+(e.historical.unit??'')+' / '+(dir[e.historical.direction]??'미확인')+' · '+(e.historical.observationDate??'—'),fmt(e.current.value)+' '+(e.current.unit??'')+' / '+(dir[e.current.direction]??'미확인')+' · '+(e.current.observationDate??'—'),{same:'같음',different:'다름',unknown:'미확인'}[e.relation]])add(tr,'td',x);}}
 for(const p of r.paths){add(root,'h3',p.label);add(root,'p','검토 조건: '+p.condition+' · 반대 근거: '+p.counter);}
 add(root,'p','미연결: '+r.missingDimensions.join(' · ')+' · 자동 분류·확률·목표지수 없음');
 result=r;$('pcExport').disabled=false;$('pcStatus').textContent='입력 자료 비교 · 실제 출처 및 현재 기준점 미검증';
 }catch(e){$('pcStatus').textContent='연구 보류: '+e.message;}}
$('pcConsent').onchange=()=>{forget();$('pcFile').disabled=!$('pcConsent').checked;};$('pcClear').onclick=()=>{forget();$('pcConsent').checked=false;$('pcFile').disabled=true;for(const id of ['pcId','pcVersion','pcDate','pcCutoff'])$(id).value='';for(const i of $('pcChoose').querySelectorAll('input'))i.checked=false;};
$('pcFile').onchange=async()=>{const f=$('pcFile').files[0];forget();const n=epoch;try{if(!f||f.size>2000000||!$('pcConsent').checked)throw Error('자료 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('pcConsent').checked)return;risk=p;$('pcStatus').textContent='파일 선택 · 비교 실행 시 형식 검증';}catch(e){if(n===epoch)$('pcStatus').textContent='등록 보류: '+e.message;}};
for(const id of ['pcId','pcVersion','pcDate','pcCutoff'])$(id).oninput=invalidate;$('pcRun').onclick=render;
$('pcExport').onclick=()=>{if(!result)return;const u=URL.createObjectURL(new Blob([JSON.stringify(result.reference,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='INVESTLAB-policy-contrast-reference.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);};

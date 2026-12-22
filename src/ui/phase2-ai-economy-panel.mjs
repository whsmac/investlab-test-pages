import {productivitySensitivity,reviewAiProductivityAssociation} from '../analysis/phase2-ai-productivity-association.mjs';
import {pairedCostDirections,reviewAiUnitCosts} from '../analysis/phase2-ai-unit-cost-review.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const e=document.createElement(t);e.textContent=s;p.append(e);return e;};
const root=$('aeOutput'),status=$('aeStatus'),file=$('aeFile'),consent=$('aeConsent'),mode=$('aeMode'),cutoff=$('aeAsOf');
const labels={'common-included':'공통 포함','partial':'일부 포함','excluded':'제외','pending':'기준일 이후','included':'포함','explicit-missing':'명시 결측','availability-missing-or-late':'가용시각 누락/지연','no-declared-record':'선언 기록 없음','no-declared-observation':'관측 기록 없음','ambiguous-latest':'최신판 중복','quality-mismatch':'품질조건 불일치','forecast-only':'전망만 존재','inference-price':'추론 공급가격','inference-production-cost':'추론 생산원가','training-price':'학습 공급가격','training-production-cost':'학습 생산원가','enterprise-unit-production-cost':'기업 단위 생산원가','unit-labor-cost':'단위노동비용'};
const fmt=x=>Number.isFinite(x)?x.toLocaleString('ko-KR',{maximumFractionDigits:3}):'미확인',label=x=>labels[x]??'미확인';
import {FED_AI_FORMAT,reviewFedAi} from '../analysis/phase2-fed-ai-register.mjs';
let epoch=0,archive=null;
mode.add(new Option('연준 AI 연구·보고서·연설','fed-ai'));
const editor=document.createElement('fieldset');
root.before(editor);
add(editor,'legend','연준 AI 자료 수동 등록');
const types={organization:'연구조직 관련 주장',report:'연구 보고서',speech:'연설'};
const fields={};
for(const [key,title] of Object.entries({kind:'자료 종류',title:'제목',sourceUrl:'연준 또는 지역 연은의 원문 주소',publishedAt:'발표시각',availableAt:'자료 가용시각',claim:'주장과 근거 요약'})){
 const label=add(editor,'label',title+' ');
 const input=add(label,key==='kind'?'select':key==='claim'?'textarea':'input');
 input.id='aeFed-'+key;
 input.style.cssText='width:100%;min-width:0;box-sizing:border-box';
 if(key==='kind')for(const [k,t] of Object.entries(types))input.add(new Option(t,k));
 else{
  input.maxLength=key==='claim'?800:key==='title'?200:key==='sourceUrl'?2048:30;
  if(key.endsWith('At'))input.placeholder='2024-01-01T12:00:00Z';
 }
 fields[key]=input;
}
editor.style.minWidth='0';
const put=add(editor,'button','기록 추가'),save=add(editor,'button','전체 기록 JSON 저장');
put.type=save.type='button';put.id='aeFedAdd';save.id='aeFedSave';
add(editor,'p','공식 도메인 형식만 확인합니다. 조직·구성·발표일과 원문 내용은 미검증입니다. 연구 종류를 바꾸거나 닫기 전에 파일로 저장하세요.');
function syncFed(){
 editor.hidden=mode.value!=='fed-ai';
 editor.disabled=!consent.checked;
 save.disabled=!archive;
 if(!editor.hidden)file.disabled=!consent.checked||!!archive;
}
function forgetFed(){
 archive=null;
 for(const [k,input] of Object.entries(fields))if(k!=='kind')input.value='';
 syncFed();
}
function showFed(p,adding=false){
 const result=reviewFedAi(p,{asOf:cutoff.value.trim(),consent:consent.checked});
 if(adding&&!result.rows.some(r=>r.sourceUrl===p.records.at(-1).sourceUrl&&r.publishedAt===p.records.at(-1).publishedAt))throw Error('기준시각 이후 자료는 추가할 수 없습니다. 먼저 기준시각을 확인하세요.');
 if(new Blob([JSON.stringify(p)]).size>4000000)throw Error('저장 파일 4MB 한도 초과');
 archive=p;syncFed();root.replaceChildren();
 status.textContent='입력 기록 '+result.rows.length+'건 표시 · 기준시각 이후 '+result.withheld+'건 보류 · 독립 검증 0건';
 for(const r of result.rows){
  const d=add(root,'details');
  add(d,'summary',types[r.kind]+' · '+r.title);
  add(d,'p','발표 '+r.publishedAt+' · 가용 '+r.availableAt);
  add(d,'p',r.claim);
  add(d,'p',r.sourceUrl);
 }
}
put.onclick=()=>{
 if(editor.hidden||!consent.checked)return;
 const r=Object.fromEntries(Object.entries(fields).map(([k,x])=>[k,x.value.trim()]));
 try{
  ++epoch;showFed({format:FED_AI_FORMAT,records:[...(archive?.records??[]),r]},true);
  for(const [k,x] of Object.entries(fields))if(k!=='kind')x.value='';
 }catch(e){status.textContent='등록 보류 · '+e.message;}
};
save.onclick=()=>{
 if(!archive||editor.hidden||!consent.checked)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(archive)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='investlab-fed-ai-local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
function clear(){++epoch;file.value='';root.replaceChildren();status.textContent='자료 미연결';}
function reset(){clear();consent.checked=false;file.disabled=true;forgetFed();}
function table(parent,headers){const wrap=add(parent,'div');wrap.className='wave-scroll';const t=add(wrap,'table'),tr=add(add(t,'thead'),'tr');for(const s of headers)add(tr,'th',s).scope='col';return add(t,'tbody');}
function row(t,values){const tr=add(t,'tr');for(const v of values)add(tr,'td',String(v));}
function draw(r){
 const classification=r.classification==='synthetic'?'합성자료':'사용자 제공 미검증 자료';
 add(root,'p',classification+' · 기준시각 '+r.asOf+' · 계획 '+r.plannedCount+'개 / 공통 포함 '+r.commonCount+'개');
 for(const [k,n] of Object.entries(r.coverage))add(root,'p',label(k)+' '+n+'개');
 if(mode.value==='productivity'){
  add(root,'p','AI 도입률 변화는 %p, 생산성·실질 GDP 변화는 전분기 대비 비연율 %입니다. GDP는 전국 맥락이며 경기침체 판정이 아닙니다. 상관계수 최소 3개는 계산 조건일 뿐 통계적 충분성을 뜻하지 않습니다. 최적 시차 선정 없음.');
  const t=table(root,['시차 (분기)','개별 표본','공통 표본','공통 생산성 상관','공통 GDP 상관','GDP 양수 표본','GDP 비양수 표본']);for(const x of r.results)row(t,[x.lag,x.allIncluded.count,x.commonIncluded.count,fmt(x.commonIncluded.adoptionProductivityCorrelation),fmt(x.commonIncluded.adoptionGdpCorrelation),x.commonByGdpDirection.positive.count,x.commonByGdpDirection.nonPositive.count]);
  add(root,'h4','전체 시차의 공통 분기에서 생산성 상관 비교');
  add(root,'p','실질 GDP 증가 여부로 나누고, 별도로 공통 분기를 하나씩 제외해 방향이 바뀌는지 확인합니다. 제외 후 표본 3개 미만이거나 값이 일정하면 계산을 보류합니다.');
  const q=table(root,['시차','GDP 증가','GDP 보합·감소','한 분기 제외 후 계산 가능','상관 범위','부호가 바뀐 제외 분기']);
  for(const [i,s] of productivitySensitivity(r).entries()){
   const g=r.results[i].commonByGdpDirection;
   const show=x=>x.adoptionProductivityCorrelation===null?'산출 불가':fmt(x.adoptionProductivityCorrelation);
   row(q,[s.lag,show(g.positive),show(g.nonPositive),s.valid+'/'+s.count,s.valid?fmt(s.min)+' ~ '+fmt(s.max):'산출 불가',!s.valid||r.results[i].commonIncluded.adoptionProductivityCorrelation===null?'판정 보류':s.reversed.join(', ')||'없음']);
  }
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));if(w.productivity)add(d,'p','생산성 '+fmt(w.productivity.value)+'% · GDP '+fmt(w.gdp.value)+'%');const q=table(d,['시차','도입률 변화 (%p)','이전 값 상태','현재 값 상태','포함']);for(const x of w.lags)row(q,[x.lag,fmt(x.adoptionChangePp),label(x.adoption.priorStatus),label(x.adoption.currentStatus),label(x.status)]);}
 }else{
  add(root,'p','공급가격·생산원가·단위노동비용은 별개입니다. 동일 선언 품질·계열의 변화율만 비교하며 서로 다른 단위의 절대값은 비교하지 않습니다. 명목 USD는 실질비용이 아닙니다.');
  const t=table(root,['계열','종류','단위','개별 표본','공통 표본','공통 평균 변화 (%)']);for(const x of r.results)row(t,[x.definition.id,label(x.definition.role),x.definition.unit,x.allIncluded.count,x.commonIncluded.count,fmt(x.commonIncluded.meanQuarterlyChangePct)]);
  const pairs=pairedCostDirections(r);
  add(root,'h4','같은 품질·단위의 공급가격과 생산원가');
  add(root,'p','각 쌍에서 두 값이 모두 있는 분기만 비교합니다. 변화율 차이는 이익률이 아닙니다.');
  if(!pairs.length)add(root,'p','측정 조건이 일치하는 가격·원가 쌍 없음');
  for(const pair of pairs){
   const box=add(root,'details');
   add(box,'summary',pair.priceId+' / '+pair.costId+' · 비교 '+pair.rows.length+'분기 · 서로 반대 방향 '+pair.oppositeCount+'분기');
   const t=table(box,['분기','가격 변화 (%)','원가 변화 (%)','가격 − 원가 (%p)']);
   for(const item of pair.rows)row(t,[item.quarter,fmt(item.price),fmt(item.cost),fmt(item.gapPp)]);
  }
  for(const w of r.audit){const d=add(root,'details');add(d,'summary',w.quarter+' · '+label(w.status));const q=table(d,['계열','이전 상태','현재 상태','변화 (%)','전망 수 (현재)']);for(const x of w.series)row(q,[x.seriesId,label(x.prior.status),label(x.current.status),fmt(x.changePct),x.current.availableForecastCount]);}
 }
 status.textContent=classification+' 계산 검토 · 실제 인과·실증 미검증 · 자동 반영 없음';
}
consent.onchange=()=>{clear();file.disabled=!consent.checked;forgetFed()};
mode.onchange=reset;cutoff.oninput=()=>{
 clear();file.disabled=!consent.checked;syncFed();
 if(archive&&consent.checked)try{showFed(archive);}catch{status.textContent='기준시각을 확인하세요.';}
};$('aeClear').onclick=reset;
file.onchange=async()=>{if(archive)return;const f=file.files[0];clear();const n=epoch;try{if(!consent.checked||!f||f.size>4000000||!cutoff.value.trim())throw Error('조건');const p=JSON.parse(await f.text());if(n!==epoch||!consent.checked)return;if(mode.value==='fed-ai'){showFed(p);return;}const review=mode.value==='productivity'?reviewAiProductivityAssociation:reviewAiUnitCosts;draw(review(p,{consent:true,asOf:cutoff.value.trim()}));}catch{if(n===epoch){root.replaceChildren();status.textContent='검토 보류: 기준시각·파일 형식·자료 정의를 확인하세요.';}}};
const panel=$('evtPanel3');if(panel)new MutationObserver(()=>{if(panel.hidden)reset()}).observe(panel,{attributes:true,attributeFilter:['hidden']});reset();

window.addEventListener('pagehide',reset);
$('aiEconomyStudy').querySelector('details').addEventListener('toggle',e=>{if(!e.target.open)reset();});

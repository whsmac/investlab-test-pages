import {setForecastScenario} from './phase2-forecast-references-panel.mjs';
import {setLongHistoryScenario} from './phase2-long-history-panel.mjs';
import {buildLongScenario,LONG_HORIZONS,SCENARIOS,reviewLongScenarioRisk} from '../analysis/phase2-long-scenarios.mjs';
const $=id=>document.getElementById(id);
const labels={optimistic:'낙관',base:'기준',pessimistic:'비관'};
const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:d}):'미입력';
const number=id=>{const el=$(id),s=el.value.trim();if(el.validity.badInput||s!==''&&!el.validity.valid)throw Error('입력 범위를 확인하세요.');return s===''?null:Number(s);};
const fields=['lsTicker','lsDate','lsHorizon','lsLevel','lsTotal','lsCash','lsTarget',...SCENARIOS.flatMap(s=>['ls-'+s+'-index','ls-'+s+'-asset'])];
function clearResults(){setRiskContext(null);setForecastScenario(null);setLongHistoryScenario(null);$('lsOutput').replaceChildren();$('lsOutput').hidden=true;$('lsStatus').textContent='가정 입력 전에는 전망 수치를 표시하지 않습니다.';}
function render(){clearResults();try{
 const total=number('lsTotal'),cash=number('lsCash'),target=number('lsTarget');
 const portfolio=[total,cash,target].every(v=>v===null)?null:[total,cash,target].every(v=>v!==null)?{total,cash,targetCashPct:target}:(()=>{throw Error('자산총액·현재 현금·변경 현금비율을 모두 입력하세요.');})();
 const r=buildLongScenario({ticker:$('lsTicker').value,baseDate:$('lsDate').value,months:Number($('lsHorizon').value),indexLevel:number('lsLevel'),assumptions:SCENARIOS.map(s=>({scenario:s,indexReturnPct:number('ls-'+s+'-index'),assetReturnPct:number('ls-'+s+'-asset')})),portfolio});
 const root=$('lsOutput');const add=(parent,tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;parent.append(el);return el;};
 add(root,'p',r.baseDate+' 기준 → '+r.targetDate+' (달력 기준 목표일, 거래일 미확인) · '+(r.ticker==='NDX'?'나스닥100':'S&P500'));
 const table=add(root,'table','');const head=add(table,'thead',''),hr=add(head,'tr','');for(const h of ['시나리오','지수 등락 가정 %','목표지수 가정','위험자산 등락 가정 %','현재 구성 평가액','변경 구성 평가액','손익 차이'])add(hr,'th',h);
 const body=add(table,'tbody','');for(const x of r.rows){const tr=add(body,'tr','');for(const v of [labels[x.scenario],fmt(x.indexReturnPct),fmt(x.indexEndpoint),fmt(x.assetReturnPct),fmt(x.portfolio?.originalEnd,0),fmt(x.portfolio?.newEnd,0),fmt(x.portfolio?.profitDifference,0)])add(tr,'td',v);}
 const p=r.rows.find(x=>x.portfolio)?.portfolio;if(p){add(root,'p','현금 '+fmt(p.originalCash,0)+' → '+fmt(p.targetCash,0)+'원 · 변경 '+fmt(p.cashChange,0)+'원 (가상 계산)');for(const x of r.rows){if(x.portfolio)add(root,'p',labels[x.scenario]+' 총자산 수익률: 현재 구성 '+fmt(x.portfolio.originalReturnPct)+'% / 변경 구성 '+fmt(x.portfolio.newReturnPct)+'% · 목표일 평가액 가정');}}
 add(root,'p','손익 차이가 양수이면 해당 가정에서 변경 구성의 평가액이 더 높고, 음수이면 더 낮습니다. 수익률 경로·낙폭·거래비용·세금·환율·현금 이자·종목별 특성은 계산하지 않습니다.');
 setLongHistoryScenario(r);setForecastScenario(r);setRiskContext({ticker:r.ticker,baseDate:r.baseDate,months:r.months});root.hidden=false;$('lsStatus').textContent='사용자 입력 가정 계산 · 기관 전망 또는 실제 예측 아님 · 자동 주문 없음';
 }catch(e){$('lsStatus').textContent='계산 보류: '+e.message;}}
function resetAssumptions(){for(const s of SCENARIOS)for(const f of ['index','asset'])$('ls-'+s+'-'+f).value='';}
function reset(){for(const id of fields)if($(id).tagName==='INPUT')$(id).value='';$('lsTicker').value='NDX';$('lsHorizon').value='3';clearResults();}
$('lsRun').onclick=render;$('lsClear').onclick=reset;
for(const id of fields)$(id).addEventListener('input',clearResults);
// Changing target date, horizon or index requires re-entered assumptions; never reuse previous target values silently.
for(const id of ['lsTicker','lsHorizon','lsDate'])$(id).addEventListener('change',()=>{resetAssumptions();if(id==='lsTicker'||id==='lsDate')$('lsLevel').value='';clearResults();});

 // Local risk context panel: no automatic transport, persistence, or portfolio fields.
const riskDetails=document.createElement('details');riskDetails.id='lsRiskReview';
const riskAdd=(parent,tag,text)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
riskAdd(riskDetails,'summary','16개 위험분야 · 전망 근거 검토');
riskAdd(riskDetails,'p','먼저 위 시나리오를 계산한 뒤 동일 지수·UTC 기준일의 로컬 연구 JSON을 선택하세요. 원시 지표 변화는 위험 방향 또는 급락 확률이 아닙니다. 전망 수익률은 변경되지 않습니다.');
const riskLabel=riskAdd(riskDetails,'label',' 자료 이용조건 확인 · 개인자료 입력 금지');
const riskConsent=document.createElement('input');riskConsent.type='checkbox';riskConsent.id='lsRiskConsent';riskLabel.prepend(riskConsent);
const riskFileLabel=riskAdd(riskDetails,'label','위험 연구 JSON');
const riskFile=document.createElement('input');riskFile.type='file';riskFile.id='lsRiskFile';riskFile.accept='.json,application/json';riskFileLabel.append(riskFile);
const riskClear=riskAdd(riskDetails,'button','자료 지우기');riskClear.type='button';riskClear.id='lsRiskClear';
const riskStatus=riskAdd(riskDetails,'p','');riskStatus.id='lsRiskStatus';riskStatus.setAttribute('role','status');
const riskOutput=riskAdd(riskDetails,'div','');riskOutput.id='lsRiskOutput';
$('longScenario').append(riskDetails);
let riskContext=null,riskGeneration=0;
function clearRiskData(){riskGeneration++;riskFile.value='';riskOutput.replaceChildren();riskFile.disabled=!riskContext||!riskConsent.checked;riskStatus.textContent=riskContext?'위험 연구자료 미연결 · 실제 시장 판단 보류':'먼저 위 가정 비교 계산을 실행하세요.';}
function setRiskContext(context){riskContext=context;clearRiskData();}
riskConsent.onchange=clearRiskData;riskClear.onclick=clearRiskData;
riskFile.onchange=async()=>{
 const file=riskFile.files?.[0];const token=++riskGeneration;const ctx=riskContext;
 riskOutput.replaceChildren();riskStatus.textContent='위험 연구자료 미연결 · 실제 시장 판단 보류';
 if(!file||!ctx||!riskConsent.checked)return;
 try{
  if(file.size>5*1024*1024)throw Error('파일 크기 초과');
  const raw=await file.text();if(token!==riskGeneration||!riskConsent.checked)return;
  const packet=globalThis.INVESTLAB_RESEARCH.strictParse(raw);
  const r=reviewLongScenarioRisk(ctx,packet,{consent:true});
  riskStatus.textContent=(r.kind==='synthetic'?'가상 검증자료':'미검증 로컬 입력자료')+' · '+r.asOf+' · '+r.months+'개월 연구 · 위험점수/실제 전망 미확정';
  const table=riskAdd(riskOutput,'table',''),head=riskAdd(table,'thead',''),hr=riskAdd(head,'tr','');
  for(const h of ['위험분야','검토 가능','오래된 자료','미확보'])riskAdd(hr,'th',h);
  const body=riskAdd(table,'tbody','');
  for(const d of r.domains){const tr=riskAdd(body,'tr','');for(const v of [d.label,d.availableForReview,d.stale,d.unavailable])riskAdd(tr,'td',String(v));}
  const details=riskAdd(riskOutput,'details','');riskAdd(details,'summary','40개 핵심지표 관측 상태');
  const statusLabels={'available-for-review':'검토 가능','stale-observation':'오래된 자료','unbound-source':'출처 미지정','no-eligible-vintage':'당시 이용 가능 자료 없음','latest-unusable':'최신 관측 사용 불가'};
  for(const d of r.domains){riskAdd(details,'h4',d.label);const ul=riskAdd(details,'ul','');for(const i of d.indicators){riskAdd(ul,'li',i.label+' · '+(statusLabels[i.status]??'미확인')+(i.observationDate?' · '+i.observationDate:'')+(i.value!==null?' · '+fmt(i.value)+' '+i.unit+' · 원시 변화/일 '+fmt(i.changePerCalendarDay)+' · 동일 원시 방향 관측 기간 '+fmt(i.streakCalendarDays,0)+'일':''));}}
  riskAdd(riskOutput,'p','등록되지 않은 관측 '+r.unboundRecords+'건 · 다른 출처 '+r.otherSourceRecords+'건 제외. 원본·가용시각 및 거래일은 독립 인증되지 않았습니다. 자동 모델 반영 없음.');
 }catch(e){if(token!==riskGeneration)return;riskOutput.replaceChildren();riskStatus.textContent='연결 보류: 자료 형식·지수·기준일·출처 조건을 확인하세요.';}
};

reset();

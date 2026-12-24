import {makePrivateLongReference} from '../analysis/private-report-market-reference.mjs';
import {downloadPrivateMarketReference} from './private-report-reference-download.mjs';
import {mountPublicResearchReturn} from './public-research-return.mjs';
import {setMarketResult} from './phase2-market-path-comparison.mjs';
import {annualStructure,structuralPace,structuralBreadth} from '../analysis/phase2-structural-period-compare.mjs';
import {mountOutlookGrounds} from './phase2-outlook-grounds.mjs';
import {mountBalanceComparison} from './phase2-horizon-balance-panel.mjs';
import {setResearchComposeSelection} from './shared-compose-selection.mjs';
import {mountInstitutionLocalContext} from './phase2-institution-local-context-panel.mjs';
import './phase2-cash-rebound-compare-panel.mjs';
import './phase2-sec-cash-capacity-panel.mjs';
import './phase2-earnings-quarter-review-panel.mjs';
import {setHorizonResearchScenario} from './phase2-horizon-research-panel.mjs';
import {setForecastScenario} from './phase2-forecast-references-panel.mjs';
import {setLongHistoryScenario} from './phase2-long-history-panel.mjs';
import {buildLongScenario,compareCashStress,LONG_HORIZONS,SCENARIOS,reviewLongScenarioRisk,reviewLongCompoundRisk} from '../analysis/phase2-long-scenarios.mjs';
const $=id=>document.getElementById(id);const institutionLocalContext=mountInstitutionLocalContext($('institutionLocalContext'));
const labels={optimistic:'낙관',base:'기준',pessimistic:'비관'};
const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:d}):'미입력';
const number=id=>{const el=$(id),s=el.value.trim();if(el.validity.badInput||s!==''&&!el.validity.valid)throw Error('입력 범위를 확인하세요.');return s===''?null:Number(s);};
const fields=['lsTicker','lsDate','lsHorizon','lsLevel','lsTotal','lsCash','lsTarget',...SCENARIOS.flatMap(s=>['ls-'+s+'-index','ls-'+s+'-asset'])];
function clearResults(){setMarketResult(null);outlook.clear();setResearchComposeSelection('10',null);institutionLocalContext.setContexts([]);setHorizonResearchScenario(null);setRiskContext(null);setForecastScenario(null);setLongHistoryScenario(null);$('lsOutput').replaceChildren();$('lsOutput').hidden=true;$('lsStatus').textContent='가정 입력 전에는 전망 수치를 표시하지 않습니다.';}
const outlook=mountOutlookGrounds();
const rememberBalance=mountBalanceComparison();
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
 const exportButton=add(root,'button','개인 브리핑용 10번 지수 가정 저장');exportButton.id='lsPrivateMarketExport';exportButton.type='button';exportButton.disabled=!r.rows.some(x=>x.indexReturnPct!==null);const exportStatus=add(root,'p','');exportStatus.setAttribute('role','status');exportButton.onclick=()=>{try{if(!root.contains(exportButton))return;if(!confirm('지수 가정과 기준 지수만 개인 브리핑용으로 저장할까요? 실제 자산금액·현금·위험자산 가정은 포함하지 않습니다.'))return;downloadPrivateMarketReference(makePrivateLongReference(r,{recordedAt:new Date().toISOString(),consent:true}));exportStatus.textContent='개인 기기 저장 요청 · 지식센터 개인 브리핑에 연결하세요.';}catch(e){exportStatus.textContent=e.message;}};
 setMarketResult(r);rememberBalance(r);outlook.show(r);setHorizonResearchScenario(r);setLongHistoryScenario(r);setForecastScenario(r);setRiskContext({ticker:r.ticker,baseDate:r.baseDate,months:r.months});institutionLocalContext.setContexts([{ticker:r.ticker,date:r.baseDate}]);root.hidden=false;$('lsStatus').textContent='사용자 입력 가정 계산 · 기관 전망 또는 실제 예측 아님 · 자동 주문 없음';setResearchComposeSelection('10',{ticker:r.ticker,base:r.baseDate,target:r.targetDate,months:r.months});
 }catch(e){$('lsStatus').textContent='계산 보류: '+e.message;}}
function resetAssumptions(){for(const s of SCENARIOS)for(const f of ['index','asset'])$('ls-'+s+'-'+f).value='';}
function reset(){for(const id of fields)if($(id).tagName==='INPUT')$(id).value='';$('lsTicker').value='NDX';$('lsHorizon').value='3';clearResults();}
$('lsRun').onclick=render;$('lsClear').onclick=reset;
for(const id of fields)$(id).addEventListener('input',clearResults);
// Changing target date, horizon or index requires re-entered assumptions; never reuse previous target values silently.
for(const id of ['lsTicker','lsHorizon','lsDate'])$(id).addEventListener('change',()=>{resetAssumptions();if(id==='lsTicker'||id==='lsDate')$('lsLevel').value='';clearResults();});

 // Independent, explicit local stress comparison; never overwrite scenario assumptions.
const stress=document.createElement('details');stress.id='lsCashStress';
const stressAdd=(parent,tag,txt='')=>{const e=document.createElement(tag);e.textContent=txt;parent.append(e);return e;};
stressAdd(stress,'summary','현금비중 조절 · 상승 기회비용과 하락 방어');
stressAdd(stress,'p','위 가상 전체 평가액과 현재 현금만 사용합니다. 조절값은 기존 전망 가정을 변경하지 않으며 상승·하락폭이 동일한 단순 가정입니다. 현금비중 슬라이더는 0.1%p 단위, 원화 표시액은 원 단위 반올림입니다.');
const stressStart=stressAdd(stress,'button','가상 비교 시작');stressStart.type='button';stressStart.id='lsStressStart';
const controls=stressAdd(stress,'fieldset');controls.disabled=true;
const stressRange=(id,label,max)=>{const l=stressAdd(controls,'label',label+' '),v=stressAdd(l,'output',''),e=stressAdd(l,'input');e.type='range';e.id=id;e.min='0';e.max=String(max);e.step='0.1';e.value='0';v.id=id+'Value';v.htmlFor=id;e.setAttribute('aria-label',label);e.style.width='100%';e.style.maxWidth='100%';return e;};
const stressTarget=stressRange('lsStressTarget','변경 현금비중 (%)',100),stressMove=stressRange('lsStressMove','가상 상승·하락폭 (%)',100);
const stressStatus=stressAdd(stress,'p','가상 비교 시작 전');stressStatus.id='lsStressStatus';stressStatus.setAttribute('role','status');
const stressOutput=stressAdd(stress,'div');stressOutput.id='lsStressOutput';stressOutput.className='wave-scroll';
$('longScenario').append(stress);
function clearStress(){controls.disabled=true;stressTarget.value='0';stressMove.value='0';$('lsStressTargetValue').textContent='';$('lsStressMoveValue').textContent='';stressOutput.replaceChildren();stressStatus.textContent='가상 비교 시작 전';}
function renderStress(){if(controls.disabled)return;stressOutput.replaceChildren();try{
 const total=number('lsTotal'),cash=number('lsCash');if(total===null||cash===null)throw Error('가상 총액과 현금 입력 필요');
 const targetCashPct=Number(stressTarget.value),magnitudePct=Number(stressMove.value),r=compareCashStress({total,cash,targetCashPct,magnitudePct});
 $('lsStressTargetValue').textContent=fmt(targetCashPct)+'%';$('lsStressMoveValue').textContent=fmt(magnitudePct)+'%';
 const hsummary=stressAdd(stressOutput,'p','가상 전체 평가액 '+fmt(total,0)+'원 · 현재 현금 '+fmt(r.up.originalCash,0)+'원 ('+fmt(r.up.originalCashPct)+'%) → 변경 현금 '+fmt(r.up.targetCash,0)+'원 ('+fmt(r.up.targetCashPct)+'%) · 현금 증감 '+fmt(r.up.cashChange,0)+'원');hsummary.dataset.cashStressSummary='true';
 const t=stressAdd(stressOutput,'table'),h=stressAdd(stressAdd(t,'thead'),'tr'),body=stressAdd(t,'tbody');
 for(const x of ['가상 등락','기존 평가액 원','변경 평가액 원','기존 손익 원','변경 손익 원','기존 총수익률 %','변경 총수익률 %','변경－기존 손익 원'])stressAdd(h,'th',x);
 for(const [label,x] of [['상승',r.up],['하락',r.down]]){const row=stressAdd(body,'tr');for(const v of [label+' '+fmt(x.assetReturnPct)+'%',fmt(x.originalEnd,0),fmt(x.newEnd,0),fmt(x.originalProfit,0),fmt(x.newProfit,0),fmt(x.originalReturnPct),fmt(x.newReturnPct),fmt(x.profitDifference,0)])stressAdd(row,'td',v);}
 const explain=v=>v>0?'변경 구성 이익 '+fmt(v,0)+'원 증가':v<0?'변경 구성 이익 '+fmt(-v,0)+'원 감소':'손익 차이 없음';
 const impact=stressAdd(stressOutput,'p','상승 시: '+explain(r.up.profitDifference)+' · 하락 시: '+explain(r.down.profitDifference)+' (기존 대비)');impact.dataset.cashStressImpact='true';
 stressStatus.textContent='현금수익률 0% · 위험자산 동일 등락률 · 비용·세금·환율·종목별 변동성 제외 · 실제 예측 또는 권장 비중 아님';
 }catch(e){clearStress();stressStatus.textContent='계산 보류: '+e.message;}}
stressStart.onclick=()=>{try{const total=number('lsTotal'),cash=number('lsCash');if(total===null||cash===null||total<=0||cash<0||cash>total)throw Error('가상 총액과 현재 현금을 확인하세요.');stressTarget.value=String(Math.round(cash/total*1000)/10);stressMove.value='0';controls.disabled=false;renderStress();}catch(e){clearStress();stressStatus.textContent='계산 보류: '+e.message;}};
stressTarget.oninput=stressMove.oninput=renderStress;
for(const id of ['lsTotal','lsCash','lsTicker','lsDate','lsHorizon'])$(id).addEventListener('input',clearStress);
$('lsClear').addEventListener('click',clearStress);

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
function setRiskContext(context){riskContext=context;clearRiskData();clearCompoundData();}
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
  const totals=r.domains.reduce((a,d)=>({expected:a.expected+d.expected,available:a.available+d.availableForReview,stale:a.stale+d.stale,missing:a.missing+d.unavailable}),{expected:0,available:0,stale:0,missing:0});
  const covered=r.domains.filter(d=>d.availableForReview>0).length;
  const summary=riskAdd(riskOutput,'p','검토 가능 지표 '+totals.available+'/'+totals.expected+' · 오래된 자료 '+totals.stale+' · 미확보 '+totals.missing+' · 검토 가능 지표가 있는 분야 '+covered+'/'+r.domains.length);summary.dataset.longRiskCoverage='true';
  riskAdd(riskOutput,'p','자료 충족도이며 위험 수준이나 전망 신뢰도 점수가 아닙니다. 기존 10영역 요약과 별도로 확정 16개 위험분야·40개 핵심지표를 표시하며 두 집계를 합산하지 않습니다.');
  const structural=riskAdd(riskOutput,'details','');structural.id='lsStructuralPeriods';riskAdd(structural,'summary',r.months>=24?'3·6·12·24·36개월 전 구조적 경제·기업 지표 비교':'3·6·12개월 전 구조적 경제·기업 지표 비교');
  riskAdd(structural,'p','기존 16개 분야 중 경제·통화/유동성·기업실적/신용·고평가·금융위험 관련 9개 분야만 비교합니다. 각 과거 기준시각 당시 이용 가능하다고 선언된 관측과 현재 관측을 비교하며 같은 관측일의 수정은 기간 변화로 계산하지 않습니다. 원시 변화는 위험의 개선/악화 또는 예측 신호가 아닙니다.');
  const annual=annualStructure(r.structuralPeriods);
  if(annual.length){
   const block=riskAdd(structural,'details','');block.id='lsAnnualStructure';
   riskAdd(block,'summary','최근 3년을 1년씩 나눠 비교 · 세 구간 모두 가용 '+annual.filter(x=>x.complete).length+'/'+annual.length+'개');
   riskAdd(block,'p','각 시점 당시 가용한 값의 차이입니다. 중간 자료가 없으면 해당 구간은 비워 두며, 같은 관측일의 값 변경은 별도로 표시합니다. 모든 구간이 미확인인 지표는 생략합니다.');
   for(const x of annual){
    if(x.spans.every(s=>s.status==='missing'))continue;
    const card=riskAdd(block,'article','');card.dataset.annualIndicator=x.id;
    riskAdd(card,'h5',x.label);
    x.spans.forEach((s,j)=>{
     const name=['3년 전 → 2년 전','2년 전 → 1년 전','1년 전 → 기준일'][j];
     const desc=s.status==='observed'?s.from+' ~ '+s.to+' · 차이 '+fmt(s.delta)+' '+s.unit:
      s.status==='same'?s.date+' 동일 관측일 · '+(s.revision===0?'동일 값':'수정 차이 '+fmt(s.revision)):'비교 보류';
     riskAdd(card,'p',name+' · '+desc);
    });
   }
  }
  const paired=riskAdd(structural,'details','');paired.id='lsPairedDomains';
  riskAdd(paired,'summary','같은 지표로 본 분야별 변화 방향');
  riskAdd(paired,'p','직전 3개월과 최근 3개월을 모두 비교할 수 있는 지표만 셉니다. 증가와 감소는 수치의 방향이며 위험 등급이 아닙니다. 같은 관측일을 재사용한 구간은 제외합니다.');
  const counts=c=>'증가 '+c.up+' · 감소 '+c.down+' · 보합 '+c.flat;
  for(const d of structuralBreadth(r.structuralPeriods)){
   const item=riskAdd(paired,'article','');item.dataset.pairedDomain=d.id;
   riskAdd(item,'h5',d.label+' · 공통 '+d.paired+'/'+d.expected);
   if(d.paired){
    riskAdd(item,'p','직전 3개월 '+counts(d.prior));
    riskAdd(item,'p','최근 3개월 '+counts(d.recent));
    if(d.reversed.length)riskAdd(item,'p','방향 전환 · '+d.reversed.join(', '));
   }else riskAdd(item,'p','공통 관측 부족으로 비교 보류');
   if(d.omitted.length)riskAdd(item,'p','제외 지표 · '+d.omitted.join(', '));
  }
  const pace=structuralPace(r.structuralPeriods);
  if(pace.length){
   const box=riskAdd(structural,'details','');box.id='lsPace';
   riskAdd(box,'summary','최근 3개월과 직전 3개월의 변화 속도');
   riskAdd(box,'p','각 기준시점까지 알려진 값과 실제 관측일 간격으로 계산한 30일당 변화입니다. 원자료의 방향이며 위험 등급이나 급락 확률이 아닙니다.');
   const state={missing:'비교 보류',flat:'최근 보합',started:'보합 후 변동',reversed:'방향 전환',steady:'속도 유지',faster:'변화 빨라짐',slower:'변화 느려짐'};
   for(const x of pace){
    const entry=riskAdd(box,'article','');entry.dataset.pace=x.id;
    riskAdd(entry,'h5',x.label+' · '+state[x.trend]);
    for(const [name,v] of [['최근 3개월',x.recent],['직전 3개월',x.prior],['12~6개월 전',x.early]]){
     riskAdd(entry,'p',name+' · '+(v?(v.speed>0?'+':'')+v.speed.toLocaleString('ko-KR',{maximumSignificantDigits:5})+' '+x.unit+'/30일 · '+v.from+' → '+v.to:'관측 부족 또는 기준일 중복'));
    }
   }
  }
  const sl=riskAdd(structural,'label','비교 기간 '),sel=riskAdd(sl,'select','');sel.id='lsStructuralMonths';
  for(const item of r.structuralPeriods){const o=riskAdd(sel,'option',item.months+'개월 전');o.value=String(item.months);}sel.value='6';
  const out=riskAdd(structural,'div','');out.id='lsStructuralOutput';
  const states={'comparable':'비교 가능','same-observation':'동일 관측일 · 기간 변화 미산출','unavailable':'비교 보류','before-research-floor':'2000년 이전 기준 · 제외','available-for-review':'검토 가능','stale-observation':'오래된 자료','unbound-source':'출처 미지정','no-eligible-vintage':'당시 자료 미확보','latest-unusable':'최신 관측 사용 불가'};
  const point=z=>z.value===null?(states[z.status]??'미확인')+(z.observationDate?' · '+z.observationDate:''):fmt(z.value)+' '+z.unit+' · '+z.observationDate;
  function drawStructure(){out.replaceChildren();const x=r.structuralPeriods.find(v=>String(v.months)===sel.value);if(!x)return;
   riskAdd(out,'p','과거 기준 '+(x.priorAsOf??'연구범위 이전')+' → '+x.currentAsOf+' · 비교 가능 '+x.comparable+'/'+x.expected+' · 동일 관측일 '+x.sameObservation+' · 판정 보류 '+(x.expected-x.comparable-x.sameObservation));
   for(const d of x.domains){riskAdd(out,'h4',d.label);for(const i of d.rows){const item=riskAdd(out,'p',i.label+' · 과거: '+point(i.older)+' → 현재: '+point(i.now)+' · '+(states[i.status]??'미확인')+(i.delta!==null?' · 원시 차이 '+fmt(i.delta)+' '+i.now.unit:''));
    if(i.revisionDelta!==null)item.append(i.revisionDelta===0?' · 동일 값':' · 수정 차이 '+fmt(i.revisionDelta)+' '+i.now.unit);
    item.dataset.structuralIndicator=i.id;}}
   riskAdd(out,'p','관측일과 가용시각은 다를 수 있습니다. 원자료·출처·가용시각의 독립 검증 없음. 위험점수/실제 전망/자동 모델 반영 없음.');
  }sel.onchange=drawStructure;drawStructure();
  const table=riskAdd(riskOutput,'table',''),head=riskAdd(table,'thead',''),hr=riskAdd(head,'tr','');
  for(const h of ['위험분야','검토 가능','오래된 자료','미확보'])riskAdd(hr,'th',h);
  const body=riskAdd(table,'tbody','');
  for(const d of r.domains){const tr=riskAdd(body,'tr','');for(const v of [d.label,d.availableForReview,d.stale,d.unavailable])riskAdd(tr,'td',String(v));}
  const persistence=riskAdd(riskOutput,'details','');persistence.dataset.longRiskPersistence='true';riskAdd(persistence,'summary','동일 원시 변화 방향의 관측기간 비교');
  riskAdd(persistence,'p','관측기간이 긴 순서로 검토합니다. 상승·하락 자체가 위험 악화를 뜻하지 않으며, 지표별 관측 주기가 달라 위험 순위로 사용할 수 없습니다.');
  if(!r.persistence.length)riskAdd(persistence,'p','비교 가능한 방향 관측 없음');
  for(const i of r.persistence){const item=riskAdd(persistence,'p',i.domainLabel+' · '+i.label+' · '+(i.direction==='increasing'?'상승':'하락')+' · '+i.startDate+' ~ '+i.endDate+' · '+i.days+'일 · '+i.observations+'개 관측');item.dataset.persistenceIndicator=i.indicatorId;}
  const details=riskAdd(riskOutput,'details','');riskAdd(details,'summary','40개 핵심지표 관측 상태');
  const statusLabels={'available-for-review':'검토 가능','stale-observation':'오래된 자료','unbound-source':'출처 미지정','no-eligible-vintage':'당시 이용 가능 자료 없음','latest-unusable':'최신 관측 사용 불가'};
  for(const d of r.domains){riskAdd(details,'h4',d.label);const ul=riskAdd(details,'ul','');for(const i of d.indicators){riskAdd(ul,'li',i.label+' · '+(statusLabels[i.status]??'미확인')+(i.observationDate?' · '+i.observationDate:'')+(i.value!==null?' · '+fmt(i.value)+' '+i.unit+' · 원시 변화/일 '+fmt(i.changePerCalendarDay)+' · 동일 원시 방향 관측 기간 '+fmt(i.streakCalendarDays,0)+'일'+(i.streakStartDate?' ('+i.streakStartDate+'부터 '+fmt(i.streakObservations,0)+'개 관측)':'')+(i.priorObservationDate?' · 직전 관측 '+i.priorObservationDate:'')+' · 직전 원시 변화/일 '+fmt(i.previousChangePerCalendarDay)+' · 원시 변화 가속도 '+fmt(i.accelerationPerCalendarDaySquared)+' /일²'+(i.accelerationSpanDays!==null?' (구간 중점 간 '+fmt(i.accelerationSpanDays)+'일)':''):''));}}
  riskAdd(riskOutput,'p','등록되지 않은 관측 '+r.unboundRecords+'건 · 다른 출처 '+r.otherSourceRecords+'건 제외. 원본·가용시각 및 거래일은 독립 인증되지 않았습니다. 자동 모델 반영 없음.');
 }catch(e){if(token!==riskGeneration)return;riskOutput.replaceChildren();riskStatus.textContent='연결 보류: 자료 형식·지수·기준일·출처 조건을 확인하세요.';}
};


 // Explicit local reuse of the overview research packet; no transport or forecast changes.
const compoundDetails=document.createElement('details');compoundDetails.id='lsCompoundReview';$('longScenario').append(compoundDetails);
riskAdd(compoundDetails,'summary','복수 위험분야 동시 발생 연구');
riskAdd(compoundDetails,'p','시장 종합현황과 동일한 연구자료 형식(INVESTLAB_RISK_REVIEW_LOCAL_V1)을 사용합니다. 위 전망의 지수·UTC 기준일과 일치해야 합니다. 위험 악화·인과·독립 증거 또는 전망 조정이 아닙니다.');
const compoundLabel=riskAdd(compoundDetails,'label',' 자료 이용조건 확인 · 개인자료 입력 금지');
const compoundConsent=document.createElement('input');compoundConsent.type='checkbox';compoundConsent.id='lsCompoundConsent';compoundLabel.prepend(compoundConsent);
const compoundFileLabel=riskAdd(compoundDetails,'label','동시 발생 연구 JSON');const compoundFile=document.createElement('input');compoundFile.type='file';compoundFile.id='lsCompoundFile';compoundFile.accept='.json,application/json';compoundFileLabel.append(compoundFile);
const compoundClear=riskAdd(compoundDetails,'button','자료 지우기');compoundClear.type='button';
const compoundStatus=riskAdd(compoundDetails,'p','');compoundStatus.id='lsCompoundStatus';compoundStatus.setAttribute('role','status');
const compoundOutput=riskAdd(compoundDetails,'div','');compoundOutput.id='lsCompoundOutput';
let compoundGeneration=0;
function clearCompoundData(){compoundGeneration++;compoundFile.value='';compoundOutput.replaceChildren();compoundFile.disabled=!riskContext||!compoundConsent.checked;compoundStatus.textContent=riskContext?'동시 발생 연구자료 미연결':'먼저 위 가정 비교 계산을 실행하세요.';}
compoundConsent.onchange=clearCompoundData;compoundClear.onclick=clearCompoundData;
compoundFile.onchange=async()=>{const file=compoundFile.files?.[0],token=++compoundGeneration,ctx=riskContext;compoundOutput.replaceChildren();compoundStatus.textContent='자료 검토 중';
 if(!file||!ctx||!compoundConsent.checked){clearCompoundData();return;}
 try{if(file.size>2000000)throw Error();const raw=await file.text();if(token!==compoundGeneration||!compoundConsent.checked)return;
 const v=reviewLongCompoundRisk(ctx,globalThis.INVESTLAB_RESEARCH.strictParse(raw),{consent:true});
 compoundStatus.textContent='로컬 연구자료 · '+v.asOf+' · 실제 위험·전망 미확정';
 if(!v.coverage){riskAdd(compoundOutput,'p','방향 가설 미제공 · 동시 발생 판단 보류');return;}
 const c=v.coverage;riskAdd(compoundOutput,'p','전체 가설 확인·활성 '+c.completeActive+'/16 · 전체 확인·활성 없음 '+c.completeNoActive+'/16 · 일부 활성 '+c.partialActive+'/16 · 자료 부족 '+c.incompleteNoActive+'/16 · 미선언 '+c.undeclared+'/16');
 for(const p of v.pairs){const line=riskAdd(compoundOutput,'p',p.leftLabel+' / '+p.rightLabel+' · 비교 가능 '+p.comparableChecks+'/'+p.plannedChecks+' · 미확인 '+p.incompleteChecks+' · 동시 활성 '+p.jointActiveChecks+' · 양쪽 새 관측 '+p.bothFreshChecks+' · 비중첩 원본 그룹 '+p.bothFreshDisjointGroupChecks+' · 최근 관측 간격 '+fmt(p.currentObservedSpanDays)+'일');line.dataset.compoundPair=p.leftId+'-'+p.rightId;}
 if(!v.pairs.length)riskAdd(compoundOutput,'p','비교 가능한 선언 분야 쌍 없음');
 const persistence=v.domainPersistence;
 if(persistence.status==='research-only'){
  const d=riskAdd(compoundOutput,'details');d.id='lsDomainPersistence';d.open=true;riskAdd(d,'summary','분야별 선언 가설의 누적 관측기간');
  riskAdd(d,'p','새 관측이 있는 완전 활성 점검이 2회 이상인 현재 구간만 새 관측 시점 간격 순으로 우선 검토합니다. 실제 위험 순위·연속 지속기간이 아닙니다. 신규 비교에서 변동성·투자심리 분야(R03)는 제외합니다.');
  const states={'active':'활성','no-active':'활성 없음','incomplete':'자료 부족','undeclared':'미선언'};
  for(const x of persistence.rows){
   const line=riskAdd(d,'p',x.label+' · '+states[x.state]+' · 선언 '+x.declaredRules+' / 점검 가능 '+x.reviewableRules+' · 완전 점검 '+x.comparableChecks+'/'+x.plannedChecks+' · 활성 완전 점검 '+x.activeCompleteChecks+(x.current?' · 현재 표본 간격 '+fmt(x.current.observedSpanDays)+'일 / '+x.current.checks+'회 · 새 관측 '+x.current.freshChecks+'회'+(x.current.freshSpanDays!==null?' / 새 관측 간격 '+fmt(x.current.freshSpanDays)+'일':'')+(x.latestNewObservation?' · 최근 새 관측':' · 최근 재사용 관측'):' · 현재 활성 완전 구간 없음')+(x.priorityEligible?' · 관측기간 우선 검토':''));
   line.dataset.domainPersistence=x.domainId;
  }
 }

 riskAdd(compoundOutput,'p','표본 내 동시 활성 횟수이며 확률이 아닙니다. 실제 자료·인과·독립성 미검증. 기존 전망값 유지.');
 }catch{if(token===compoundGeneration){compoundOutput.replaceChildren();compoundStatus.textContent='연결 보류: 자료 형식·지수·기준일·이용조건 확인';}}};
reset();

mountPublicResearchReturn('10',$('lsStatus'),x=>{
 if(![...$('lsTicker').options].some(o=>o.value===x.ticker)||![...$('lsHorizon').options].some(o=>o.value===String(x.months)))throw Error('조회조건 미지원');
 reset();$('lsTicker').value=x.ticker;$('lsDate').value=x.base;$('lsHorizon').value=String(x.months);clearResults();
 return '지수·기준일·기간 적용 완료. 기존 지수수준·수익률 및 개인 자산 가정은 비웠습니다. 필요한 가정을 직접 입력해 계산하세요.';
});

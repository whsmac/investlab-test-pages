import {historicalSepInflationPolicy} from '../analysis/phase2-sep-inflation-policy-history.mjs';
const add=(parent,tag,value='')=>{const node=document.createElement(tag);node.textContent=value;parent.append(node);return node;};
const num=n=>(n/10).toFixed(1),delta=n=>n===null?'대조 보류':(n>0?'+':'')+num(n)+'%p';
const href=(p,name,url)=>{const a=add(p,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';};
export function renderSepInflationPolicy(root,asOf){
 const study=historicalSepInflationPolicy(asOf),box=add(root,'section');box.id='sepInflationPolicyHistory';
 add(box,'h3','SEP · 동일 발표의 GDP·물가·정책금리 실제 대조');
 add(box,'p','실제 대조 가능 '+study.completedTargets+'개 목표연도 · '+study.snapshotCount+'개 선택 발표/목표 조합. GDP·PCE는 Q4/전년 Q4, 금리는 연말 목표범위 중간값. 근원 PCE 결과는 별도 미확보입니다.');
 add(box,'p','정책금리는 참가자의 적정 정책 판단이며 실제 금리의 확률적 예측이 아닙니다. 금리 차이는 예측오차 점수에 합산하지 않습니다. 발표일 다음 UTC일 06:00부터 표시(실측 최초 가용시각 아님).');
 for(const a of study.targets){
  const section=add(box,'article');section.dataset.sepInflationPolicyYear=a.year;add(section,'h4',a.year+'년');
  if(a.gdpBenchmark){const p=add(section,'p','실제 GDP '+num(a.gdpBenchmark.value)+'% · '+a.gdpBenchmark.date);href(p,' · 그림 4.A',a.gdpBenchmark.url);}
  if(a.actual){const p=add(section,'p','실제 PCE '+num(a.actual.pce)+'% · 실제 연말 정책금리 '+num(a.actual.rate)+'% · '+a.actual.date);href(p,' · 그림 4.C/5',a.actual.url);}
  else add(section,'p','후속 PCE·정책금리 결과 미확인 · 대조 보류');
  if(a.outcomeVintages.length>1){const d=add(section,'details');add(d,'summary','과거 결과 판본 이력');for(const o of a.outcomeVintages){const p=add(d,'p',o.date+' · PCE '+num(o.pce)+'% · 금리 '+num(o.rate)+'%');href(p,' · 그림 4.C/5',o.url);}}
  for(const f of a.observations){
   const p=add(section,'p',f.date+' · GDP '+num(f.gdp)+'% (오차 '+delta(f.gdpErrorTenths)+') · PCE '+num(f.pce)+'% (오차 '+delta(f.pceErrorTenths)+') · 중앙경향 '+f.central.map(num).join('~')+'% · 범위 '+f.range.map(num).join('~')+'%'+(f.pceCentralHit===null?'':(' · 중앙경향 '+(f.pceCentralHit?'포함':'벗어남')+' · 범위 '+(f.pceRangeHit?'포함':'벗어남')))+' · 근원 PCE '+num(f.corePce)+'% (결과 미확보) · 적정 정책금리 '+num(f.rate)+'% (실제와 차이 '+delta(f.policyDifferenceTenths)+')');
   p.dataset.sepInflationPolicyRelease=f.date;href(p,' · 연준 표 1',f.url);
  }
  if(a.revision){const r=a.revision,p=add(section,'p',r.initialDate+' → '+r.latestDate+' 선택 발표 수정 · GDP '+delta(r.gdpTenths)+' · PCE '+delta(r.pceTenths)+' · 적정 정책금리 '+delta(r.rateTenths)+' · GDP 절대오차 변화 '+delta(r.gdpAbsoluteErrorChangeTenths)+' · PCE 절대오차 변화 '+delta(r.pceAbsoluteErrorChangeTenths));p.dataset.sepInflationPolicyRevision='true';add(section,'p','위 두 선택 발표의 출처는 각 행에 표시 (첫 발표·마지막 발표 전수 아님).');}
 }
 add(box,'p','다른 기관의 CPI·연평균 물가·연평균 금리를 동일 지표로 대체하지 않습니다. 인접 연도 및 동일 목표 반복은 독립 표본이 아니며 INVESTLAB 자체 전망 및 독립 기여도 검증은 별도입니다.');
}

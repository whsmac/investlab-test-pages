import {reviewResearchSourceInventory,INVENTORY_AS_OF} from '../analysis/phase2-research-source-inventory.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const period={'all-bounds-cover':'기록 범위 포함','partial-or-mixed':'일부 범위 또는 복수 계열 차이','outside':'기록 범위 밖','no-record':'과거 검사 기록 없음','bounds-cover':'기록 범위 포함','partial-overlap':'일부 범위 겹침'};
const action={'recover-and-reaudit':'기존 원본 위치 확인·재검사','confirm-exact-source-and-rights':'정확한 출처 및 이용권한 확인','define-source-and-method':'출처·산정 방법 정의'};
function render(){const root=$('riRows');root.replaceChildren();$('riIndex').replaceChildren();$('riDomains').replaceChildren();$('riRecoveryRows').replaceChildren();
 try{
 const r=reviewResearchSourceInventory({from:$('riFrom').value,to:$('riTo').value});
 $('riSummary').textContent='핵심지표 '+r.indicatorCount+'개 · 과거 검사 이력 '+r.priorCount+'개 · 검사 이력 미확인 '+r.noPriorCount+'개 · 현재 검증 '+r.actualVerifiedCount+'개';
 const rec=r.recovery,counts=rec.counts;
 $('riRecoveryStatus').textContent='기존 원본 후보 '+counts.priorFiles+'개 · 작업 세션 재검사 '+counts.sessionReauditedFiles+'개 · 이번 검색 미발견 '+counts.notLocatedFiles+'개 · 독립 검증 '+counts.independentlyVerifiedIndicators+'개';
 for(const x of rec.files){const d=add($('riRecoveryRows'),'details');add(d,'summary',x.name+' · '+(x.audit?'세션 원본 재검사':'이번 검색 미발견'));add(d,'p',x.indicatorIds.join(' · ')+' · '+x.source);if(x.audit){add(d,'p',x.audit.first+' ~ '+x.audit.last+' · '+x.audit.rows+'행 · 종가 이상 '+x.audit.closeMissingOrInvalid+' · OHLC 표시 '+x.audit.ohlcFlagged);add(d,'p','2000년 이후 '+x.audit.scope2000.rows+'행 · OHLC 표시 '+x.audit.scope2000.ohlcFlagged+' · SHA-256 계산 완료');add(d,'p','다음 작업: 출처·품질·이용권한 및 개인 PC 백업 확인');}else add(d,'p','다음 작업: 기존 원본 위치 확인 후 필요할 때만 재수집 검토');}
 add($('riRecoveryRows'),'p','별도 자료 확보계획 '+counts.additionalIndicators+'개 지표 · 기존 파일 미발견은 부재 확정이 아님 · 자동수집 없음');
 const filter=$('riFilter').value,domain=$('riDomain').value;
 $('riPlanStatus').textContent='확보 계획 '+r.acquisition.plans.length+'개 · 기존 검토 직접 경로 '+r.acquisition.counts.direct+'개 · 등록 코드 '+r.acquisition.counts.exactCode+'개 · 빈티지 후보 '+r.acquisition.counts.vintage+'개 · 자동수집 허용 0개';
 const rows=r.priority.map(x=>r.indicators.find(i=>i.id===x.id)).filter(x=>(filter==='all'||x.state===filter)&&(domain==='all'||x.domainId===domain));
 for(const i of rows){const d=add(root,'details');add(d,'summary',i.id+' · '+i.label+' · '+(i.state==='prior-audit'?'과거 검사 이력':'이력 미확인'));add(d,'p',i.source+' · '+i.frequency+' · '+period[i.period]);add(d,'p','다음 작업: '+action[i.next]);for(const x of i.prior)add(d,'p',x.series+' · '+x.first+' ~ '+x.last+' · '+x.observations+'행 · 결측 '+x.missing+' · 품질표시 '+x.qualityFlagged);for(const x of i.candidates)add(d,'p',x.name+' · '+(x.location==='library_metadata_only'?'파일 메타정보만 확인':'과거 검사 이력만 확인'));if(i.sourcePage){const l=add(d,'a','등록 출처 정의');l.href=i.sourcePage;l.target='_blank';l.rel='noopener noreferrer';}const p=r.acquisition.plans.find(x=>x.indicatorId===i.id);add(d,'p','확보 계획: '+p.definitionCheck+' · '+p.refreshRule);if(p.dependencies.length)add(d,'p','필요 구성자료: '+p.dependencies.join(' · '));if(p.supplementalPrior)add(d,'p','별도 과거 연구기록 '+p.supplementalPrior.first+' ~ '+p.supplementalPrior.last+' · 현재 원본 재검증 전');for(const [url,label] of [[p.directPage,'기존 검토 직접 출처'],[p.vintagePage,'과거 발표본 수동 확보 후보']])if(url){const l=add(d,'a',label);l.href=url;l.target='_blank';l.rel='noopener noreferrer';}add(d,'p','수동 대안: '+p.manualFallback+' · 자동수집/권한 미승인');}
 for(const i of r.indices){const d=add($('riIndex'),'details');add(d,'summary',i.ticker+' · 과거 검사 / 복원 이력');add(d,'p','과거 검사 '+i.priorAudit.first+' ~ '+i.priorAudit.last+' · '+period[i.priorAuditSpan]);add(d,'p','복원 자료 '+i.recovered.first+' ~ '+i.recovered.last+' · '+i.recovered.count+'개 관측일 · '+period[i.recoveredSpan]);add(d,'p','현재 원본·권한·거래일·영구 백업 미확인');}
 for(const d of r.domains)add($('riDomains'),'p',d.label+' · 과거 검사 '+d.priorAudit+'/'+d.total+' · 이력 미확인 '+d.noPriorAudit);
 $('riStatus').textContent='표시 '+rows.length+'개 · 기록 기준일 '+r.snapshotDate+' · 날짜 범위는 완전성 증명이 아님';
 }catch(e){$('riSummary').textContent='';$('riPlanStatus').textContent='';$('riRecoveryStatus').textContent='';$('riStatus').textContent=e.message;}
}
$('riTo').value=INVENTORY_AS_OF;const base=reviewResearchSourceInventory();for(const d of base.domains){const o=add($('riDomain'),'option',d.label);o.value=d.id;}
for(const id of ['riFrom','riTo','riFilter','riDomain'])$(id).onchange=render;
$('riRecent').onclick=()=>{$('riFrom').value='2023-12-15';$('riTo').value=INVENTORY_AS_OF;render();};$('riDefault').onclick=()=>{$('riFrom').value='2000-01-01';$('riTo').value=INVENTORY_AS_OF;render();};$('riLong').onclick=()=>{$('riFrom').value='1990-01-01';$('riTo').value=INVENTORY_AS_OF;render();};render();

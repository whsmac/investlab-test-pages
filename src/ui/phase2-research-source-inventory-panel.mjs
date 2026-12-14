import {reviewResearchSourceInventory,INVENTORY_AS_OF} from '../analysis/phase2-research-source-inventory.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const period={'all-bounds-cover':'기록 범위 포함','partial-or-mixed':'일부 범위 또는 복수 계열 차이','outside':'기록 범위 밖','no-record':'과거 검사 기록 없음','bounds-cover':'기록 범위 포함','partial-overlap':'일부 범위 겹침'};
const action={'recover-and-reaudit':'기존 원본 위치 확인·재검사','confirm-exact-source-and-rights':'정확한 출처 및 이용권한 확인','define-source-and-method':'출처·산정 방법 정의'};
function render(){const root=$('riRows');root.replaceChildren();$('riIndex').replaceChildren();$('riDomains').replaceChildren();
 try{
 const r=reviewResearchSourceInventory({from:$('riFrom').value,to:$('riTo').value});
 $('riSummary').textContent='핵심지표 '+r.indicatorCount+'개 · 과거 검사 이력 '+r.priorCount+'개 · 검사 이력 미확인 '+r.noPriorCount+'개 · 현재 검증 '+r.actualVerifiedCount+'개';
 const filter=$('riFilter').value,domain=$('riDomain').value;
 const rows=r.priority.map(x=>r.indicators.find(i=>i.id===x.id)).filter(x=>(filter==='all'||x.state===filter)&&(domain==='all'||x.domainId===domain));
 for(const i of rows){const d=add(root,'details');add(d,'summary',i.id+' · '+i.label+' · '+(i.state==='prior-audit'?'과거 검사 이력':'이력 미확인'));add(d,'p',i.source+' · '+i.frequency+' · '+period[i.period]);add(d,'p','다음 작업: '+action[i.next]);for(const x of i.prior)add(d,'p',x.series+' · '+x.first+' ~ '+x.last+' · '+x.observations+'행 · 결측 '+x.missing+' · 품질표시 '+x.qualityFlagged);for(const x of i.candidates)add(d,'p',x.name+' · '+(x.location==='library_metadata_only'?'파일 메타정보만 확인':'과거 검사 이력만 확인'));if(i.sourcePage){const l=add(d,'a','등록 출처 정의');l.href=i.sourcePage;l.target='_blank';l.rel='noopener noreferrer';}}
 for(const i of r.indices){const d=add($('riIndex'),'details');add(d,'summary',i.ticker+' · 과거 검사 / 복원 이력');add(d,'p','과거 검사 '+i.priorAudit.first+' ~ '+i.priorAudit.last+' · '+period[i.priorAuditSpan]);add(d,'p','복원 자료 '+i.recovered.first+' ~ '+i.recovered.last+' · '+i.recovered.count+'개 관측일 · '+period[i.recoveredSpan]);add(d,'p','현재 원본·권한·거래일·영구 백업 미확인');}
 for(const d of r.domains)add($('riDomains'),'p',d.label+' · 과거 검사 '+d.priorAudit+'/'+d.total+' · 이력 미확인 '+d.noPriorAudit);
 $('riStatus').textContent='표시 '+rows.length+'개 · 기록 기준일 '+r.snapshotDate+' · 날짜 범위는 완전성 증명이 아님';
 }catch(e){$('riSummary').textContent='';$('riStatus').textContent=e.message;}
}
$('riTo').value=INVENTORY_AS_OF;const base=reviewResearchSourceInventory();for(const d of base.domains){const o=add($('riDomain'),'option',d.label);o.value=d.id;}
for(const id of ['riFrom','riTo','riFilter','riDomain'])$(id).onchange=render;
$('riRecent').onclick=()=>{$('riFrom').value='2023-12-15';$('riTo').value=INVENTORY_AS_OF;render();};$('riDefault').onclick=()=>{$('riFrom').value='2000-01-01';$('riTo').value=INVENTORY_AS_OF;render();};$('riLong').onclick=()=>{$('riFrom').value='1990-01-01';$('riTo').value=INVENTORY_AS_OF;render();};render();

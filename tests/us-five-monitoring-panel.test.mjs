import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fiveMonitorReadiness as view} from '../src/ui/us-five-monitoring-panel.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../docs/phase2/'+p,import.meta.url),'utf8'));
const plan=read('us-five-monitoring-requirements-20261220.json'),inventory=read('us-five-existing-inventory-844-20261220.json');
test('metadata-only five US source statuses; M2 archive dates not actual coverage',()=>{
 const a=view(plan,inventory);assert.equal(a.planValid,true);assert.equal(a.inventoryValid,true);assert.equal(a.rows.length,5);
 assert.match(a.rows[1].status,/직접 H.6 322개월 기술검토/);assert.match(a.rows[3].status,/동일 엑셀 2개 확인/);assert.match(a.rows[4].status,/최신 승인기록 확인 불가/);assert.match(a.rows[1].detail,/최근 3년 36개/);
 assert.match(a.rows[4].detail,/현물 순매수액이나 일별 거래가 아닙니다/);
 assert.ok(a.rows.every(r=>r.actualValue===null&&r.observedAsOf===null&&r.localRouteCount>0));
 assert.equal(a.actualRiskState,null);assert.equal(a.modelEligible,false);assert.equal(a.actualCollectionEnabled,false);
});
test('absent, malformed or altered metadata keeps data unavailable and hold intact',()=>{
 for(const i of [null,{}, {...inventory,m2:{...inventory.m2,actualValuesRead:true}},{...inventory,m2:{...inventory.m2,countInScope:1}},{...inventory,tff:{...inventory.tff,actualTimelineEligible:true}}]){
  const a=view(null,i);assert.equal(a.planValid,false);assert.equal(a.inventoryValid,false);assert.equal(a.rows.length,5);assert.ok(a.rows.every(x=>x.actualValue===null));assert.equal(a.recurringCollectionEnabled,false);assert.equal(a.morningReportEnabled,false);
 }
 const p=structuredClone(plan);p.requirements[0].developmentComplete=true;
 assert.equal(view(p,inventory).planValid,false);
});

test('845 independently checks consumed approval metadata, no new collection or model',()=>{
 const approval=read('us-five-one-time-approval-845-20261220.json'),a=view(plan,inventory,approval);assert.equal(a.approvalValid,true);assert.match(a.rows[1].detail,/발표 문서 36개/);assert.match(a.rows[4].status,/신규 4건 개인 확보/);assert.match(a.rows[4].detail,/B안: 13F 수집 제외/);assert.equal(a.actualCollectionEnabled,false);assert.equal(a.modelEligible,false);assert.ok(a.rows.every(r=>r.actualValue===null));const bad=structuredClone(approval);bad.futureCollectionAuthorized=true;assert.equal(view(plan,inventory,bad).approvalValid,false);assert.match(view(plan,inventory,bad).rows[4].status,/확인 불가/);
});

test('846 only CFTC institutional route and decision metadata; invalid direction keeps plan unverified',()=>{const a=view(plan,inventory);assert.equal(a.institutionDecisionValid,true);assert.equal(a.rows[4].localRouteCount,2);assert.match(a.rows[4].source,/CFTC TFF ES·NQ/);assert.doesNotMatch(a.rows[4].source,/13F/);const bad=structuredClone(plan);bad.institutionSourceDecision.excluded13F=false;assert.equal(view(bad,inventory).planValid,false);});

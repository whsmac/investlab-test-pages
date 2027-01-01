import test from 'node:test';
import assert from 'node:assert/strict';
import {HBM4_CUSTOMER_PRICE_REFERENCE as customer,HBM_TF_ROADSHOW_REFERENCE as road} from '../src/market/phase15-use-followup.mjs';
import {hbmCustomerCheck,blendedPriceCheck} from '../src/phase25/chip-references.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';

const day='2026-12-29';
const citation=(report,date=day)=>trackerReference('hbm_price',null,null,date).comparisons.find(c=>c.url===report.url);

test('HBM4 customer quotes retain their reported unit and link only a named comparison',()=>{
 const r=citation(customer);
 assert.match(r.detail,/NVIDIA 32 .*Broadcom 36 .*AMD 40 USD\/GB.*NVIDIA 4 .*Broadcom 4.5 .*AMD 5 USD\/Gb/);
 assert.match(r.detail,/Fubon 전망 31~32 USD\/GB 범위 내.*개별 고객과 대조 제외/);
 assert.equal(r.comparisonUrl,customer.independent.url);
 assert.equal(citation(customer,customer.published).comparisonUrl,undefined);
 const rows=customer.rows.map(p=>({...p,perGb:p.perGB}));
 assert.equal(hbmCustomerCheck(day,{...customer,rows}),undefined);
 assert.equal(hbmCustomerCheck(day,{...customer,unit:'USD/스택'}),undefined);
 const independent={...customer.independent,published:'2026-12-30'};
 assert.equal(hbmCustomerCheck(day,{...customer,independent}).comparisonUrl,undefined);
});

test('mixed ASP year-on-year calculation checks a single edition without replacing the reported rate',()=>{
 assert.match(citation(road).detail,/보도 \+122%.*121\.56%.*반올림 시 보도값 일치/);
 assert.doesNotMatch(citation(road,road.published).detail,/121\.56%/);
 const changed=patch=>blendedPriceCheck(day,{...road,blended:{...road.blended,...patch}});
 assert.equal(changed({estimate2026:0}),undefined);
 assert.match(changed({reportedGrowthPct:121}).note,/원수치 확인 보류/);
 assert.equal(trackerReference('hbm_price',null,null,day).changeLabel,undefined);
});

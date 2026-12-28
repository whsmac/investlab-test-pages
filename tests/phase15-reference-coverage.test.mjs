import test from 'node:test';
import assert from 'node:assert/strict';
import {DAILY_REPORT_RECEIPTS} from '../src/market/phase15-daily-report-facts.mjs';
import {referenceCoverage,referenceCoverageSummary,referenceIndicatorSummary} from '../src/market/phase15-reference-coverage.mjs';
import {PUBLIC_TABLE_EDITIONS} from '../src/market/phase15-contract-public-editions.mjs';
import {renderDailyReportFacts} from '../src/ui/phase15-daily-report-facts-ui.mjs';
import {Node,by} from './helpers/phase15-dom-fixture.mjs';

const expected=DAILY_REPORT_RECEIPTS.length;
const spot={id:'hbm_price',target:null,label:'합성 시험 표본',kind:'reported-spot',values:[1],unit:'USD',asOf:'2026-12-01',sourceDate:null,dateKind:'발표일 미확인',source:'합성 제공처',url:'https://example.test/report',retrievedOn:'2026-12-28',note:'시험 전용'};
const next={...spot,asOf:'2026-12-02',values:[2]};
const edition={...spot,kind:'forecast-estimate',asOf:null,sourceDate:'2026-11-01',dateKind:'발표일'};
const later={...edition,sourceDate:'2026-12-01',values:[3]};
const contractFacts=PUBLIC_TABLE_EDITIONS.map(e=>({id:e.series,target:e.quarter,label:e.label,kind:e.kind,values:[1,2],unit:'% QoQ',asOf:null,sourceDate:e.sourceDate,dateKind:e.dateKind,source:e.source,url:e.article}));

test('reference coverage reflects restored matching groups, separates observation dates, editions, contract reference and conflicts',()=>{
 const cov=referenceCoverage({facts:[spot,next,edition,later,...contractFacts],failed:1});
 assert.equal(cov.restored,expected-1);assert.equal(cov.expected,expected);
 assert.equal(cov.total,15);assert.equal(cov.connected,1);
 assert.deepEqual(cov.priority.get('hbm_price'),{rows:4,observation:1,edition:1,conflicts:0});
 assert.equal(cov.contracts.connected,11);assert.equal(cov.contracts.reported,2);assert.equal(cov.contracts.forecast,9);
 assert.match(referenceCoverageSummary(cov),/일부 보관판 미복원/);
 assert.match(referenceCoverageSummary(cov),/동일 트래커 원표·정식 장기 그래프·수용 판정과 별도/);
 assert.match(referenceIndicatorSummary(cov.priority.get('hbm_price')),/원천 기준일 다점 1묶음 · 발표판 다점 1묶음/);
 const conflict=referenceCoverage({facts:[spot,next,{...next,values:[99]}],failed:0});
 assert.equal(conflict.connected,0);
 assert.equal(conflict.priority.get('hbm_price').conflicts,1);
 assert.match(referenceIndicatorSummary(conflict.priority.get('hbm_price')),/동일 날짜 충돌 1건 제외/);
 assert.equal(referenceCoverageSummary(null),'');
 const empty=referenceCoverage({facts:[],failed:expected});
 assert.equal(empty.restored,0);assert.equal(empty.connected,0);assert.equal(empty.contracts.connected,0);
 assert.match(referenceCoverageSummary(empty),/보관판 0\/\d+ 복원 · 0건/);
});
test('owner-only facts and timeline accordion state can be restored independently after render, date span is visible',()=>{
 const old=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const root=new Node('article'),facts=[spot,next,edition,later];
  renderDailyReportFacts(root,facts);
  const details=key=>by(root,n=>n.dataset.detailKey===key);
  assert.equal(details('daily-facts').open,false);assert.equal(details('daily-timelines').open,false);
  details('daily-facts').open=true;details('daily-timelines').open=true;
  const expanded=new Set(root.querySelectorAll('details[open][data-detail-key]').map(n=>n.dataset.detailKey));
  root.replaceChildren();renderDailyReportFacts(root,facts,{expanded});
  assert.equal(details('daily-facts').open,true);assert.equal(details('daily-timelines').open,true);
  assert.match(details('daily-timelines').textContent,/2026-12-01 ~ 2026-12-02/);
  assert.match(details('daily-timelines').textContent,/2026-11-01 ~ 2026-12-01/);
  assert.match(details('daily-timelines').textContent,/시험 전용/);
  root.replaceChildren();renderDailyReportFacts(root,[],{expanded});
  assert.equal(root.children.length,0);
 }finally{globalThis.document=old;}
});

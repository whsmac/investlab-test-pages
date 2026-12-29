import test from 'node:test';
import assert from 'node:assert/strict';
import {publicReviewSummary as summary} from '../src/market/phase15-public-review-summary.mjs';
test('B261 public and staged dates remain distinct; error and gaps not represented as actual collection success',()=>{
 assert.match(summary('cdx_hy'),/2026-12-28.*가격 보고\/등가 스프레드 추정.*계정 저장\/정기수집 성공과 별도/);
 assert.match(summary('fear_greed'),/2026-12-29.*12포인트/);
 assert.match(summary('margin_debt'),/2026-11/);
 assert.match(summary('dram_price'),/2026-12-29T18:10:00\+08:00/);
 assert.match(summary('nand_price'),/2026-12-21T14:40:00\+08:00/);
 const reader={view:f=>({status:'error',data:f==='cdx-note'?{asOf:'2026-12-29',status:'revision-review'}:null})};
 const s=summary('cdx_ig',{reviewReader:reader});assert.match(s,/2026-12-28.*후보 2026-12-29.*불일치 검토.*미대조.*오류/);
 const gap=summary('margin_debt',{reviewReader:{view:()=>({status:'ready',data:{additions:[],revisions:[],gap:true}})}});
 assert.match(gap,/기준월 미확인 · 공백 검토/);
 assert.equal(summary('sp500'),null);
});

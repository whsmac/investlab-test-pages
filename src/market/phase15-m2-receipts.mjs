// Confirmed exact keys from the original stored-release reader, 2026-12-25 intake,
// and 2026-12-27 TEST metadata-only identity check (development record batch 32).
// Future data is readable only once a new exact key and corresponding receipt are recorded here;
// no broad query or automatic data acquisition is introduced.
const receipt='https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/research/candidate-bundle-20261225-m2-edition-history.md';
export const BOARD_M2_RECEIPTS=Object.freeze([
 Object.freeze({exact:'board_h6_releases_202312_202611',releaseDate:'2026-11-24',receipt}),
 Object.freeze({exact:'board_h6_releases_20261222_ab20eb9ba0c1027c',releaseDate:'2026-12-22',receipt})
]);
// Structural check for reviewed repository configuration. A URL alone is not evidence of approval;
// the caller must use the reviewed, checked-in exact receipt list.
export const ADDITIONAL_BOARD_M2_RECEIPTS=Object.freeze([]);
export function m2ReceiptPlan(additions=ADDITIONAL_BOARD_M2_RECEIPTS){
 if(!Array.isArray(additions)||additions.length>120)throw Error('M2 추가 보관판 식별자 범위 오류');
 const result=[...BOARD_M2_RECEIPTS];let prev=result.at(-1).releaseDate;
 for(const next of additions){
  const d=next?.releaseDate,compact=typeof d==='string'?d.replaceAll('-',''):'';
  if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d+'T00:00:00Z'))||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d||d<=prev||
   typeof next.exact!=='string'||!/^board_h6_releases_\d{8}_[A-Za-z0-9_-]+$/.test(next.exact)||!next.exact.startsWith('board_h6_releases_'+compact+'_')||next.exact.length>80||
   typeof next.receipt!=='string'||!/^https:\/\/github\.com\/whsmac\/investlab-test-pages\/blob\/[a-f0-9]{7,40}\/docs\/[A-Za-z0-9_./-]+\.md$/.test(next.receipt)||Object.hasOwn(next,'prefix'))throw Error('M2 추가 정확 키·발표일·저장 대조 기록 오류');
  result.push({exact:next.exact,releaseDate:d,receipt:next.receipt});prev=d;
 }
 return result;
}

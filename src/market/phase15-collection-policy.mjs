// 2026-12-27 KST Hansuk instruction. This is a restrictive guard, not an acquisition grant.
// Existing authorized readers and earlier source-specific approvals remain unchanged.
export const PENDING_OFFICIAL_IDS=Object.freeze([
 'fed_assets','fed_treasuries','bank_reserves','tga','fed_target_range','us2y',
 'cpi_headline','cpi_core','ppi_headline','ppi_core'
]);
const pending=new Set(PENDING_OFFICIAL_IDS);
export const OFFICIAL_HOLD=Object.freeze({
 state:'Hansuk 결정 대기',since:'2026-12-27',
 reason:'신규 누락자료 수집 보류 · 기존 저장자료 재사용만'
});
export function officialHold(id){return pending.has(id)?OFFICIAL_HOLD:null;}
// For any future collector: existing route/rights approval alone cannot lift this explicit hold.
// The caller must still enforce all prior rights, approval, isolation and PIT restrictions.
export function assertNotPendingOfficialCollection(id){
 if(pending.has(id))throw Error('Hansuk 결정 대기: 신규 수집 금지 ('+id+')');
 // No positive permission is returned for other IDs.
}

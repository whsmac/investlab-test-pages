// 2026-12-27 KST one-time Hansuk authorization has been executed, not a recurring grant.
export const PENDING_OFFICIAL_IDS=Object.freeze([
 'fed_assets','fed_treasuries','bank_reserves','tga','fed_target_range','us2y',
 'cpi_headline','cpi_core','ppi_headline','ppi_core'
]);
const pending=new Set(PENDING_OFFICIAL_IDS);
export const OFFICIAL_HOLD=Object.freeze({state:'추가 수집 보류',since:'2026-12-27',reason:'1회 보강 저장 완료 · 보관본 재사용만 · 신규 정기수집/공유 금지'});
const CORE_PPI_HOLD=Object.freeze({state:'추가 수집 보류',since:'2026-12-27',reason:'근원 PPI 제외 정의 확인 대기 · 신규 수집 미실시'});
export function officialHold(id){return id==='ppi_core'?CORE_PPI_HOLD:pending.has(id)?OFFICIAL_HOLD:null;}
export function assertNotPendingOfficialCollection(id){if(pending.has(id))throw Error('추가 수집 보류: 신규 수집 금지 ('+id+')');}

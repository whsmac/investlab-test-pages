import {Z1_FLOWS} from './phase15-z1-flow-policy.mjs';
import {collectionPlan,OFFICIAL_RECURRING} from './phase15-recurring-policy.mjs';
// Preserve historic 10-id identity for older evidence, but current holds include current rights/definition-blocked tracker ids.
export const PREVIOUS_OFFICIAL_IDS=Object.freeze([...Object.keys(OFFICIAL_RECURRING).filter(id=>!id.startsWith('pce_')&&id!=='ppi_core'&&id!=='fear_greed'&&id!=='sofr'&&id!=='on_rrp'&&id!=='srf'&&id!=='btc'&&id!=='nasdaq100_forward_pe'&&id!=='margin_debt'&&id!=='dram_price'&&id!=='nand_price'&&!Object.hasOwn(Z1_FLOWS,id)),'ppi_core']);
export const PENDING_OFFICIAL_IDS=Object.freeze(['nasdaq100_futures','dow','nasdaq','sox','hy_spread','cdx_ig','cdx_hy','vix','cnn_fear_greed','algo_buying','btc_etf','sp500_forward_pe','sox_forward_pe','sp500_growth_margin','nasdaq100_growth_margin','hbm_price','gpu_price']);
const pending=new Set(PENDING_OFFICIAL_IDS);
export function officialHold(id){return pending.has(id)?Object.freeze({state:'추가 수집 보류',since:'2026-12-27',reason:collectionPlan(id).reason}):null;}
export function assertNotPendingOfficialCollection(id){if(pending.has(id)||id==='vxn')throw Error('추가 수집 보류: 신규 수집 금지 ('+id+')');}

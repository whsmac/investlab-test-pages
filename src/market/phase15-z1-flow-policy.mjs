// Quarterly Board financial accounts alternatives, not daily buy-side trading estimates.
import {quarterOrdinal} from './phase15-z1-margin-policy.mjs';
export const Z1_FLOW_UNIT='USD millions SAAR';
export const Z1_FLOW_DISPLAY_UNIT='USD 백만·분기(계절조정)';
const spec=(series,table,label,scope)=>Object.freeze({series,table,label,alternative:scope+' 기업주식 순취득액 · 연준 Z.1 분기 공식 추정 통계 (계절조정 연율 원표 ÷4) · 트래커 일간 매수 추정과 다름',notice:'Federal Reserve Board Z.1 '+table+' · '+scope+' · 순취득액(보유잔액/시가 변동 아님), 분기값은 SAAR ÷4 · 부문 중복 가능, 특히 연기금과 기관을 합산하지 않음 · 일간 보간 금지',basis:series+'; quarterly SAAR / 4'});
export const Z1_FLOWS=Object.freeze({
 retail_buying:spec('FA153064105.Q','S1M.t / Line 32','개인 매수 · 가계·비영리 분기 대안','미국 가계·비영리기관 (잔차 추정 포함, 개인 거래자만 아님)'),
 pension_buying:spec('FA593064105.Q','S129.t / Line 16','연기금 매수 · 연준 분기 대안','미국 공공·민간 연기금 (확정급여형·확정기여형 포함)'),
 institutional_buying:spec('FA793064105.Q','S12.t / Line 24','기관 매수 · 국내 금융부문 분기 대안','미국 국내 금융부문 합계 (연기금 포함, 기관 매수 전체 아님)')
});
export const validZ1FlowRow=r=>Array.isArray(r)&&r.length===2&&Number.isFinite(quarterOrdinal(r[0]))&&typeof r[1]==='string'&&/^-?\d+$/.test(r[1])&&Number.isSafeInteger(+r[1]);
export function quarterStart(end){if(!Number.isFinite(quarterOrdinal(end)))throw Error('invalid quarter');return end.slice(0,4)+'-'+String(Number(end.slice(5,7))-2).padStart(2,'0')+'-01';}

// Fed Z.1 Board-calculated quarterly alternative; not FINRA customer debit balances.
export const Z1_MARGIN_GROUP='z1-margin', Z1_MARGIN_SERIES='FL153167005.Q';
export const Z1_MARGIN_SOURCE='https://www.federalreserve.gov/releases/z1/current/z1_csv_files.zip';
export const Z1_MARGIN_ALTERNATIVE='연준 Z.1 가계·비영리기관 증권사 마진계좌 부채 (분기말, 비계절조정, USD 백만); FINRA 월말 고객 차변잔고 아님';
export const Z1_MARGIN_NOTICE='Federal Reserve Board Z.1 F4.6.s line 36 · SEC FOCUS/FOGS 마진대출 등에서 국내외 헤지펀드 추정분 차감 · 공식 추정 통계 · FINRA 원자료 자동수집/DB 저장 보류 유지';
export const Z1_MARGIN_TABLE='F4.6.s / Line 36';
export const quarterOrdinal=d=>typeof d==='string'&&/^\d{4}-(03-31|06-30|09-30|12-31)$/.test(d)?Number(d.slice(0,4))*4+Number(d.slice(5,7))/3-1:NaN;
export const validZ1MarginRow=r=>Array.isArray(r)&&r.length===2&&Number.isFinite(quarterOrdinal(r[0]))&&typeof r[1]==='string'&&/^\d+$/.test(r[1])&&Number.isSafeInteger(+r[1])&&+r[1]>0;

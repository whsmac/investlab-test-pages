// This exact independently calculated series is explicitly excepted from the display-only valuation data.
// No other valuation series, terminal archive, or Dollar Liquidity indicator system is copied.
export const NDX_PE_GROUP='dollarliquidity-ndx-pe';
export const NDX_PE_SERIES='DOLLARLIQUIDITY_NDX_FORWARD_PE_CALCULATED';
export const NDX_PE_PROVIDER='Dollar Liquidity (dollarliquidity.com)';
export const NDX_PE_CANONICAL='https://dollarliquidity.com/api/series/ndx-forward-pe';
export const NDX_PE_RIGHTS='https://dollarliquidity.com/en/license';
export const NDX_PE_NOTICE='Dollar Liquidity (dollarliquidity.com) · 독립 산출 ndx-forward-pe API · CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/ · 원천 일별 값 선택 및 표시; /valuation 라이선스 데이터 제외.';
export const NDX_PE_ALTERNATIVE='Dollar Liquidity 독립 산출 나스닥100 향후 12개월 예상 실적 P/E (추정 산출값; 터미널 valuation 이력 아님, 트래커 값·판본 미대조)';
export function ndxPeSource(url){const m=typeof url==='string'&&url.match(/^https:\/\/dollarliquidity\.com\/api\/series\/ndx-forward-pe\?days=([1-9]\d{0,3})$/);return !!m&&+m[1]<=1096;}
export function validNdxPeRow(r){return Array.isArray(r)&&r.length===2&&typeof r[0]==='string'&&/^\d{4}-\d\d-\d\d$/.test(r[0])&&Number.isFinite(Date.parse(r[0]))&&new Date(r[0]).toISOString().slice(0,10)===r[0]&&typeof r[1]==='string'&&/^\d+(\.\d+)?$/.test(r[1])&&Number.isFinite(+r[1])&&+r[1]>0&&+r[1]<1000;}

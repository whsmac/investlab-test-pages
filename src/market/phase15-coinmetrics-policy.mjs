// Non-commercial community data, single asset/metric, no exchange feed or spot trade substitution.
export const BTC_GROUP='coinmetrics-btc';
export const BTC_SERIES='COINMETRICS_BTC_PRICEUSD_1D';
export const BTC_PROVIDER='Coin Metrics';
export const BTC_RIGHTS='https://github.com/coinmetrics/data/blob/master/LICENSE';
export const BTC_NOTICE='Coin Metrics, Inc. Community Data · CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/) · PriceUSD 일별 값만 선택하여 표시 · 비상업 개인 연구 한정.';
export const BTC_ALTERNATIVE='Coin Metrics Community PriceUSD, UTC 일말 USD 기준가격 (복합 기준가격 산출값; 개별 거래소 종가·형님 원천과 동일 여부 미대조)';
const valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function btcSourceWindow(url){
 const m=typeof url==='string'&&url.match(/^https:\/\/community-api\.coinmetrics\.io\/v4\/timeseries\/asset-metrics\?assets=btc&metrics=PriceUSD&frequency=1d&start_time=(\d{4}-\d\d-\d\d)&end_time=(\d{4}-\d\d-\d\d)&page_size=2000$/);
 if(!m||!valid(m[1])||!valid(m[2])||m[1]>m[2]||Date.parse(m[2])-Date.parse(m[1])>1100*86400000)return null;
 return {first:m[1],last:m[2]};
}
export function validBtcRow(r,collectedAt){
 return Array.isArray(r)&&r.length===3&&valid(r[0])&&typeof r[1]==='string'&&/^\d+(\.\d+)?$/.test(r[1])&&Number.isFinite(+r[1])&&+r[1]>0&&r[2]===r[0]+'T00:00:00.000000000Z'&&Date.parse(r[0])+86400000<=Date.parse(collectedAt);
}

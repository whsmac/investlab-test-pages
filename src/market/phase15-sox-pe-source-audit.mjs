// B150 actual read-only provider response structure. No observation values,
// data extraction into the product, runtime requests, embedding or local file.
export const SOX_PE_READONLY_AUDIT=Object.freeze({
 provider:'History of Market (historyofmarket.com)',
 page:'https://historyofmarket.com/semi/semi-fwdpe/',
 source:'https://historyofmarket.com/api/sectors/forward-pe.json',
 terms:'https://historyofmarket.com/license/data/',
 observedAt:'2026-12-28T14:48:55.606Z',sourceUpdated:'2026-12-26',
 httpStatus:200,bytes:292092,sha256:'99004b45b77fbe1308fe8214253b90aa51283ae3d53e4fa0ce50590fb20342da',
 weekly:Object.freeze({field:'series',count:1237,first:'2002-01-11',last:'2026-08-05',uniqueDates:1237,ordered:true,cleanStatsFrom:'2011-01-01',cleanStatsCount:814,method:'지수 수준 / 향후 12개월 예상 주당이익 컨센서스, ISO 주 마지막 제공값'}),
 daily:Object.freeze({field:'forwardOwn',count:98,first:'2026-08-05',last:'2026-12-25',uniqueDates:98,ordered:true,weekendDates:2,method:'SOX 구성종목의 당해/차기 회계연도 순이익 컨센서스를 NTM으로 혼합한 자체 산출값, 원천 일별 날짜'}),
 revisionPossible:true,productUseLicensed:false,dataPersisted:false,webConnected:false,actualUserBrowserVerified:false
});

// B174: audit metadata from a read-only complete Farside public table comparison
// against the exact B147 CoinBoss JSON. No Farside data array, fetch or storage.
export const FARSIDE_B174=Object.freeze({
 sourceUrl:'https://farside.co.uk/bitcoin-etf-flow-all-data/',checkedOn:'2026-12-29',pageDate:'2026-12-28',
 coinBossSha:'bfc5018223da8443d31190f3470192a7ec5548c893e0c5438a8482d5371e3744',
 first:'2024-01-11',last:'2026-12-24',farsideDateRows:759,commonDateRows:758,coinBossRows:758,coinBossOnly:0,
 matchedDisplayedTotals:706,differentDisplayedTotals:52,matchedAtOneDecimal:733,nonblankRows:742,matchedNonblank:690,matchedNonblankAtOneDecimal:717,
 differentFirst:'2026-07-06',differentLast:'2026-09-16',differentAfterRounding:25,
 allBlankCommonRows:16,latestAllBlankNotInCoinBoss:'2026-12-28',
 sumFarsideDisplayedDaily:49145.5,footerRounded:49146,sumCoinBoss:49129.474,coinBossMinusFarsideDaily:-16.026,
 coinBossMinusFarsideFooter:-16.526,maxAbsoluteDifference:8.912,unit:'million_usd',
 // The comparison is between providers, not verified tracker data.
 sameTracker:false,fullSeriesEqual:false,exactOnlineConnected:false
});
export const FARSIDE_B174_BLANK_DATES=Object.freeze(["2024-01-15","2024-02-19","2024-03-29","2024-05-27","2024-06-19","2024-07-04","2024-09-02","2024-11-28","2024-12-25","2025-01-01","2025-01-09","2025-01-20","2025-02-17","2025-04-18","2025-05-26","2025-06-19"]);
const blank=new Set(FARSIDE_B174_BLANK_DATES);
export function farsideB174Disposition(date){
 return blank.has(date)?'source-unconfirmed':date>=FARSIDE_B174.differentFirst&&date<=FARSIDE_B174.differentLast?'different-provider-total':'not-flagged';
}
// Apply audit only to the exact, hash-confirmed B147 receipt; never transfer
// these flags to a different, later edition even if dates overlap.
export function b147FarsideWindowFlags(rows,exactReceipt){
 if(!exactReceipt)return {sourceHeld:[],differentProvider:[]};
 const sourceHeld=[],differentProvider=[];
 for(const row of rows){const status=farsideB174Disposition(row.date);if(status==='source-unconfirmed')sourceHeld.push(row.date);if(status==='different-provider-total')differentProvider.push(row.date);}
 return {sourceHeld,differentProvider};
}

// B186: the one-time source check found the same CoinBoss receipt and a
// still-empty Farside 12/28 row. Never infer a completed zero from a new
// edition's trailing zero rows; older zero rows remain source-reported.
export const FARSIDE_B186=Object.freeze({reviewedOn:'2026-12-29',readAtKst:'2026-12-29T06:21:00+09:00',coinBossSha:FARSIDE_B174.coinBossSha,coinBossBytes:47959,coinBossRows:758,lastValidDate:'2026-12-24',pendingDate:'2026-12-28',newRows:0,exactReceiptUnchanged:true,rawRetained:false});
export function btcTrailingUnconfirmedDates(rows){
 const dates=[];
 for(let i=rows.length-1;i>=0;i--){const r=rows[i];if(r.date<=FARSIDE_B186.lastValidDate||r.value!==0)break;dates.unshift(r.date);}
 return dates;
}

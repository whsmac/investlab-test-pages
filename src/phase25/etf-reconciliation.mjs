import {BTC_ETF_HISTORY_RECEIPT as receipt} from '../market/phase15-btc-etf-local-history.mjs';
import {FARSIDE_B174,FARSIDE_B174_BLANK_DATES as blanks,FARSIDE_B186 as review} from '../market/phase15-btc-farside-audit.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Compare the archived provider totals only. A rounded footer has a
// different precision from the sum of the displayed daily amounts.
export function etfTotals(f){
 // B186 rechecked the same CoinBoss edition. The Farside-only row
 // follows the common interval and is not one of its blank sessions.
 if(!f||f.sourceUrl!==FARSIDE_B174.sourceUrl||f.checkedOn!==review.reviewedOn||
    !review.exactReceiptUnchanged||review.newRows!==0||review.coinBossSha!==receipt.sha||
    review.coinBossRows!==receipt.count||review.coinBossBytes!==receipt.bytes||
    review.lastValidDate!==receipt.last||review.pendingDate!==f.latestAllBlankNotInCoinBoss||
    f.pageDate!==review.pendingDate||!validDay(f.pageDate)||f.pageDate<=f.last||f.pageDate>f.checkedOn||
    f.coinBossOnly!==0||f.coinBossRows!==receipt.count||f.farsideDateRows!==receipt.count+1||
    !validDay(f.differentFirst)||!validDay(f.differentLast)||f.differentFirst<f.first||
    f.differentFirst>f.differentLast||f.differentLast>f.last||
    new Set(blanks).size!==blanks.length||blanks.length!==f.allBlankCommonRows||
    blanks.some(day=>!validDay(day)||day<f.first||day>f.last||
     (day>=f.differentFirst&&day<=f.differentLast)))return;
 const {sumCoinBoss:coin,sumFarsideDisplayedDaily:daily,footerRounded:footer}=f;
 if(receipt.sha!==f.coinBossSha||receipt.count!==f.commonDateRows||receipt.first!==f.first||receipt.last!==f.last||
    f.unit!=='million_usd'||![coin,daily,footer].every(Number.isFinite)||
    Math.round(daily)!==footer||f.fullSeriesEqual!==false)return;
 const {nonblankRows:n,allBlankCommonRows:blank,matchedNonblank:exact,matchedNonblankAtOneDecimal:rounded}=f;
 if(!validDay(f.checkedOn)||f.checkedOn<f.last||
    ![n,blank,exact,rounded].every(v=>Number.isInteger(v)&&v>=0)||
    n+blank!==f.commonDateRows||blank!==receipt.zeroRows||exact>rounded||rounded>n||
    exact+blank!==f.matchedDisplayedTotals||rounded+blank!==f.matchedAtOneDecimal||
    n-exact!==f.differentDisplayedTotals||n-rounded!==f.differentAfterRounding)return;
 const gap=Number((coin-daily).toFixed(3));
 if(gap!==f.coinBossMinusFarsideDaily||Number((coin-footer).toFixed(3))!==f.coinBossMinusFarsideFooter)return;
 const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3});
 return '공란 '+blank+'일 제외 · 표시값 일치 '+exact+'일 · 반올림 후 추가 일치 '+(rounded-exact)+
  '일 · 반올림 후 불일치 '+(n-rounded)+'일 · 보관 집계 대조 (백만 USD) · CoinBoss '+fmt(coin)+' − Farside 일별 표시 합계 '+fmt(daily)+
  ' = '+fmt(gap)+' · 표 하단 반올림 합계 '+fmt(footer)+' 제외 · 출처 간 차이로 일별 순유입 증감 아님';
}

// All three stored records are frozen. Validate the installed edition once.
export const verifiedEtfTotals=etfTotals(FARSIDE_B174);

import {isKnownIndexSession,indexCalendar} from './index-sessions.mjs';
import {BTC_ETF_HISTORY_RECEIPT as receipt} from '../market/phase15-btc-etf-local-history.mjs';
import {FARSIDE_B174,FARSIDE_B174_BLANK_DATES as blanks,FARSIDE_B186 as review} from '../market/phase15-btc-farside-audit.mjs';
import {closeBoundaryDay,collectionDayKst,timestampDay} from './observation-status.mjs';
import {validDay} from '../market/phase15-model.mjs';

// B174 retained the displayed mismatch window and maximum, but no
// daily Farside array. Never assign the rounded subset to specific dates.
function etfWindow(f){
 const {differentFirst:first,differentLast:last,differentDisplayedTotals:days,
  maxAbsoluteDifference:max,differentAfterRounding:remaining}=f;
 if(first!==FARSIDE_B174.differentFirst||last!==FARSIDE_B174.differentLast||
    max!==FARSIDE_B174.maxAbsoluteDifference||days!==FARSIDE_B174.differentDisplayedTotals||
    remaining!==FARSIDE_B174.differentAfterRounding||!Number.isFinite(max)||max<=0||
    f.sameTracker!==false||f.exactOnlineConnected!==false)return;
 // Even if each differing daily amount were rounded to the nearest
 // 0.1 million, the sum of those rounding errors is bounded by days * 0.05.
 const roundingLimit=days*50; // thousands of USD
 const gap=Math.round(Math.abs(f.coinBossMinusFarsideDaily)*1000);
 if(!Number.isFinite(gap)||gap>days*Math.round(max*1000))return;
 return {first,last,days,max,remaining,roundingLimit:roundingLimit/1000,
  note:first+'~'+last+' 표시값 불일치 '+days+'일 · 하루 최대 절대 차이 '+max+'백만 USD'+
   (gap>roundingLimit?' · 매일 0.1백만 USD 단위 반올림만 가정한 오차 한도 '+roundingLimit/1000+'백만 USD 초과 · 누계 차이 중 반올림만으로 설명되지 않는 금액은 최소 '+(gap-roundingLimit)/1000+'백만 USD (계산)':'')+
   ' · 반올림 후 남은 '+remaining+'일의 개별 날짜와 차이 원인은 미확인'};
}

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
 const window=etfWindow(f);
 if(!window)return;
 const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3});
 return '공란 '+blank+'일 제외 · 표시값 일치 '+exact+'일 · 반올림 후 추가 일치 '+(rounded-exact)+
  '일 · 반올림 후 불일치 '+(n-rounded)+'일 · 보관 집계 대조 (백만 USD) · CoinBoss '+fmt(coin)+' − Farside 일별 표시 합계 '+fmt(daily)+
  ' = '+fmt(gap)+' · 표 하단 반올림 합계 '+fmt(footer)+' 제외 · 출처 간 차이로 일별 순유입 증감 아님 · '+window.note;
}

// All three stored records are frozen. Validate the installed edition once.
export const verifiedEtfTotals=etfTotals(FARSIDE_B174);
export const verifiedEtfWindow=verifiedEtfTotals&&Object.freeze(etfWindow(FARSIDE_B174));

// Calendar overlap describes the archived audit only. Neither a holiday
// nor a matching count establishes the provider's reason or a flow value.
export function etfSessionReview(f=FARSIDE_B174,empty=blanks){
 if(!etfTotals(f)||empty.length!==f.allBlankCommonRows||new Set(empty).size!==empty.length)return;
 const missing=new Set(empty);
 const sessions=[];
 let closed=0,window=0;
 for(let t=Date.parse(f.first);t<=Date.parse(f.last);t+=86400000){
  const date=new Date(t);
  if(date.getUTCDay()%6===0)continue;
  const day=date.toISOString().slice(0,10);
  if(!isKnownIndexSession(day)){
   closed++;
   missing.delete(day);
   continue;
  }
  sessions.push(day);
  if(day>=f.differentFirst&&day<=f.differentLast)window++;
 }
 const pending=f.latestAllBlankNotInCoinBoss;
 if(missing.size||sessions.length!==f.nonblankRows||closed!==empty.length+receipt.weekdayMissing||
    !isKnownIndexSession(pending)||window!==f.differentDisplayedTotals)return;
 return Object.freeze({sessions:Object.freeze(sessions),pending,
  ...indexCalendar,
  note:f.first+'~'+f.last+' · 미국 주식시장 거래일 '+sessions.length+'일 (달력 계산) · 공통 기간 공란 '+empty.length+
   '일 모두 휴장일과 겹침 · '+pending+' 공란은 거래일이며 공통 기간 밖 · 공란 원인 미확인 · 0으로 대체하지 않음',
  windowNote:f.differentFirst+'~'+f.differentLast+' 거래일 '+window+'일과 표시 합계 불일치 건수가 같음 · 날짜별 원표 미보관 · 반올림 후 불일치 날짜 추정 제외'});
}
export const etfSessions=etfSessionReview();

// B147 and B186 are two reads of one edition. A post-close read does
// not establish publication time or a completed flow for that session.
export function etfReadNote(first=receipt,second=review){
 if(!verifiedEtfTotals||!etfSessions||!first||!second||first.sha!==second.coinBossSha||
    first.sha!==FARSIDE_B174.coinBossSha||first.count!==second.coinBossRows||
    first.first!==FARSIDE_B174.first||first.count!==FARSIDE_B174.commonDateRows||first.bytes!==second.coinBossBytes||
    first.bytes!==receipt.bytes||first.last!==FARSIDE_B174.last||first.last!==second.lastValidDate||
    second.pendingDate!==etfSessions.pending||second.reviewedOn!==FARSIDE_B174.checkedOn||
    second.newRows!==0||second.exactReceiptUnchanged!==true)return;
 const day=second.pendingDate,a=first.retrievedAt,b=second.readAtKst;
 if(!timestampDay(a)||!timestampDay(b)||!b.endsWith('+09:00')||
    collectionDayKst(b)!==second.reviewedOn||closeBoundaryDay(a)!==day||closeBoundaryDay(b)<=day)return;
 const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York',year:'numeric',month:'2-digit',
  day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const times=[a,b].map(at=>{
  const {year,month,day,hour,minute}=Object.fromEntries(clock.formatToParts(new Date(at)).map(p=>[p.type,p.value]));
  return year+'-'+month+'-'+day+' '+hour+':'+minute;
 });
 if(!times.every(t=>t.startsWith(day+' ')))return;
 return 'CoinBoss 조회 기록 · 뉴욕 '+times[0]+' → '+times[1].slice(11)+' (장 마감 후) · 한국 '+
  b.slice(0,16).replace('T',' ')+' 재확인 · 동일 판본 '+first.count+'행 · 마지막 수록일 '+first.last+
  ' · 신규 행 없음 · 조회 시각은 발표 시각이 아님 · 순유입 미확정';
}
export const verifiedEtfReads=etfReadNote();

import {timestampDay} from './observation-status.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {GIW_B195_RECEIPTS} from '../market/phase15-giw-local-history.mjs';
import {FRED_LOCAL_SOURCES} from '../market/phase15-fred-local-history.mjs';
import {BTC_ETF_HISTORY_RECEIPT} from '../market/phase15-btc-etf-local-history.mjs';
import {NQ_YAHOO_SOURCE} from '../market/phase15-nq-yahoo-local-history.mjs';
import {FEARGREEDFLOW_POSTCLOSE} from '../market/phase15-nq-sentiment-local-history.mjs';

const files=new Map([
 ['giw-nasdaq-b195',GIW_B195_RECEIPTS.nasdaq],['giw-sox-b195',GIW_B195_RECEIPTS.sox],
 ['cnn-b188',FEARGREEDFLOW_POSTCLOSE.receipt],['btc-b147',BTC_ETF_HISTORY_RECEIPT],
 ['nq-b160',NQ_YAHOO_SOURCE.receipt],
 ...['dow','hy_spread'].map(id=>['fred-'+id+'-b194',FRED_LOCAL_SOURCES[id].additionalReceipts.find(r=>r.batch==='B194')])
]);

// Public edition metadata only. Never expose the file, digest or user rows.
const archiveLabels=new Map([
 ['nasdaq',['giw-nasdaq-b195','Nasdaq GIW COMP','거래일 일치 필요']],
 ['sox',['giw-sox-b195','Nasdaq GIW SOX','거래일 일치 필요']],
 ['dow',['fred-dow-b194','FRED DJIA','거래일 일치 필요']],
 ['hy_spread',['fred-hy_spread-b194','FRED BAMLH0A0HYM2','발표 시점 미확인']],
 ['nasdaq100_futures',['nq-b160',NQ_YAHOO_SOURCE.upstream+' 2차 보관본','공식 정산가·만기 교체 기준 미확인']],
 ['cnn_fear_greed',['cnn-b188','FearGreedFlow 2차 자료','부분 관측일 제외 · 공식 종가 미확인']],
 ['btc_etf',['btc-b147','CoinBoss','Farside 집계와 차이 · 공란을 0으로 대체하지 않음']]
]);
export function archiveEditionNote(id){
 const entry=archiveLabels.get(id);
 if(!entry)return '';
 const [key,source,limit]=entry;
 const r=files.get(key);
 return [source,r.first+'~'+(r.historyLast??r.last)+' 기준','보고 자료',
  (r.retrievedAt??r.retrievedOn).slice(0,10)+' 보관 · 발표일과 별도',limit].join(' · ');
}

// Called only after the 1.5 reader verifies the exact edition. Keep
// day-only receipts at their original precision.
export function fileReceipt(key,rows){
 const r=files.get(key);
 if(!r||rows.length!==(r.historyCount??r.count)||rows[0].date!==r.first||rows.at(-1).date!==(r.historyLast??r.last))return null;
 return r.retrievedAt??r.retrievedOn;
}

// Raw 1.5 receipts include UTC offsets, while projected rows use ISO Z.
// Compare instants after normalization. A day-only record has no clock.
export function receiptTime(at){
 if(validDay(at))return at;
 return timestampDay(at)?new Date(at).toISOString():null;
}

function latestReceipt(previous,at,date){
 const next=receiptTime(at);
 if(!next||next.slice(0,10)<date)return null;
 if(!previous)return next;
 // A date without a time must not move to the previous NY day because
 // another record on that UTC date happened before New York midnight.
 if(previous.slice(0,10)===next.slice(0,10)&&previous.length!==next.length)
  return next.slice(0,10);
 return previous>next?previous:next;
}

// A change needs both observations. The later receipt is the earliest
// supported availability of the pair, never a source publication date.
export function pairReceipt(a,b){
 if(!validDay(a?.date)||!validDay(b?.date)||a.date>=b.date)return null;
 let last;
 for(const r of [a,b]){
  last=latestReceipt(last,r.collectedAt,r.date);
  if(!last||r.state==='revision'||r.provisional)return null;
 }
 return last;
}

// The range vote covers every calendar day, including both endpoints.
export function policyReceipt(history,end){
 if(!(history?.receipts instanceof Map)||!validDay(end))return null;
 let last='';
 for(let i=0;i<=28;i++){
  const date=new Date(Date.parse(end)-i*86400000).toISOString().slice(0,10);
  last=latestReceipt(last,history.receipts.get(date),date);
  if(!last)return null;
 }
 return last;
}

const ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
export function marketDay(at){
 const time=receiptTime(at);
 return !time||validDay(time)?time:ny.format(new Date(time));
}

export function priorReceipt(row,origin){
 const day=marketDay(row.received);
 return row.status==='이전 발표일 미확인'&&row.published==null&&!row.uncertain&&
  !!day&&validDay(origin)&&day<origin;
}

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

// Called only after the 1.5 reader verifies the exact edition. Keep
// day-only receipts at their original precision.
export function fileReceipt(key,rows){
 const r=files.get(key);
 if(!r||rows.length!==(r.historyCount??r.count)||rows[0].date!==r.first||rows.at(-1).date!==(r.historyLast??r.last))return null;
 return r.retrievedAt??r.retrievedOn;
}

function utcDay(at){
 if(typeof at!=='string')return null;
 if(validDay(at))return at;
 if(!Number.isFinite(Date.parse(at))||new Date(at).toISOString()!==at)return null;
 return at.slice(0,10);
}

// A change needs both observations. The later receipt is the earliest
// supported availability of the pair, never a source publication date.
export function pairReceipt(a,b){
 if(!validDay(a?.date)||!validDay(b?.date)||a.date>=b.date)return null;
 for(const r of [a,b]){
  const day=utcDay(r.collectedAt);
  if(!day||day<r.date||r.state==='revision'||r.provisional)return null;
 }
 return [a.collectedAt,b.collectedAt].sort().at(-1);
}

// The range vote covers every calendar day, including both endpoints.
export function policyReceipt(history,end){
 if(!(history?.receipts instanceof Map)||!validDay(end))return null;
 let last='';
 for(let i=0;i<=28;i++){
  const date=new Date(Date.parse(end)-i*86400000).toISOString().slice(0,10);
  const at=history.receipts.get(date);
  if(!utcDay(at)||utcDay(at)<date)return null;
  if(at>last)last=at;
 }
 return last;
}

const ny=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/New_York'});
export function marketDay(at){
 const day=utcDay(at);
 return !day||day===at?day:ny.format(new Date(at));
}

export function priorReceipt(row,origin){
 const day=marketDay(row.received);
 return row.status==='이전 발표일 미확인'&&row.published==null&&!row.uncertain&&
  !!day&&validDay(origin)&&day<origin;
}

// B162: separate, source-specific native history audit. No original values in
// result; no source aliases, unit conversion, mixed series or formal decision.
import {farsideB174Disposition,btcTrailingUnconfirmedDates} from './phase15-btc-farside-audit.mjs';
import {validDay} from './phase15-model.mjs';
const spec=(id,label,source,unit,kind,url,edition)=>Object.freeze({id,label,source,unit,kind,url,edition,target:null,sourceDate:null,dateKind:'발표일 미확인'});
const fred=(id,symbol,source,unit,kind='reported-close')=>spec(id,symbol+' · 일별 '+(kind==='reported-spread'?'OAS':'종가'),source+' · '+symbol,unit,kind,'https://fred.stlouisfed.org/series/'+symbol,'B146');
export const LOCAL_HISTORY_SPECS=Object.freeze({
 'spdjia-b172':spec('dow','DJIA · S&P DJI USD Price Return','S&P DJI · DJIA USD Price Return (공식 종가)','지수 포인트','reported-close','https://www.spglobal.com/spdji/en/indices/equity/dow-jones-industrial-average/','B172'),
 'giw-nasdaq-b171':spec('nasdaq','COMP · GIW EOD 원시 정밀도','Nasdaq GIW · COMP EOD (원시 정밀도)','지수 포인트','reported-close','https://indexes.nasdaqomx.com/Index/History/COMP','B171'),
 'giw-nasdaq-b195':spec('nasdaq','COMP · GIW EOD 원시 정밀도','Nasdaq GIW · COMP EOD (원시 정밀도)','지수 포인트','reported-close','https://indexes.nasdaqomx.com/Index/History/COMP','B195'),
 'giw-sox-b171':spec('sox','SOX · GIW EOD 원시 정밀도','Nasdaq GIW · SOX EOD (원시 정밀도)','지수 포인트','reported-close','https://indexes.nasdaqomx.com/Index/History/SOX','B171'),
 'giw-sox-b195':spec('sox','SOX · GIW EOD 원시 정밀도','Nasdaq GIW · SOX EOD (원시 정밀도)','지수 포인트','reported-close','https://indexes.nasdaqomx.com/Index/History/SOX','B195'),
 'nasdaq-trader':spec('nasdaq','NASDAQ Composite · 일별 종가','Nasdaq Trader · Composite 종가','지수 포인트','reported-close','https://www.nasdaqtrader.com/dynamic/dailyfiles/daily2026.txt','B146'),
 'fred-nasdaq':fred('nasdaq','NASDAQCOM','Nasdaq, Inc. via FRED','지수 포인트'),
 'fred-dow':fred('dow','DJIA','S&P Dow Jones Indices LLC via FRED','지수 포인트'),
 'fred-dow-b194':Object.freeze({...fred('dow','DJIA','S&P Dow Jones Indices LLC via FRED','지수 포인트'),edition:'B194'}),
 'fred-sox':fred('sox','NASDAQSOX','Nasdaq, Inc. via FRED','지수 포인트'),
 'fred-hy_spread':fred('hy_spread','BAMLH0A0HYM2','Ice Data Indices, LLC via FRED','%','reported-spread'),
 'fred-hy_spread-b194':Object.freeze({...fred('hy_spread','BAMLH0A0HYM2','Ice Data Indices, LLC via FRED','%','reported-spread'),edition:'B194'}),
 'vix-pair':spec('vix','VIX · 두 보관 CSV 일치 종가','본인 보유 Cboe/FRED 형식 CSV 일치 종가','포인트','reported-close',null,'B125/B135'),
 'cnn-b151':spec('cnn_fear_greed','CNN 공포·탐욕 · Darthh 2차 일별 관측','Darthh · Fear and Greed 공개 2차 아카이브','포인트','reported-index','https://github.com/Darthh/fear-and-greed-index-data','B151'),
 'cnn-b152':spec('cnn_fear_greed','CNN 공포·탐욕 · Feargreedflow 마감 미확인 행 제외','Feargreedflow · 공개 2차 일별 집계','포인트','reported-index','https://feargreedflow.com/data','B152'),
 'cnn-b188':spec('cnn_fear_greed','CNN 공포·탐욕 · Feargreedflow 마감 미확인 행 제외','Feargreedflow · 공개 2차 일별 집계','포인트','reported-index','https://feargreedflow.com/data','B188'),
 'nq-b151':spec('nasdaq100_futures','NQ 근월물 Close · 월물/정산 기준 미확인','Trading-Commodity 공개 표 · 근월물 Close (보도)','지수 포인트','reported-close','https://trading-commodity.com/download/nq/','B151'),
 'nq-b160':spec('nasdaq100_futures','NQ=F 2차 일별 Close · 월물/정산 기준 미확인','Yahoo NQ=F · Chief-rich 2차 아카이브 제공 Close','지수 포인트','reported-close','https://github.com/Chief-rich/nasdaq100-data','B160'),
 'btc-b147':spec('btc_etf','US spot BTC ETF · 일별 순유입','CoinBoss 공개 API · US spot BTC ETF 순유입 집계','million_usd','reported-flow','https://www.coinboss.com/api-docs/reference/etf-flows','B147')
});
const PROOFS=new Set(['giw-sheet','exact-receipt','direct-api','paired-unverified','unverified']);
const fields=['id','label','source','unit','kind','target','sourceDate','dateKind','url'];
const detailLimit=30;
export function historyChunk(key,proof,rows){
 if(!Object.hasOwn(LOCAL_HISTORY_SPECS,key)||!PROOFS.has(proof)||!Array.isArray(rows))return null;
 // Copies only the data needed for transient comparison, no state or persistence.
 return {key,proof,rows:rows.map(r=>({date:r.date,value:r.value,source:r.source,sourceUrl:r.sourceUrl}))};
}
function sortedRows(rows){
 if(!Array.isArray(rows)||rows.length===0||rows.length>30000)return null;
 let prev='',map=new Map();
 for(const r of rows){
  if(!r||!validDay(r.date)||r.date<=prev||typeof r.value!=='number'||!Number.isFinite(r.value))return null;
  prev=r.date;map.set(r.date,r);
 }
 return map;
}
export function compareLocalHistory(tracker,chunks,auto=null){
 if(!Array.isArray(tracker)||!Array.isArray(chunks))throw Error('장기 자료 대조 형식');
 const groups=[],byId=new Map(),keys=new Set(),keyCounts=new Map();
 for(const c of chunks)if(c&&Object.hasOwn(LOCAL_HISTORY_SPECS,c.key)&&PROOFS.has(c.proof))keyCounts.set(c.key,(keyCounts.get(c.key)||0)+1);
 for(const f of tracker){if(!f||typeof f.id!=='string')continue;const a=byId.get(f.id)||[];a.push(f);byId.set(f.id,a);}
 // Only generated objects can carry account proof. The caller's chunks remain untrusted.
 const generated=new Set(auto?.chunks);
 for(const chunk of [...chunks,...generated]){
  const trusted=generated.has(chunk);
  if(!trusted&&(!chunk||!Object.hasOwn(LOCAL_HISTORY_SPECS,chunk.key)||keys.has(chunk.key)||!PROOFS.has(chunk.proof)))continue;
  keys.add(chunk.key);const s=trusted?chunk.spec:LOCAL_HISTORY_SPECS[chunk.key],m=sortedRows(chunk.rows);
  const held=auto?.heldFor(chunk.key,trusted?chunk.feed:null);
  const meta={key:chunk.key,...s,proof:chunk.proof,sourceRows:m?.size??0,first:m?chunk.rows[0].date:null,last:m?chunk.rows.at(-1).date:null,formalResult:null};
  const duplicate=keyCounts.get(chunk.key)>1;
  const eligible=!duplicate&&!!m&&!!s.url&&(trusted||(chunk.proof==='exact-receipt'||chunk.proof==='giw-sheet'&&['giw-nasdaq-b195','giw-sox-b195'].includes(chunk.key)||chunk.key==='btc-b147'&&chunk.proof==='direct-api')&&chunk.rows.every(r=>r.source===s.source&&r.sourceUrl===s.url));
  if(!eligible){groups.push({...meta,numericEligible:false,numericCompared:false,reason:duplicate?'동일 원천 경로 복수 판본 · 수치 대조 제외':!m?'관측 구조 확인 실패':chunk.proof==='paired-unverified'?'두 CSV의 일치 종가만 확인 · 고정 SHA/원천 판본 미확인': '원천/판본 미대조 · 수치 대조 제외'});continue;}
  const trackerRows=byId.get(s.id)||[],exact=new Map(),basisDates=new Set(),invalidDates=new Set();
  for(const f of trackerRows){
   if(!validDay(f.asOf))continue; // report-edition date is never an observation date
   if(!fields.every(k=>f[k]===s[k])){if(m.has(f.asOf))basisDates.add(f.asOf);continue;}
   if(!Array.isArray(f.values)||f.values.length!==1||!Number.isFinite(f.values[0])){invalidDates.add(f.asOf);continue;}
   const set=exact.get(f.asOf)||new Set();set.add(f.values[0]);exact.set(f.asOf,set);
  }
  let revisions=0;
  const trailingHeld=new Set(chunk.key==='btc-b147'?btcTrailingUnconfirmedDates(chunk.rows):[]);
  const counts={same:0,different:0,conflict:0,invalid:0,basisGap:0,localOnly:0,trackerOnly:0},exceptions=[];let sourceHeld=0;
  const push=(date,status)=>{if(exceptions.length<detailLimit)exceptions.push({date,status});};
  // Each date has one disposition per source. Exact duplicate facts are one
  // coordinate; contradictory same-basis values cannot be picked arbitrarily.
  for(const [date,row] of m){
   if(held?.has(date)){sourceHeld++;revisions++;push(date,'source-revision');continue;}
   // A known all-blank Farside coordinate in the exact B147 edition is
   // not a confirmed zero observation even if a tracker repeats the 0.
   if(chunk.key==='btc-b147'&&(trailingHeld.has(date)||chunk.proof==='exact-receipt'&&farsideB174Disposition(date)==='source-unconfirmed')){sourceHeld++;push(date,'source-unconfirmed');continue;}
   const v=exact.get(date);
   if(invalidDates.has(date)){counts.invalid++;push(date,'invalid');}
   else if(v?.size>1){counts.conflict++;push(date,'conflict');}
   else if(v?.size===1){if(v.has(row.value))counts.same++;else{counts.different++;push(date,'different');}}
   else if(basisDates.has(date)){counts.basisGap++;}else counts.localOnly++;
  }
  for(const date of new Set([...exact.keys(),...invalidDates]))if(!m.has(date)){
   // Exact Feargreedflow receipts intentionally exclude the provider's unsettled
   // final row from charts and native history. Do not mislabel it as missing.
   // A restored correction also applies to older editions that do not contain
   // the date. Keep it held rather than reporting an ordinary tracker-only gap.
   if(held?.has(date)){sourceHeld++;revisions++;push(date,'source-revision');}
   else if(chunk.proof==='exact-receipt'&&['cnn-b152','cnn-b188'].includes(chunk.key)&&date==='2026-12-28'){sourceHeld++;push(date,'source-unconfirmed');}
   else if(invalidDates.has(date)){counts.invalid++;push(date,'invalid');}
   else if(exact.get(date)?.size>1){counts.conflict++;push(date,'conflict');}
   else counts.trackerOnly++;
  }
  groups.push({...meta,numericEligible:true,numericCompared:counts.same+counts.different>0,trackerSameIdRows:trackerRows.length,exactTrackerDates:exact.size,counts,exceptions,sourceHeld,...(revisions?{revisions}:{}),exceptionTotal:counts.different+counts.conflict+counts.invalid+sourceHeld,reason:null});
 }
 return {groups,sourceGroups:groups.length,numericEligibleGroups:groups.filter(g=>g.numericEligible).length,numericComparedGroups:groups.filter(g=>g.numericCompared).length,formalResult:null,formalAccepted:0,merged:false};
}

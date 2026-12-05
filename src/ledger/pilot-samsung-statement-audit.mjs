import {convertSamsungExtractedRows} from './pilot-samsung-statement.mjs?v=20261205-r3';
import {CREDIT_TYPES,DEBIT_TYPES} from './pilot-brokerage-settlement.mjs';
const close=(a,b)=>Math.abs(a-b)<=1e-6;
const iso=s=>String(s).replace(/[/.]/g,'-');
export function auditSamsungStatement(rows){
 const trades=convertSamsungExtractedRows(rows);
 if(rows.some(r=>Object.hasOwn(r,'원화정산금액')))return auditExtended(trades,rows.length);
 let cashChecks=0,positionChecks=0,gaps=0,previous=null,lastDate='',lastSeq=0;
 const positions=new Map();
 for(let i=0;i<trades.length;i++){
  const e=trades[i],date=iso(e.date),seq=Number(e.sequence);
  const fail=m=>{throw Error('원본 '+e.page+'페이지 거래 '+(i+1)+'번째: '+m);};
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)fail('거래일 오류');
  if(date<lastDate||(date===lastDate&&seq<=lastSeq))fail('거래일 또는 번호 순서 오류');
  if(date===lastDate&&seq>lastSeq+1)gaps++;
  lastDate=date;lastSeq=seq;
  const isTrade=['BUY','SELL'].includes(e.type);
  const delta=isTrade?(e.type==='BUY'?-1:1)*e.settlementAmount:CREDIT_TYPES.includes(e.type)?e.amount:DEBIT_TYPES.includes(e.type)?-e.amount:null;
  if(delta===null||!Number.isFinite(delta))fail('검산 미지원 거래');
  if(previous!==null){if(!close(previous+delta,e.postCash))fail('연속 외화예수금 불일치');cashChecks++;}
  previous=e.postCash;
  if(isTrade){
   const prior=positions.get(e.symbol),change=e.type==='BUY'?e.qty:-e.qty;
   if(prior!==undefined){if(!close(prior+change,e.postQty))fail('연속 보유수량 불일치');positionChecks++;}
   else if(e.postQty-change< -1e-7)fail('거래 전 추정 수량 음수');
   positions.set(e.symbol,e.postQty);
  }
 }
 return {rowCount:trades.length,cashChecks,positionChecks,gaps,openingVerified:false};
}
// Strict allowlist: only known header labels and coarse coordinates,
// never account names, dates, quantities, amounts, filenames or passwords.
const labels=['거래일자','거래번호','거래명','종목명','거래수량','거래단가','잔고수량','펀드평가금액','통화코드','외화거래금액','외화정산금액','외화예수금액'];
export function samsungLayoutSummary(pages){
 return pages.map(p=>({page:p.page,width:Math.round(p.width),height:Math.round(p.height),items:p.items.length,headers:labels.flatMap(label=>{
  const item=p.items.find(i=>String(i.text).replace(/\s+/g,'')===label);
  return item?[{label,x:Math.round(1000*(item.x+item.width/2)/p.width),y:Math.round(1000*item.y/p.height)}]:[];
 })}));
}
export function formatSamsungAudit(a){
 return '원본 내부 검산: 외화예수금 '+a.cashChecks+'건 · 보유수량 '+a.positionChecks+'건 일치'+(Number.isInteger(a.krwChecks)?' · 원화 현금잔고 '+a.krwChecks+'건 일치':'')+(a.gaps?' · 거래번호 간격 '+a.gaps+'곳 확인 필요':'')+' · 최초 잔고 및 누락 여부는 별도 대조 필요';
}

function auditExtended(trades,rawCount){
 const cash=new Map(),positions=new Map();let cashChecks=0,krwChecks=0,positionChecks=0,gaps=0,lastDate='',lastSeq=0,lastRef=0;
 for(const e of trades){
  const date=iso(e.date),seq=Number(e.sequence),ref=Number(e.reference.split(':')[0]);
  const fail=m=>{throw Error('원본 '+e.page+'페이지 거래번호 '+ref+': '+m);};
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||date<lastDate||(date===lastDate&&seq<=lastSeq))fail('거래일 또는 번호 순서 오류');
  if(date===lastDate&&ref>lastRef+1)gaps++;
  lastDate=date;lastSeq=seq;lastRef=ref;
  const stock=['BUY','SELL'].includes(e.type);
  const verify=(cur,delta,post)=>{
   if(!Number.isFinite(delta)||!Number.isFinite(post))fail('현금 필드 오류');
   if(cash.has(cur)){if(!close(cash.get(cur)+delta,post))fail('연속 '+cur+' 현금잔고 불일치');if(cur==='USD')cashChecks++;else krwChecks++;}
   cash.set(cur,post);
  };
  if(e.type==='FX'){verify(e.currency,-e.amount,e.postCash);verify(e.toCurrency,e.toAmount,e.toPostCash);}
  else verify(e.currency,stock?(e.type==='BUY'?-1:1)*e.settlementAmount:CREDIT_TYPES.includes(e.type)?e.amount:DEBIT_TYPES.includes(e.type)?-e.amount:NaN,e.postCash);
  if(stock){
   const delta=(e.type==='BUY'?1:-1)*e.qty;
   if(positions.has(e.symbol)){if(!close(positions.get(e.symbol)+delta,e.postQty))fail('연속 보유수량 불일치');positionChecks++;}
   else if(e.postQty-delta< -1e-7)fail('거래 전 추정 수량 음수');
   positions.set(e.symbol,e.postQty);
  }
 }
 return {rowCount:trades.length,rawCount,cashChecks,krwChecks,positionChecks,gaps,openingVerified:false};
}

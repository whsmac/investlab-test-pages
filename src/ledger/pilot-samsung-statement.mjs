// Samsung account-statement semantic adapter, based on the observed printed
// column labels. Input is extracted rows, NOT a native PDF or broker CSV export.
// No account identifiers, original documents or real transaction fixtures.
const text=v=>String(v??'').trim();
const compact=v=>text(v).replace(/\s+/g,'');
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
export const SAMSUNG_FIELDS=Object.freeze(['거래일자','거래번호','거래명','종목명','거래수량','거래단가','잔고수량','통화코드','외화거래금액','외화정산금액','외화예수금액','원본페이지']);
export const SAMSUNG_EXTRACTED_CSV='\uFEFF'+SAMSUNG_FIELDS.join(',')+'\r\n';
const aliases=Object.freeze({
 'ProSharesQQQ3배ETF':'TQQQ',
 'Direxion미국반도체3XETF':'SOXL',
 'ProShares미국반도체2XETF':'USD',
 'ProShares울트라비트코인ETF':'BITU'
});
const cashTypes=Object.freeze({'외화입금연계':'LINK_IN','외화출금연계':'LINK_OUT','배당금입금':'DIVIDEND','세금출금(해외)':'TAX'});
function n(v,label,{positive=false}={}){
 const s=text(v);
 if(!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))throw Error(label+' 숫자 누락 또는 형식 오류');
 const x=Number(s.replace(/,/g,''));
 if(!Number.isFinite(x)||Math.abs(x)>Number.MAX_SAFE_INTEGER||(positive&&x<=0))throw Error(label+' 숫자 범위 오류');
 return x;
}
export function isSamsungExtractedRows(rows){
 return Array.isArray(rows)&&rows.length>0&&SAMSUNG_FIELDS.every(k=>has(rows[0],k));
}
export function samsungSymbol(name){
 const k=compact(name).replace(/^USD(?=ProShares|Direxion)/,'');
 if(!has(aliases,k))throw Error('미등록 종목명: '+text(name)+' · 티커 확인 필요');
 return aliases[k];
}
export function convertSamsungExtractedRows(rows){
 if(!isSamsungExtractedRows(rows)||rows.length>10000)throw Error('삼성증권 추출 표의 열 제목을 확인하세요.');
 return rows.map((r,i)=>{
  try{
   if(!SAMSUNG_FIELDS.every(k=>has(r,k)))throw Error('필수 원본 항목 누락');
   const ref=text(r['거래번호']),trade=compact(r['거래명']);
   if(!/^[1-9]\d*$/.test(ref)||!Number.isSafeInteger(Number(ref)))throw Error('거래번호 오류');
   const currency=text(r['통화코드']).toUpperCase();
   if(currency!=='USD')throw Error('현재 삼성증권 서식은 USD 거래만 검증 대상입니다.');
   const match=/^미국\((?:NASDAQ|NYSE)\)주식(매수|매도)$/.exec(trade);
   const type=match?(match[1]==='매수'?'BUY':'SELL'):(has(cashTypes,trade)?cashTypes[trade]:null);
   if(!type)throw Error('미지원 거래명: '+trade);
   const gross=n(r['외화거래금액'],'외화거래금액',{positive:true}),net=n(r['외화정산금액'],'외화정산금액',{positive:true});
   const base={reference:ref,sequence:ref,date:text(r['거래일자']),type,currency,postCash:n(r['외화예수금액'],'외화예수금액'),page:text(r['원본페이지']),commissionUsd:''};
   if(match){
    const qty=n(r['거래수량'],'거래수량',{positive:true}),price=n(r['거래단가'],'거래단가',{positive:true}),postQty=n(r['잔고수량'],'잔고수량');
    if(postQty<0)throw Error('잔고수량 음수');
    // Printed unit price may be rounded; do not manufacture the cash amount.
    if(Math.abs(qty*price-gross)>Math.max(.02,qty*.005+1e-8))throw Error('체결단가·수량과 외화거래금액 불일치');
    if((type==='BUY'&&net+1e-8<gross)||(type==='SELL'&&net-1e-8>gross))throw Error('정산 방향 불일치 · 원본 확인');
    return {...base,symbol:samsungSymbol(r['종목명']),qty,price,settlementAmount:net,postQty};
   }
   // Observed linked USD movement, dividend and tax are single cash legs.
   // Do not interpret the printed exchange-rate-like unit price as a new FX.
   if(Math.abs(gross-net)>1e-8)throw Error('현금거래의 외화거래금액과 정산금액 불일치');
   return {...base,amount:net};
  }catch(e){throw Error('삼성증권 '+(i+1)+'번째 거래: '+e.message);}
 });
}

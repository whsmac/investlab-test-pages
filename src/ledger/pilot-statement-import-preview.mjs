// B-1: pure local preview, never produces ledger IDs or writes storage.
export const headers=["date","type","symbol","qty","price","currency","amount","toCurrency","toAmount","commissionUsd","settlementAmount","postQty","postCashUsd","postCashKrw","page","seq","note"];
export function parseCsv(text){
 if(typeof text!=='string'||text.length>2000000)throw Error('CSV 크기는 2MB 이하여야 합니다.');
 text=text.replace(/^\uFEFF/,'');const rows=[];let row=[],field='',quoted=false,closed=false;
 const push=()=>{row.push(field);field='';closed=false;};
 const end=()=>{push();if(row.some(v=>v.trim()!==''))rows.push(row);row=[];if(rows.length>5001)throw Error('최대 5,000건까지 미리보기 가능합니다.');};
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
 if(c===','){push();continue;}if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;end();continue;}
 if(closed)throw Error('닫힌 따옴표 다음에 잘못된 문자가 있습니다.');
 if(c==='"'){if(field!=='')throw Error('CSV 따옴표 형식 오류');quoted=true;}else field+=c;}
 if(quoted)throw Error('닫히지 않은 CSV 따옴표');if(row.length||field||closed)end();return rows;
}
export function normalizeStatementCsv(text,accountId){
 if(typeof accountId!=='string'||!accountId.trim())throw Error('대상 계좌를 선택하세요.');
 const rows=parseCsv(text),head=rows.shift();if(!head||head.length!==headers.length||head.some((v,i)=>v.trim()!==headers[i]))throw Error('공통 CSV 양식의 열 이름과 순서를 확인하세요.');
 if(!rows.length)throw Error('거래 자료가 없습니다.');
 const stockTypes=['BUY','SELL'],credit=['DEPOSIT','DIVIDEND','LINK_IN','TAX_REFUND','FEE_CREDIT','FX_ADJUST'],debit=['WITHDRAW','LINK_OUT','TAX'];
 return rows.map((cells,i)=>{
 try{
 if(cells.length!==headers.length)throw Error('열 개수가 올바르지 않습니다.');
 const x=Object.fromEntries(headers.map((k,j)=>[k,cells[j].trim()]));
 const number=(k,{required=false,positive=false,signed=false,integer=false}={})=>{
 const s=x[k];if(!s){if(required)throw Error(k+' 값이 필요합니다.');return null;}
 if(!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))throw Error(k+' 숫자 형식 오류');
 const n=Number(s.replace(/,/g,''));if(!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER||(!signed&&n<0)||(positive&&n<=0)||(integer&&!Number.isSafeInteger(n)))throw Error(k+' 범위 오류');return n;
 };
 const date=x.date,type=x.type.toUpperCase(),currency=x.currency.toUpperCase(),symbol=x.symbol.toUpperCase(),toCurrency=x.toCurrency.toUpperCase();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)throw Error('거래일 오류');
 if(!['USD','KRW'].includes(currency))throw Error('통화 오류');
 if(![...stockTypes,...credit,...debit,'FX'].includes(type))throw Error('지원하지 않는 거래 유형 (초기 보유는 별도 입력)');
 const stock=stockTypes.includes(type),fx=type==='FX';
 const qty=number('qty',{required:stock,positive:true}),price=number('price',{required:stock,positive:true}),amount=number('amount',{required:!stock,positive:true}),toAmount=number('toAmount',{required:fx,positive:true});
 const commissionUsd=number('commissionUsd'),settlementAmount=number('settlementAmount',{required:stock,positive:true}),postQty=number('postQty'),usd=number('postCashUsd',{signed:true}),krw=number('postCashKrw',{signed:true}),page=number('page',{positive:true,integer:true}),seq=number('seq',{positive:true,integer:true});
 if(stock&&(currency!=='USD'||!/^[A-Z][A-Z0-9.-]{0,15}$/.test(symbol)||amount!==null))throw Error('USD 주식 거래의 종목·금액을 확인하세요.');
 if(!stock&&(qty!==null||price!==null||symbol||commissionUsd!==null||settlementAmount!==null||postQty!==null))throw Error('현금 거래에 주식 거래 항목이 포함되어 있습니다.');
 if(fx&&(!['USD','KRW'].includes(toCurrency)||currency===toCurrency))throw Error('환전 통화 오류');
 if(!fx&&(toCurrency||toAmount!==null))throw Error('환전 항목이 포함되어 있습니다.');
 if((page===null)!==(seq===null))throw Error('원본 페이지·순번을 함께 입력하세요.');
 if(x.note.length>200)throw Error('메모는 200자 이하입니다.');
 const postCash={};if(usd!==null)postCash.USD=usd;if(krw!==null)postCash.KRW=krw;
 const expected=fx?[currency,toCurrency]:[currency];const proofComplete=page!==null&&seq!==null&&(!stock||postQty!==null)&&Object.keys(postCash).length===expected.length&&expected.every(k=>Object.hasOwn(postCash,k));
 const warnings=[];if(!proofComplete)warnings.push('원본 잔고·페이지·순번 검증자료 미완성');
 if(stock&&commissionUsd!==null&&Math.abs(settlementAmount-(qty*price+(type==='SELL'?-1:1)*commissionUsd))>0.011)warnings.push('체결금액·수수료·정산금액 차이 확인');
 return {row:i+2,ok:true,record:{accountId,date,type,symbol,qty:qty??0,price:price??0,currency,amount:amount??0,toCurrency:fx?toCurrency:null,toAmount:toAmount??0,commissionUsd,settlementAmount,postQty,postCash,page,seq,note:x.note},warnings};
 }catch(e){return {row:i+2,ok:false,error:e.message};}
 });
}

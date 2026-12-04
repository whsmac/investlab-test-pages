// B-2 Samsung Securities account statement adapter. Coordinate input: A4 landscape, top-left word coordinates in PDF points. No raw documents, account IDs or credentials.
const aliases={"usd테슬라":"TSLA","usddirexion테슬라2xetf":"TSLL","usdproshares울트라비트코인etf":"BITU","usdprosharesqqq2배etf":"QLD","usdprosharesqqq3배etf":"TQQQ","usd팔란티어테크놀로지스":"PLTR","usdproshares미국반도체2xetf":"USD","usddirexion미국반도체3xetf":"SOXL"};
export function statementRowsFromWords(pages,period){
 if(!Array.isArray(pages)||!pages.length||pages.length>200)throw Error('PDF 페이지 수 오류');
 const [start,end]=[period?.start,period?.end];
 if(!/^\d{4}-\d{2}-\d{2}$/.test(start)||!/^\d{4}-\d{2}-\d{2}$/.test(end)||start>end||start.slice(0,4)!==end.slice(0,4))throw Error('조회기간은 단일 연도로 확인되어야 합니다.');
 const year=start.slice(0,4),out=[];
 for(let pi=0;pi<pages.length;pi++){
 const words=pages[pi];if(!Array.isArray(words))throw Error('페이지 텍스트 오류');
 const header=words.find(w=>w.text==='거래수량'&&w.x>=165&&w.x<=185);
 if(!header||!words.some(w=>w.text==='외화정산금액'&&w.x>=630&&w.x<=650))throw Error('지원하지 않는 계좌거래내역 표 양식: '+(pi+1)+'페이지');
 const first=header.y+43.2;
 const cell=(y,x1,x2,lo,hi)=>words.filter(w=>w.x>=x1&&w.x<x2&&w.y>=y+lo&&w.y<y+hi).sort((a,b)=>Math.round(a.y*10)-Math.round(b.y*10)||a.x-b.x).map(w=>w.text).join('').replace(/\s/g,'');
 for(let k=0;k<14;k++){
 const y=first+k*36.28,dateText=cell(y,30,66,1,7),nameTop=cell(y,70,167,-8,5);
 if(!dateText.startsWith('/')&&!/^\d{4}\//.test(dateText)){
 if(/주식매|외화|배당금|세금출금|이체입금|이용료입금/.test(nameTop))throw Error('거래일 추출 실패: '+(pi+1)+'페이지 '+(k+1)+'행');
 continue;
 }
 const m=dateText.match(/^(?:(\d{4}))?\/(\d{2})\/(\d{2})$/);
 if(!m)throw Error('거래일 판독 실패: '+(pi+1)+'페이지 '+(k+1)+'행');
 const date=(m[1]||year)+'-'+m[2]+'-'+m[3];
 if(date<start||date>end)throw Error('조회기간을 벗어난 거래일');
 let type=nameTop,name=cell(y,70,167,5,24);
 if(type.endsWith('주식매')&&/^[수도]/.test(name)){type+=name[0];name=name.slice(1);}
 const seq=cell(y,30,66,9,15);
 if(!/^\d+$/.test(seq)||Number(seq)<1)throw Error('거래번호 판독 실패');
 const n=(x1,x2,lower=false)=>{
 const s=cell(y,x1,x2,lower?9:-3,lower?15:3).replace(/,/g,'');
 if(!/^-?\d+(?:\.\d+)?$/.test(s))throw Error('숫자 열 판독 실패: '+(pi+1)+'페이지 '+(k+1)+'행');
 return Number(s);
 };
 const currency=cell(y,570,634,-3,3);
 if(currency!==''&&currency!=='USD')throw Error('지원하지 않는 통화');
 out.push({date,type,name,currency:currency||'KRW',sourceSeq:Number(seq),page:pi+1,row:k+1,qty:n(170,220),price:n(170,220,true),krwAmount:n(230,287,true),krwTax:n(300,344),krwCash:n(348,415),postQty:n(348,415,true),gross:n(570,634,true),settlement:n(637,700),usdCash:n(637,700,true)});
 }
 }
 if(!out.length)throw Error('거래 행이 없습니다.');
 const ids=new Set();let prev='';
 for(const r of out){const id=r.date+':'+r.sourceSeq;if(ids.has(id)||r.date<prev)throw Error('거래 순서 또는 거래번호 중복');ids.add(id);prev=r.date;}
 return out;
}
export function samsungRowsToCsv(rows,customAliases={}){
 const heads=['date','type','symbol','qty','price','currency','amount','toCurrency','toAmount','commissionUsd','settlementAmount','postQty','postCashUsd','postCashKrw','page','seq','note'];
 const map={...aliases,...customAliases};
 const result=[];
 const number=v=>{if(typeof v!=='number'||!Number.isFinite(v))throw Error('원본 숫자 필드 오류');return v;};
 const quote=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
 for(const r of rows){
 const base={date:r.date,page:r.page,seq:r.row*2-1,note:'삼성증권 '+r.type+' 거래번호 '+r.sourceSeq};
 const add=o=>result.push({...base,...o});
 const usd=r.currency==='USD';
 const stock=/^미국\((NASDAQ|NYSE)\)주식매[수도]$/.test(r.type);
 if(stock){
 if(!usd)throw Error('USD 주식거래만 지원합니다.');
 const symbol=map[r.name.replace(/\s/g,'').toLowerCase()];
 if(!symbol)throw Error('종목코드 확인이 필요한 거래: '+r.page+'페이지 '+r.row+'행');
 const type=r.type.endsWith('수')?'BUY':'SELL';
 const fee=type==='BUY'?number(r.settlement)-number(r.gross):number(r.gross)-number(r.settlement);
 if(fee < -0.005)throw Error('정산금액 방향 오류');
 // Gross and execution price may differ because printed average price is rounded.
 // Preserve actual settlement and gross; only populate commission if it reconciles.
 const commission=Math.abs(r.gross-r.qty*r.price)<=0.009?Math.max(0,Math.round(fee*100)/100):'';
 add({type,symbol,qty:r.qty,price:r.price,currency:'USD',commissionUsd:commission,settlementAmount:r.settlement,postQty:r.postQty,postCashUsd:r.usdCash,note:base.note+' / 외화거래금액 '+r.gross});
 }else if(r.type==='외화매도'){
 if(!usd||r.settlement<=0||r.krwAmount<=0||r.krwTax!==0)throw Error('환전 원본 필드 오류');
 add({type:'FX',currency:'USD',amount:r.settlement,toCurrency:'KRW',toAmount:r.krwAmount,postCashUsd:r.usdCash,postCashKrw:r.krwCash});
 }else{
 const types={'배당금입금':'DIVIDEND','세금출금(해외)':'TAX','외화입금연계':'LINK_IN','외화출금연계':'LINK_OUT','외화이체출금':'LINK_OUT','외화배당세금환급':'TAX_REFUND','이용료입금':'FEE_CREDIT','이체입금':'DEPOSIT'};
 const type=types[r.type];if(!type)throw Error('지원하지 않는 거래 유형: '+r.page+'페이지 '+r.row+'행');
 const amount=usd?r.settlement:r.krwAmount;
 if(amount<=0)throw Error('현금거래 금액 오류');
 add({type,currency:r.currency,amount,...(usd?{postCashUsd:r.usdCash}:{postCashKrw:r.krwCash})});
 if(usd&&r.krwTax>0){
 if(!['이용료입금','배당금입금'].includes(r.type))throw Error('혼합통화 세금거래 확인 필요');
 add({seq:r.row*2,type:'TAX',currency:'KRW',amount:r.krwTax,postCashKrw:r.krwCash,note:base.note+' / 원화 제세금'});
 }
 }
 }
 return heads.join(',')+'\n'+result.map(r=>heads.map(h=>quote(r[h])).join(',')).join('\n');
}

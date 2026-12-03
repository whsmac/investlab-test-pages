import {previewStatementAppend} from './pilot-statement-append.mjs';
import {CREDIT_TYPES,DEBIT_TYPES} from './pilot-brokerage-settlement.mjs';

export const BROKERS=Object.freeze({samsung:'삼성증권',hana:'외환하나',custom:'기타 증권사'});
const TYPES=new Set(['BUY','SELL','FX',...CREDIT_TYPES,...DEBIT_TYPES]);
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const clean=v=>String(v??'').trim();
const requireText=(v,label)=>{const s=clean(v);if(!s||s.length>150)throw Error(label+' 누락 또는 길이 오류');return s;};
function number(v,label,{positive=false,nonnegative=false,integer=false}={}){
 const s=clean(v);
 if(!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))throw Error(label+' 숫자 형식 오류');
 const n=Number(s.replace(/,/g,''));
 if(!Number.isFinite(n)||Math.abs(n)>Number.MAX_SAFE_INTEGER||(positive&&n<=0)||(nonnegative&&n<0)||(integer&&!Number.isSafeInteger(n)))throw Error(label+' 숫자 범위 오류');
 return n;
}
function date(v){
 const s=clean(v),m=/^(\d{4})([-./]?)(\d{2})\2(\d{2})$/.exec(s);
 if(!m)throw Error('거래일 형식 오류');
 const iso=m[1]+'-'+m[3]+'-'+m[4];
 if(!Number.isFinite(Date.parse(iso))||new Date(iso).toISOString().slice(0,10)!==iso)throw Error('존재하지 않는 거래일');
 return iso;
}
function currency(v){const s=clean(v).toUpperCase();if(!['KRW','USD'].includes(s))throw Error('지원하지 않는 통화');return s;}

/** RFC4180-style CSV: quoted fields, escaped quotes, CRLF, BOM.
 * Text must already be decoded as UTF-8; reject replacement characters.
 * No network, file writes, formula evaluation or guessing of source columns.
 */
export function parseStatementCsv(text){
 if(typeof text!=='string'||text.length>8_000_000||text.includes('\uFFFD')||text.includes('\0'))throw Error('CSV 인코딩 또는 크기 오류');
 text=text.replace(/^\uFEFF/,'');
 let record=[],field='',quoted=false,closed=false,records=[];
 const pushField=()=>{record.push(field);field='';closed=false;};
 const pushRow=()=>{pushField();if(record.some(v=>v!==''))records.push(record);record=[];if(records.length>10001)throw Error('최대 10,000행까지 지원');};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){
   if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}
   else field+=c;
  }else if(c===','){pushField();}
  else if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();}
  else if(closed)throw Error('CSV 따옴표 뒤 형식 오류');
  else if(c==='"'){if(field!=='')throw Error('CSV 따옴표 형식 오류');quoted=true;}
  else field+=c;
 }
 if(quoted)throw Error('CSV 따옴표가 닫히지 않았습니다.');
 if(field!==''||record.length||closed)pushRow();
 if(records.length<2)throw Error('CSV 제목 또는 거래 행 없음');
 const headers=records.shift().map(clean);
 if(headers.some(h=>!h)||new Set(headers).size!==headers.length||headers.length>100)throw Error('열 제목 누락·중복 또는 초과');
 return records.map((r,i)=>{if(r.length!==headers.length)throw Error((i+2)+'행 열 개수 불일치');return Object.fromEntries(headers.map((h,j)=>[h,r[j]]));});
}

/** Explicit schema mapping. Source rows must contain a stable per-day source
 * transaction identifier and a stable chronological per-day order, not page numbers.
 * Caller must verify the document account against the selected account.
 * FX is accepted only as a single row with both cash legs and both balances.
 */
export function normalizeStatementRows(rows,{broker,accountId,columns,typeMap,accountVerified=false}={}){
 if(!has(BROKERS,broker))throw Error('지원하지 않는 증권사');
 if(accountVerified!==true)throw Error('원본 문서와 등록 계좌 일치 여부를 확인하세요.');
 requireText(accountId,'계좌 ID');
 if(!Array.isArray(rows)||!rows.length||rows.length>10000||!columns||!typeMap)throw Error('변환 자료 또는 열 매핑 오류');
 const mandatory=['reference','sequence','date','type','currency','postCash','page'];
 for(const k of mandatory)requireText(columns[k],k+' 열 매핑');
 if(new Set(Object.values(columns)).size!==Object.values(columns).length)throw Error('동일 열 중복 매핑');
 const entries=[],seen=new Set(),order=new Set();
 for(let i=0;i<rows.length;i++){
  try{
   const row=rows[i];
   if(!row||typeof row!=='object'||Array.isArray(row))throw Error('행 형식 오류');
   const get=k=>{const col=columns[k];if(typeof col!=='string'||!has(row,col))throw Error(k+' 원본 열 누락');return row[col];};
   const ref=requireText(get('reference'),'거래번호'),d=date(get('date')),rawType=requireText(get('type'),'거래유형');
   const type=has(typeMap,rawType)?typeMap[rawType]:null;
   if(!TYPES.has(type))throw Error('미지원 거래유형: '+rawType);
   const cur=currency(get('currency')),seq=number(get('sequence'),'거래 순서',{positive:true,integer:true}),page=number(get('page'),'원본 페이지',{positive:true,integer:true});
   const id='stmt2:'+JSON.stringify([broker,accountId,d,ref]);
   if(seen.has(id)||order.has(d+'|'+seq))throw Error('거래번호 또는 일자별 순서 중복');
   seen.add(id);order.add(d+'|'+seq);
   const e={id,accountId,date:d,created:seq,type,currency:cur,brokerage:{format:'STATEMENT_V1',broker,reference:ref,page,seq,postCash:{[cur]:number(get('postCash'),'거래 후 현금잔고')}}};
   if(type==='BUY'||type==='SELL'){
    if(cur!=='USD')throw Error('현재 원장은 USD 주식 거래만 지원');
    const symbol=requireText(get('symbol'),'종목코드').toUpperCase();
    if(!/^[A-Z][A-Z0-9.-]{0,15}$/.test(symbol))throw Error('종목코드 형식 오류');
    e.symbol=symbol;e.qty=number(get('qty'),'수량',{positive:true});e.price=number(get('price'),'체결단가',{positive:true});
    e.settlementAmount=number(get('settlementAmount'),'실제 정산액',{positive:true});
    e.brokerage.postQty=number(get('postQty'),'거래 후 수량',{nonnegative:true});
    if(columns.commissionUsd&&clean(get('commissionUsd'))!=='')e.commissionUsd=number(get('commissionUsd'),'수수료',{nonnegative:true});
   }else{
    e.amount=number(get('amount'),'거래금액',{positive:true});
    if(type==='FX'){
     e.toCurrency=currency(get('toCurrency'));
     if(e.toCurrency===cur)throw Error('환전 통화가 같습니다.');
     e.toAmount=number(get('toAmount'),'환전 수령액',{positive:true});
     e.brokerage.postCash[e.toCurrency]=number(get('toPostCash'),'수령 통화 잔고');
    }
   }
   entries.push(e);
  }catch(error){throw Error((i+1)+'번째 거래: '+error.message);}
 }
 return entries.sort((a,b)=>a.date.localeCompare(b.date)||a.created-b.created);
}

export function previewStatementCsv(ledger,text,options){
 return previewStatementAppend(ledger,{accountId:options?.accountId,entries:normalizeStatementRows(parseStatementCsv(text),options)});
}

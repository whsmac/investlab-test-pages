// Review-only adapter for the observed clipped A4 landscape Samsung statement.
// Inputs are PDF.js text items (baseline coordinates). Never transmit source bytes.
export function extractSamsungClippedLayout(pages){
 if(!Array.isArray(pages)||!pages.length||pages.length>100)throw Error('PDF 페이지 정보 오류');
 const compact=s=>String(s??'').replace(/\s/g,'');
 const prepared=pages.map((p,i)=>{
  if(p.page!==i+1||Math.abs(p.width-842)>2||Math.abs(p.height-595)>2||!Array.isArray(p.items))throw Error('지원하지 않는 삼성증권 PDF 페이지 크기/순서');
  return p.items.map(w=>{if(![w.x,w.y,w.height].every(Number.isFinite)||typeof w.text!=='string')throw Error('원본 좌표 오류');return {...w,y:w.y-.9*w.height};});
 });
 const cell=(w,y,x1,x2,lo,hi)=>w.filter(x=>x.x>=x1&&x.x<x2&&x.y>=y+lo&&x.y<y+hi).sort((a,b)=>Math.round(a.y*10)-Math.round(b.y*10)||a.x-b.x).map(x=>compact(x.text)).join('');
 const first=prepared[0],label=first.find(w=>compact(w.text)==='조회일자'&&w.x>=450&&w.x<500);
 if(!label)throw Error('조회기간 머리글 미인식');
 const period=cell(first,label.y,530,705,-3,3).match(/^(\d{4}-\d{2}-\d{2})~(\d{4}-\d{2}-\d{2})$/);
 const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 if(!period||!validDate(period[1])||!validDate(period[2])||period[1]>period[2]||period[1].slice(0,4)!==period[2].slice(0,4))throw Error('잘린 거래일은 원본의 단일 연도 조회기간이 필요합니다.');
 const year=period[1].slice(0,4),rows=[],counts=[],keys=new Set();
 let previousDate='',previousSeq=0;
 for(let pi=0;pi<prepared.length;pi++){
  const w=prepared[pi],fail=m=>{throw Error('PDF '+(pi+1)+'페이지: '+m);};
  const head=w.find(x=>compact(x.text)==='거래수량'&&x.x>=165&&x.x<=185);
  if(!head||!w.some(x=>compact(x.text)==='외화정산금액'&&x.x>=630&&x.x<=650))fail('정해진 표 열 머리글 미인식');
  const footer=cell(w,563,390,460,-6,14);
  if(footer!==(pi+1)+'/'+prepared.length)fail('페이지 번호 또는 누락 확인 필요');
  const firstY=head.y+43.2;let count=0,blank=false;
  const number=s=>/^-?\d+(?:\.\d+)?$/.test(s.replace(/,/g,''))&&Number.isFinite(Number(s.replace(/,/g,'')));
  for(let k=0;k<14;k++){
   const y=firstY+k*36.28;
   const rawDate=cell(w,y,0,66,1,7),top=cell(w,y,70,167,-8,5);
   const m=rawDate.match(/^(?:(\d{4}))?\/(\d{2})\/(\d{2})$/);
   if(!m){
    if(/주식매|외화|배당금|세금출금|이체입금|이용료입금/.test(top)||/^\d{1,4}[/-]/.test(rawDate))fail((k+1)+'행 거래일 미인식');
    blank=true;continue;
   }
   if(blank)fail('거래표 중간에 빈 행 존재');
   const date=(m[1]||year)+'-'+m[2]+'-'+m[3];
   if(!validDate(date)||date<period[1]||date>period[2])fail('조회기간 또는 거래일 오류');
   const seq=cell(w,y,0,66,9,15);
   if(!/^[1-9]\d*$/.test(seq)||!Number.isSafeInteger(Number(seq))||keys.has(date+'|'+seq)||date<previousDate||(date===previousDate&&Number(seq)<=previousSeq))fail('거래번호 또는 순서 오류');
   previousDate=date;previousSeq=Number(seq);keys.add(date+'|'+seq);
   let trade=top,name=cell(w,y,70,167,5,24);
   if(trade.endsWith('주식매')&&/^[수도]/.test(name)){trade+=name[0];name=name.slice(1);}
   if(!trade)fail('거래명 누락');
   const n=(x1,x2,lower=false)=>{
    const s=cell(w,y,x1,x2,lower?9:-3,lower?15:3);
    if(!number(s))fail((k+1)+'행 숫자 열 판독 실패');
    return s.replace(/,/g,'');
   };
   const currency=cell(w,y,570,634,-3,3);
   if(currency!==''&&currency!=='USD')fail('지원하지 않는 통화');
   const qty=n(170,220),price=n(170,220,true),krwAmount=n(230,287,true),krwTax=n(300,344),krwCash=n(348,415),postQty=n(348,415,true),gross=n(570,634,true),net=n(637,700),usdCash=n(637,700,true);
   if(!currency&&(Number(gross)!==0||Number(net)!==0))fail('통화 누락');
   rows.push({'거래일자':date,'거래번호':seq,'거래명':trade,'종목명':name,'거래수량':qty,'거래단가':price,'잔고수량':postQty,'통화코드':currency||'KRW','외화거래금액':gross,'외화정산금액':net,'외화예수금액':usdCash,'원본페이지':String(pi+1),'원화정산금액':krwAmount,'원화제세금':krwTax,'원화현금잔액':krwCash});
   count++;
  }
  if(!count)fail('거래 행 없음');
  // Full intermediate pages have the observed fixed capacity.
  if(pi<prepared.length-1&&count!==(pi===0?10:13))fail('중간 페이지 거래 행 누락 의심');
  counts.push(count);
 }
 return {rows,counts,period:{start:period[1],end:period[2]}};
}

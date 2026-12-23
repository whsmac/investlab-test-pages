// Additional display boundary for historical account views, not a forecast availability check.
function day(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN
 const ms=Date.parse(value+'T00:00:00Z')
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value?ms/86400000:NaN
}
export function historicalInputs({data,prices,fx,fxDate,asOf}){
 const cutoff=day(asOf)
 if(!Number.isFinite(cutoff))throw Error('과거 평가 기준일 오류')
 const within=d=>{const lag=cutoff-day(d);return lag>=0&&lag<=7}
 const quotes=new Map()
 for(const [symbol,q] of prices){
  if(q?.kind==='historical_close'&&within(q.date)&&q.currency==='USD'&&Number.isFinite(q.close)&&q.close>0&&
     (q.ticker===undefined||q.ticker===symbol))quotes.set(symbol,q)
 }
 const validFx=within(fxDate)&&Number.isFinite(fx)&&fx>0
 return {data:{...data,entries:data.entries.filter(e=>day(e.date)<=cutoff)},prices:quotes,
  fx:validFx?fx:null,fxDate:validFx?fxDate:''}
}
export function holdingReturnPct(complete,profit,cost){
 if(complete!==true||!Number.isFinite(profit)||!Number.isFinite(cost)||cost<=0)return null
 const result=profit/cost*100
 return Number.isFinite(result)?result:null
}

// Strict local spreadsheet extract. Keep only the four totals after parsing.
export function positionTotals(text,asOf,expectedTotal=''){
 if(!Number.isFinite(day(asOf)))throw Error('먼저 전망 기준일을 설정하세요.');
 if(typeof text!=='string'||text.length>64000)throw Error('입력은 64,000자 이내입니다.');
 const rows=text.trim().split(/\r?\n/);
 const separator=rows[0].includes('\t')?'\t':',';
 if(rows[0]!==['기준일','자산군','구분코드','평가액원'].join(separator)||rows.length<2||rows.length>501)
  throw Error('예시와 같은 제목과 자료 1~500행이 필요합니다.');
 const groups=new Map([['성장','growth'],['방어','defensive'],['레버리지','leveraged'],['현금','cash']]);
 const totals={growth:0,defensive:0,leveraged:0,cash:0},seen=new Set();
 let total=0,hasCash=false;
 for(let i=1;i<rows.length;i++){
  const row=rows[i].split(separator).map(s=>s.trim());
  const [date,group,key,value]=row,code=key?.toUpperCase(),line=(i+1)+'행 · ';
  if(row.length!==4||!groups.has(group)||!/^([A-Za-z][A-Za-z0-9._-]{0,19})$/.test(key))throw Error(line+'열 수, 자산군 또는 구분코드 오류');
  if(date!==asOf)throw Error(line+'전망 기준일과 다릅니다.');
  if(seen.has(code))throw Error(line+'구분코드 중복');
  seen.add(code);
  if(!/^(0|[1-9]\d{0,15})$/.test(value)||total+Number(value)>1e15)throw Error(line+'원화 정수 평가액 또는 합계 범위 오류');
  total+=Number(value);
  totals[groups.get(group)]+=Number(value);
  if(group==='현금')hasCash=true;
 }
 if(!hasCash||total===0)throw Error('현금 행(없으면 0원)과 양수인 총평가액이 필요합니다.');
 if(typeof expectedTotal!=='string')throw Error('대조 금액 형식 오류');
 const expected=expectedTotal.trim();
 if(expected){
  if(!/^(?:[1-9]\d{0,15}|[1-9]\d{0,2}(?:,\d{3})+)$/.test(expected))throw Error('대조 금액은 원 단위 양수로 입력하세요.');
  const amount=Number(expected.replaceAll(',',''));
  if(!Number.isSafeInteger(amount)||amount>1e15)throw Error('대조 금액 범위 오류');
  if(amount!==total)throw Error('평가액 합계와 대조 금액이 '+Math.abs(amount-total).toLocaleString('ko-KR')+'원 다릅니다.');
 }
 return {totals,total,count:seen.size};
}

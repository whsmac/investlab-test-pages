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

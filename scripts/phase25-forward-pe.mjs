import {validDay} from '../src/market/phase15-model.mjs';

// The linked report date is a proxy for release, not an observed timestamp.
// Only accept Friday editions with a verifiable prior S&P close. Never derive
// the multiple from the target price, trailing earnings or subsequent returns.
export function forwardPairs(csv,rows){
 const index=new Map(rows.map((r,i)=>[r.date,i]));
 const editions=new Map(),pairs=new Map();
 const lines=csv.trim().split(/\r?\n/);
 if(!lines.shift().startsWith('fecha,sp500_price,forward_pe,'))throw Error('선행 배수 열 확인');
 for(const line of lines){
  const fields=line.split(',');
  const [day,price,pe]=fields,url=fields[12];
  if(fields.length!==16||!validDay(day)||editions.has(day))throw Error('FactSet 판본 확인 '+day);
  editions.set(day,null);
  const prior=rows[index.get(day)-1];
  const stamp=day.slice(5,7)+day.slice(8)+day.slice(2,4);
  if(!prior||new Date(day).getUTCDay()!==5||Date.parse(day)-Date.parse(prior.date)!==86400000||
     !/^https:\/\/advantage\.factset\.com\/hubfs\/Website\/Resources%20Section\/Research%20Desk\/Earnings%20Insight\/EarningsInsight_\d{6}A?\.pdf$/.test(url)||
     !url.endsWith(stamp+'.pdf')&&!url.endsWith(stamp+'A.pdf')||
     fields[15]&&fields[15]!==prior.date||fields[8]==='derived_target_pct'||
     !Number.isFinite(+price)||Math.abs(+price-prior.close)>.006||
     !Number.isFinite(+pe)||+pe<=0)continue;
  editions.set(day,{date:prior.date,value:+pe,url});
 }
 for(const [published,current] of editions){
  const prev=editions.get(new Date(Date.parse(published)-7*86400000).toISOString().slice(0,10));
  if(!current||!prev)continue;
  for(const row of rows.slice(index.get(published)+1,index.get(published)+6)){
   if(Date.parse(row.date)-Date.parse(published)>=7*86400000)break;
   pairs.set(row.date,{date:current.date,previousDate:prev.date,published,estimated:true,
    source:'FactSet Earnings Insight · InversionRacional · S&P 500 선행 배수 추정',url:current.url,
    signs:[Math.sign(current.value-prev.value)]});
  }
 }
 return {editions,pairs};
}

// Month labels are not publication dates. Retrospective only: skip the
// entire following calendar month, then expire at the next month boundary.
export function monthlyNdx(csv){return monthlySeries(csv,'nasdaq100','NDX');}
export function monthlySpx(csv){return monthlySeries(csv,'sp500','SPX');}
function monthlySeries(csv,series,label){
 const lines=csv.trim().split(/\r?\n/);
 if(lines.shift()!=='date,'+series+'_forward_pe,source')throw Error(label+' 선행 배수 열 확인');
 const pairs=new Map();
 let previous;
 for(const line of lines){
  const fields=line.split(','),[month,raw,source]=fields;
  if(fields.length!==3||!validDay(month)||!month.endsWith('-01')||month<=previous?.month||
    source!=='trendonify_'+series+'_forward_pe_monthly'||!Number.isFinite(+raw)||+raw<=0)
   throw Error(label+' 월별 배수·판본 확인');
  const shift=n=>new Date(Date.UTC(+month.slice(0,4),+month.slice(5,7)-1+n,1)).toISOString().slice(0,10);
  const end=start=>new Date(Date.parse(start)-86400000).toISOString().slice(0,10);
  const date=end(shift(1)),published=shift(2);
  if(previous?.month===shift(-1))pairs.set(published.slice(0,7),{date,previousDate:previous.date,published,
   estimated:true,source:'Trendonify · '+label+' 월별 선행 P/E · 다음 한 달 제외 후 방향 추정',
   signs:[Math.sign(+raw-previous.value)]});
  previous={month,date,value:+raw};
 }
 return day=>validDay(day)?pairs.get(day.slice(0,7)):undefined;
}

// A weekly quote may be present but lack enough same-edition comparisons.
// Re-run the full prefix with one monthly series, never mix frequencies inside
// the comparison pool. Selection uses coverage only, not the projected return.
export function replayWithMonthly(history,h,chosen,monthly,run){
 const primary=run(history,h,chosen);
 const id='sp500_forward_pe',date=history.at(-1).date;
 if(chosen.get(id)===monthly||!monthly(date)||
    !primary.held.some(v=>v.id===id&&v.comparable<primary.minimum))return primary;
 const readers=new Map(chosen);
 readers.set(id,monthly);
 const alternate=run(history,h,readers);
 return alternate.inputs.some(v=>v.id===id&&v.comparable>=alternate.minimum)?alternate:primary;
}

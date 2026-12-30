// Give the synthetic 47-series tests two prior periods even at the first close.
export function periodDates(cadence,dates){
 if(!['주간','월간','분기'].includes(cadence))return dates;
 const start=Date.parse(dates[0]),end=Date.parse(dates.at(-1)),out=[];
 for(let t=start-200*86400000;t<=end;t+=86400000){
  const date=new Date(t).toISOString().slice(0,10);
  if(cadence==='주간'?new Date(t).getUTCDay()===3:
     cadence==='월간'?date.endsWith('-01'):/-(03-31|06-30|09-30|12-31)$/.test(date))out.push(date);
 }
 return out;
}

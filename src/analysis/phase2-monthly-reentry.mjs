import {movingAverageEvents,monthlyFiveMA,splitEventRows} from './phase2-event-discovery.mjs';

const month=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));
export const horizons=[1,3,6,12];

// Signal selection uses month-end dates. Outcomes may extend past to, never past asOf.
export function monthlyReentry(rows,{ticker,from,to,asOf=to}){
 const history=monthlyFiveMA(rows,{ticker,from,to:asOf,asOf});
 if(to>asOf||to<from)throw Error('연구 종료일 오류');
 const positions=new Map();
 for(const group of splitEventRows(rows.filter(r=>r.date<=asOf))){
  group.forEach(({date},index)=>positions.set(date,{group,index}));
 }
 const cases=[];
 for(const [i,s] of history.series.entries()){
  const e=history.events.find(x=>x.date===s.date);
  if(!e||e.date>to)continue;
  const {group,index}=positions.get(e.confirmationDate);
  let recovery=null,secondBreak=null,last=0,firstBelow=null,firstReturn=null;
  const outcomes=[];
  let peak=group[index].close,mdd=0,j=index;
  for(let n=1;i+n<history.series.length;n++){
   const t=history.series[i+n],end=positions.get(t.confirmationDate);
   if(end.group!==group||month(t.date)!==month(s.date)+n)break;
   last=n;
   if(e.direction==='down'&&!recovery&&t.ma!==null&&t.close>t.ma)
    recovery={months:n,date:t.date,known:t.confirmationDate};
   if(recovery&&t.ma!==null&&t.close<t.ma)secondBreak??=t.confirmationDate;
   if(horizons.includes(n)){
    while(j<end.index){
     const price=group[++j].close;
     if(price<group[index].close)firstBelow??=group[j].date;
     else if(firstBelow)firstReturn??=group[j].date;
     peak=Math.max(peak,price);
     mdd=Math.min(mdd,100*(price/peak-1));
    }
    const change=100*(group[j].close/group[index].close-1);
    outcomes.push({months:n,end:t.confirmationDate,change,mdd,firstBelow,firstReturn,
     reentryKnown:recovery?.known??null,secondBreak,
     endSide:!Number.isFinite(t.ma)?'unknown':t.close>t.ma?'above':t.close<t.ma?'below':'equal',
     hit:e.direction==='down'?change<0:change>0,reentered:e.direction==='down'?!!recovery:null});
   }
   if(n>=12&&(recovery||e.direction==='up'))break;
  }
  cases.push({date:e.date,known:e.confirmationDate,direction:e.direction,recovery,last,outcomes});
 }
 return cases;
}

// Preserve the existing score API while sharing one date-based selection
// across directional accuracy, reentry and confirmation-close recovery.
export function scoreMonthly(cases,months){
 return monthlyOutcomeReview(cases,months).scores;
}
export function monthlyOutcomeReview(cases,months){
 if(!horizons.includes(months))throw Error('월수 오류');
 const scores={eligible:0,overlap:0,pending:0,hits:0,rising:0,flat:0,down:0,reentered:0};
 const totals=()=>({above:0,equal:0,below:0});
 const down={reentered:totals(),notReentered:totals(),fell:0,returned:0,relapsed:0};
 const breaks={candidate:0,recrossed:0,noRecovery:0,unconfirmed:0,unknown:0};
 const audit=[];
 let last=null;
 const sorted=[...cases].sort((a,b)=>a.known.localeCompare(b.known)||a.date.localeCompare(b.date));
 for(const c of sorted){
  const o=c.outcomes.find(x=>x.months===months);
  const row={date:c.date,known:c.known,direction:c.direction,outcome:o??null,status:'included'};
  audit.push(row);
  if(!o){scores.pending++;row.status='pending';continue;}
  if(last&&c.known<last.outcome.end){scores.overlap++;row.status='overlap';row.overlaps=last.date;continue;}
  last=row;
  scores.eligible++;
  if(o.hit)scores.hits++;
  if(o.change>0)scores.rising++;
  if(o.change===0)scores.flat++;
  if(c.direction!=='down')continue;
  scores.down++;
  // Descriptive retrospective screen only. Re-entry alone cannot establish a false break.
  row.breakReview=!Number.isFinite(o.change)||!['above','equal','below'].includes(o.endSide)?'unknown':
   !o.reentered?'noRecovery':o.secondBreak?'recrossed':
   o.endSide==='above'&&o.change>0?'candidate':'unconfirmed';
  breaks[row.breakReview]++;
  if(o.reentered)scores.reentered++;
  const g=o.reentered?down.reentered:down.notReentered;
  g[o.change>0?'above':o.change<0?'below':'equal']++;
  if(o.firstBelow)down.fell++;
  if(o.firstReturn){
   down.returned++;
   if(o.change<0)down.relapsed++;
  }
 }
 return {scores,down,breaks,audit};
}

// Conditional on a monthly break. Compare two binary decline flags on identical dates.
export function pairedBreaks(rows,{ticker,from,to,asOf=to}){
 const data=rows.filter(r=>r.date<=to);
 const ready=new Set();
 for(const group of splitEventRows(data)){
  group.forEach(({date},i)=>{
   if(i>=200&&group[i-1].date.slice(0,7)!==date.slice(0,7))ready.add(date.slice(0,7));
  });
 }
 const first=from.slice(0,7)+'-01';
 const daily=movingAverageEvents(data,{ticker,from:first,to,asOf:to,periods:[200],confirmationWindows:[1]});
 const crossed=new Set(daily.events.filter(e=>e.direction==='down').map(e=>e.date.slice(0,7)));
 const down=monthlyReentry(rows,{ticker,from,to,asOf}).filter(e=>e.direction==='down');
 const cases=down.filter(e=>ready.has(e.date.slice(0,7)));
 return {warmupExcluded:down.length-cases.length,results:horizons.map(months=>{
  const {audit}=monthlyOutcomeReview(cases,months);
  const s={months,pending:0,overlap:0,bothDeclined:0,bothOther:0,onlyDeclined:0,onlyOther:0};
  for(const c of audit){
   const o=c.outcome;
   if(!o){s.pending++;continue;}
   if(c.status==='overlap'){s.overlap++;continue;}

   const both=crossed.has(c.date.slice(0,7));
   s[(both?'both':'only')+(o.change<0?'Declined':'Other')]++;
  }
  const n=s.bothDeclined+s.bothOther+s.onlyDeclined+s.onlyOther;
  return {...s,n,netCorrect:s.onlyOther-s.onlyDeclined,monthlyCorrect:s.bothDeclined+s.onlyDeclined,combinedCorrect:s.bothDeclined+s.onlyOther};
 })};
}

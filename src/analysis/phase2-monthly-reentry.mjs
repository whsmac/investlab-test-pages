import {monthlyFiveMA,splitEventRows} from './phase2-event-discovery.mjs';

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
  let recovery=null,last=0;
  const outcomes=[];
  let peak=group[index].close,mdd=0,j=index;
  for(let n=1;i+n<history.series.length;n++){
   const t=history.series[i+n],end=positions.get(t.confirmationDate);
   if(end.group!==group||month(t.date)!==month(s.date)+n)break;
   last=n;
   if(e.direction==='down'&&!recovery&&t.ma!==null&&t.close>t.ma)
    recovery={months:n,date:t.date,known:t.confirmationDate};
   if(horizons.includes(n)){
    while(j<end.index){
     const price=group[++j].close;
     peak=Math.max(peak,price);
     mdd=Math.min(mdd,100*(price/peak-1));
    }
    const change=100*(group[j].close/group[index].close-1);
    outcomes.push({months:n,end:t.confirmationDate,change,mdd,
     hit:e.direction==='down'?change<0:change>0,reentered:e.direction==='down'?!!recovery:null});
   }
   if(n>=12&&(recovery||e.direction==='up'))break;
  }
  cases.push({date:e.date,known:e.confirmationDate,direction:e.direction,recovery,last,outcomes});
 }
 return cases;
}

export function scoreMonthly(cases,months){
 if(!horizons.includes(months))throw Error('월수 오류');
 const scores={eligible:0,overlap:0,pending:0,hits:0,rising:0,flat:0,down:0,reentered:0};
 let until='';
 for(const c of cases){
  const o=c.outcomes.find(x=>x.months===months);
  if(!o){scores.pending++;continue;}
  if(c.known<until){scores.overlap++;continue;}
  until=o.end;
  scores.eligible++;
  if(o.hit)scores.hits++;
  if(o.change>0)scores.rising++;
  if(o.change===0)scores.flat++;
  if(c.direction==='down')scores.down++;
  if(o.reentered)scores.reentered++;
 }
 return scores;
}

import {issuedRoles} from './model-roles.mjs';
import {validReceipt,closedBy,pendingMaturities,maturityDay} from './records.mjs';
import {horizons} from '../analysis/forecast-periods.mjs';

// Compare only the first saved forecasts of one model for one closing date.
// Each horizon has its own base. Never use a later quote to fill an earlier gap.
export function sameEndForecasts(receipts,now=new Date()){
 const groups=new Map();
 for(const v of receipts){
  const r=v.record;
  if(!r||!horizons.includes(r.horizon)||!validReceipt(v)||!closedBy(r.date,r.created)||
     !(Date.parse(v.checked)<=+now)||!r.model||!r.symbol)continue;
  const key=JSON.stringify([r.symbol,r.model,v.date]);
  if(!groups.has(key))groups.set(key,{symbol:r.symbol,model:r.model,date:v.date,rows:[]});
  groups.get(key).rows.push(v);
 }
 const out=[];
 for(const g of groups.values()){
  const seen=new Set(g.rows.map(v=>v.record.horizon));
  if(seen.size<2)continue;
  const held=seen.size!==g.rows.length?'같은 기간 중복':
   new Set(g.rows.map(v=>v.close)).size!==1?'최초 만기 종가 불일치':
   g.rows.some(v=>v.status!=='일치')?'종가 변경 또는 재대조 보류':null;
  const points=g.rows.map(({record:r,close})=>{
   const base=r.values[0],predicted=r.values.at(-1);
   const roles=issuedRoles(r);
   const direct=roles?.filter(x=>x.role==='직접 입력').map(x=>x.label);
   const evidence={h:r.horizon,from:r.date,created:r.created,base,predicted,close,direct};
   if(held)return evidence;
   return {...evidence,hit:Math.sign(predicted-base)===Math.sign(close-base),
    error:100*Math.abs(predicted/close-1),hold:100*Math.abs(base/close-1)};
  }).sort((a,b)=>b.h-a.h);
  out.push({symbol:g.symbol,model:g.model,date:g.date,held,points});
 }
 return out.sort((a,b)=>b.date.localeCompare(a.date));
}

// Keep the one-year base fixed. A shorter projection below that base
// may simply reflect a decline already visible at its own issue date.
export function annualComparison(points){
 const year=points.find(p=>p.h===240);
 if(!year||year.predicted<year.base)return [];
 return points.filter(p=>p.h<240).map(p=>({
  ...p,below:p.predicted<year.base,alreadyBelow:p.base<year.base,
  relative:100*(p.predicted/year.base-1),annualBase:year.base
 })).sort((a,b)=>a.h-b.h);
}
export function pendingAnnual(records,indices,now=new Date()){
 const recent=records.filter(r=>{
  const end=indices.get(r.symbol)?.at(-1)?.date;
  return end&&r.date<=end&&closedBy(end,now.toISOString())&&closedBy(r.date,r.created)&&
   Date.parse(r.created)<=+now;
 });
 const lookup=new Map(),groups=new Map();
 const identity=(symbol,model,date,h)=>JSON.stringify([symbol,model,date,h]);
 for(const r of recent){
  const key=identity(r.symbol,r.model,r.date,r.horizon);
  lookup.set(key,lookup.has(key)?null:r);
 }
 for(const g of pendingMaturities(recent,indices)){
  for(const model of g.models){
   const key=JSON.stringify([g.symbol,model,g.due]);
   const r=lookup.get(identity(g.symbol,model,g.date,g.horizon));
   if(!groups.has(key))groups.set(key,{symbol:g.symbol,model,due:g.due,points:[]});
   const entry=groups.get(key);
   if(!r){entry.conflict=true;continue;}
   entry.points.push({h:r.horizon,from:r.date,base:r.values[0],predicted:r.values.at(-1)});
  }
 }
 // A revised shorter base must not resurrect an older warning.
 for(const r of recent){
  if(!horizons.includes(r.horizon))continue;
  const entry=groups.get(JSON.stringify([r.symbol,r.model,maturityDay(r)]));
  if(entry&&!entry.points.some(p=>p.from===r.date&&p.h===r.horizon))entry.conflict=true;
 }
 const notices=[];
 for(const {symbol,model,due,points,conflict} of groups.values()){
  if(conflict)continue;
  const latest=annualComparison(points)[0];
  if(!latest?.below)continue;
  // pendingMaturities has checked the entire year through the last closed session.
  const year=points.find(p=>p.h===240);
  const rows=indices.get(symbol);
  const first=rows.find(r=>r.date>year.from&&r.date<=latest.from&&r.close<year.base);
  const end=rows.at(-1);
  notices.push({symbol,model,due,...latest,firstBelowAtIssue:first?.date??null,
   latestDate:end.date,latestClose:end.close});
 }
 return notices;
}

export function annualNoticeText(v){
 const atIssue=v.alreadyBelow?'발행 당시 이미 기준 미만':
  v.firstBelowAtIssue?'발행 당시 기준 회복':'발행일까지 기준 하회 없음';
 return atIssue+(v.firstBelowAtIssue?' · 첫 하회 '+v.firstBelowAtIssue:'')+
  ' · '+v.latestDate+' 종가 '+(v.latestClose<v.annualBase?'기준 미만':'기준 이상');
}

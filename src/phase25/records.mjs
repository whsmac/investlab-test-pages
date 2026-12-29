import {validDay} from '../market/phase15-model.mjs';
import {models,forecast} from '../analysis/phase25-market-forecast.mjs';
export const archiveKey='investlab.25.issued.v1';
const price=v=>Number.isFinite(v)&&v>0;
function validIssue(r){
 if(!r||!validDay(r.date)||typeof r.created!=='string'||!Number.isFinite(Date.parse(r.created))||
    new Date(r.created).toISOString()!==r.created||r.created.slice(0,10)<r.date||
    !Array.isArray(r.values)||r.values.length<2||!r.values.every(price))return false;
 if(r.reviewed!=null&&r.reviewed!==r.created.slice(0,10))return false;
 return r.availableAt==null||Date.parse(r.availableAt)<=Date.parse(r.created);
}
export function readIssues(raw){
 let data;
 try{data=JSON.parse(raw??'[]');}catch{return {records:[],rejected:1};}
 if(!Array.isArray(data))return {records:[],rejected:1};
 const records=data.filter(r=>validIssue(r)&&['NDX','SPX'].includes(r.symbol)&&
  typeof r.model==='string'&&r.model.trim()&&
  (r.evidence==null||Array.isArray(r.evidence)&&r.evidence.every(v=>v&&typeof v==='object')));
 return {records,rejected:data.length-records.length};
}
export function record(symbol,rows,now=new Date(),result=forecast(rows)){
 const {actual,estimates}=result;
 if(!estimates.length)return;
 const edition=result.coverage?.adjustment;
 if(edition&&(edition.reviewed!==now.toISOString().slice(0,10)||!(Date.parse(edition.availableAt)<=now.getTime())))return;
 const base=actual.at(-1);
 if(!base||base.date!==rows.at(-1)?.date||base.close!==rows.at(-1)?.close||
    !price(base.close)||!estimates.every(v=>price(v.close))||now.toISOString().slice(0,10)<base.date)return;
 const records=JSON.parse(localStorage.getItem(archiveKey)||'[]');
 const model=models[result.model];
 if(records.some(r=>validIssue(r)&&r.model===model&&r.symbol===symbol&&r.date===base.date))return;
 // Freeze the public evidence at issue. Never copy raw series or account rows.
 const evidence=result.coverage?.used.map(({id,label,date,previousDate,source,estimated,description,scenario,reportEstimate,partial,mix})=>
  ({id,label,date,previousDate,source,estimated,description,scenario,reportEstimate,partial,mix}));
 records.push({symbol,model,evidence,events:result.coverage?.events,rolling:result.coverage?.rolling,availableAt:edition?.availableAt,reviewed:result.coverage?.adjustment?.reviewed,inputs:result.coverage?.used.map(r=>r.id),date:base.date,created:now.toISOString(),values:[base.close,...estimates.map(p=>p.close)]});
 localStorage.setItem(archiveKey,JSON.stringify(records));
}
export function evaluate(record,rows){
 if(!validIssue(record))return [];
 const start=rows.findIndex(r=>r.date===record.date);
 if(start<0||rows[start].close!==record.values[0])return [];
 const results=[];
 for(let i=1;i<record.values.length&&rows[start+i];i++){
  const {date,close}=rows[start+i];
  if(!validDay(date)||date<=rows[start+i-1].date||!price(close)||Date.parse(date)-Date.parse(rows[start+i-1].date)>7*86400000)break;
  // Only score closes still in the future at issue. A conservative cutoff
  // precedes both standard-time and daylight-time US regular closes.
  if(record.created>=date+'T17:00:00.000Z')continue;
  const predicted=record.values[i],base=record.values[0];
  const direction=Math.sign(predicted-base),actual=Math.sign(close-base);
  results.push({i,date,close,predicted,direction,actual,correct:direction===actual,error:100*(predicted/close-1)});
 }
 return results;
}

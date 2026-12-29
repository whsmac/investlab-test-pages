// Single GIW History worksheet parser shared by local import and scheduled intake.
import {isoDay as validDay} from './phase15-account-daily.mjs';
const check=ok=>{if(!ok)throw Error('GIW History 형식 오류');};
const msDay=86400000,epoch=Date.UTC(1899,11,30),numeric=/^-?\d+(?:\.\d+)?$/;
const num=s=>{check(numeric.test(s)&&Number.isFinite(Number(s)));return Number(s);};
const rowRe=/<row r="(\d+)">([\s\S]*?)<\/row>/g;
const cellRe=/<c r="([A-E])(\d+)" s="(\d+)"(?: t="s")?><v>(-?\d+(?:\.\d+)?)<\/v><\/c>/g;
// This intentionally recognizes only the verified GIW History worksheet
// layout. The caller checks a known workbook or validates its observation overlap.
export function parseHistorySheet(xml,rec,asOf,{allowPending=false}={}){
 check(rec&&validDay(asOf)&&typeof xml==='string'&&xml.length<=250000);
 const data=/<sheetData>([\s\S]*?)<\/sheetData>/.exec(xml);check(data);
 const rowStrings=Array.from(data[1].matchAll(rowRe));check(rowStrings.length>=3&&rowStrings.map(m=>m[0]).join('')===data[1]);
 const rows=[];let prev=null,pendingDate=null;
 for(let i=0;i<rowStrings.length;i++){
  const [,r,body]=rowStrings[i];check(Number(r)===i+1);
  if(i===rowStrings.length-1){check(body===['A','B','C','D','E'].map((c,j)=>'<c r="'+c+r+'" s="'+(j===0?1:2)+'"/>').join(''));continue;}
  const cells=Array.from(body.matchAll(cellRe));check(cells.length===5&&cells.map(c=>c[0]).join('')===body&&cells.every((c,j)=>c[1]===String.fromCharCode(65+j)&&c[2]===r));
  if(i===0){check(cells.every((c,j)=>c[3]==='3'&&c[4]===String(j)&&c[0].includes(' t="s"')));continue;}
  check(cells.every((c,j)=>c[3]===(j===0?'1':'2')&&!c[0].includes(' t="s"')));
  const [serial,value,change,high,low]=cells.map(c=>num(c[4]));check(Number.isInteger(serial)&&serial>=36526&&serial<100000);
  const date=new Date(epoch+serial*msDay).toISOString().slice(0,10),day=new Date(date+'T00:00:00Z').getUTCDay();
  check(validDay(date)&&day!==0&&day!==6&&date<=asOf&&(!prev||date<prev));prev=date;
  // B185: only the exact newest all-zero EOD row can be classified as pending.
  // It is never a price observation; any older or partially zero/malformed row fails closed.
  if(allowPending&&i===1&&[value,change,high,low].every(v=>v===0)){pendingDate=date;continue;}
  check(value>0&&low>0&&low<=value&&value<=high&&Number.isFinite(change));
  rows.push({date,value,estimated:false,source:rec.source,sourceUrl:rec.sourceUrl});
 }
 return {rows:rows.reverse(),pendingDate};
}

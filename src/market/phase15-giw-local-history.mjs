// B171: fixed, user-selected public GIW end-of-day export. No fetch, upload,
// third-party ZIP runtime, arbitrary XLSX parser, persistence or quote replacement.
import {byId,PERIODS} from './phase15-registry.mjs';
import {validDay,periodView} from './phase15-model.mjs';
import {readGiwNextSheetBytes} from './phase15-giw-next-zip.mjs';
import {historyChunk} from './phase15-local-history-compare.mjs';
const receipt=(id,symbol,sha,bytes,at,compressed,expanded,sheetSha)=>Object.freeze({id,symbol,sha,bytes,retrievedAt:at,count:759,first:'2023-12-15',last:'2026-12-24',
 sourceUrl:'https://indexes.nasdaqomx.com/Index/History/'+symbol,downloadUrl:'https://indexes.nasdaqomx.com/Index/ExportHistory/'+symbol+'?startDate=2023-12-15T00:00:00.000&endDate=2026-12-24T00:00:00.000&timeOfDay=EOD',
 source:'Nasdaq GIW · '+symbol+' EOD (원시 정밀도)',sheetOffset:833,compressed,expanded,sheetSha,asOf:'2026-12-24'});
export const GIW_RECEIPTS=Object.freeze({
 nasdaq:receipt('nasdaq','COMP','a190ec96f09d2f0a01883d210d0a8a7aa2d5d0cbf773cd1c73165535f95cf739',52352,'2026-12-28T18:11:57.080Z',45514,178568,'5e4f35da78d7f035bebed7a075441bbae4cfe7f150519b7f26a96f1f2bc03030'),
 sox:receipt('sox','SOX','5a1cc53f13bc119a72010fdaf95ad5ba6ae00524b1fe18ba22695edc70308613',52134,'2026-12-28T18:14:20.721Z',45296,176578,'2ba1258da6ab4ce8c9ed21f2fa2e88b80fbf4a865d91fd5bc76954d6ab1b9ea9')
});
// B195 actual directly retrieved official 12/28 EOD files (no raw values stored).
const nextReceipt=(id,symbol,sha,bytes,retrievedAt)=>Object.freeze({id,symbol,sha,bytes,retrievedAt,count:760,first:'2023-12-15',last:'2026-12-28',overlap:759,sourceUrl:'https://indexes.nasdaqomx.com/Index/History/'+symbol,downloadUrl:'https://indexes.nasdaqomx.com/Index/ExportHistory/'+symbol+'?startDate=2023-12-15T00:00:00.000&endDate=2026-12-28T00:00:00.000&timeOfDay=EOD'});
export const GIW_B195_RECEIPTS=Object.freeze({
 nasdaq:nextReceipt('nasdaq','COMP','abbc220108f5913b201ad9c8f21097fb8e58fa430271c4bb4520e6763d2b13cd',52437,'2026-12-29T00:37:38.539Z'),
 sox:nextReceipt('sox','SOX','f60cd246bd1bee0556bcb788281c19c96e7a912ed6c62aa6c2fd563872e4a700',52190,'2026-12-29T00:37:38.423Z')
});
// Official History worksheet fingerprints, independent of ZIP timestamps.
export const GIW_HISTORY_SHA=Object.freeze({
 nasdaq:'4f1d8784a5f4021221c6496b0e6a15bd0f2733fe80acd5772f5a3768204df48a',
 sox:'a1591543bdc2bf63ac9b5bc5b2d6c675411fb94089660ac39b43f8010b1271d6'
});
export const GIW_COMP_TRADER_AUDIT=Object.freeze({common:245,matchingAtTwoDecimals:245,differentAtTwoDecimals:0,identicalRaw:0,first:'2026-01-02',last:'2026-12-22',directEarlier:512});
const check=ok=>{if(!ok)throw Error('GIW EOD 원본 판본/형식 오류');};
const digest=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
const msDay=86400000,epoch=Date.UTC(1899,11,30),numeric=/^-?\d+(?:\.\d+)?$/;
const num=s=>{check(numeric.test(s)&&Number.isFinite(Number(s)));return Number(s);};
const rowRe=/<row r="(\d+)">([\s\S]*?)<\/row>/g;
const cellRe=/<c r="([A-E])(\d+)" s="(\d+)"(?: t="s")?><v>(-?\d+(?:\.\d+)?)<\/v><\/c>/g;
// This intentionally recognizes only the verified GIW History worksheet
// layout, after original workbook SHA verification. Not a generic XML parser.
function parseSheet(xml,id,asOf,{allowPending=false}={}){
 const rec=GIW_RECEIPTS[id];check(rec&&validDay(asOf)&&typeof xml==='string'&&xml.length<=250000);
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
export function parseGiwHistorySheet(xml,id,asOf){return parseSheet(xml,id,asOf).rows;}
export function parseGiwNextHistorySheet(xml,id,asOf){return parseSheet(xml,id,asOf,{allowPending:true});}
export async function readGiwWorkbook(file,id,asOf){
 const r=GIW_RECEIPTS[id];check(r&&file&&typeof file.arrayBuffer==='function'&&file.size===r.bytes);
 const b=await file.arrayBuffer();check(b.byteLength===r.bytes&&await digest(b)===r.sha);
 // Exact known byte offset/length from validated original ZIP directory:
 // only decompress this small sheet. No untrusted ZIP traversal or external links.
 const stream=new Blob([b.slice(r.sheetOffset,r.sheetOffset+r.compressed)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
 const xmlBytes=await new Response(stream).arrayBuffer();check(xmlBytes.byteLength===r.expanded&&await digest(xmlBytes)===r.sheetSha);
 const rows=parseGiwHistorySheet(new TextDecoder('utf-8',{fatal:true}).decode(xmlBytes),id,asOf);
 check(rows.length===r.count&&rows[0].date===r.first&&rows.at(-1).date===r.last);return rows;
}
// No same-day value before 16:00 ET even if a downloaded file is labelled EOD.
// After that time the selected new edition still has no verified publication timestamp.
export function giwLatestCandidateDay(now){
 const fields=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(now).map(x=>[x.type,x.value]));
 const day=fields.year+'-'+fields.month+'-'+fields.day;
 return Number(fields.hour)>=16?day:new Date(Date.parse(day+'T00:00:00Z')-msDay).toISOString().slice(0,10);
}
export function verifyGiwNextOverlap(base,next,{allowNoNew=false}={}){
 check(Array.isArray(base)&&Array.isArray(next)&&base.length>=20&&next.length>=(allowNoNew?20:21));
 const last=base.at(-1).date,first=base[0].date;
 check((allowNoNew?next.at(-1).date>=last:next.at(-1).date>last)&&next[0].date<=last);
 const start=next[0].date>first?next[0].date:first;
 const a=base.filter(r=>r.date>=start),b=next.filter(r=>r.date>=start&&r.date<=last);
 // No partial intersections, rounding, guessed trading days, or replacement on disagreement.
 check(a.length>=20&&a.length===b.length&&a.every((r,i)=>r.date===b[i].date&&r.value===b[i].value));
 return {common:a.length,first:start,last,newRows:next.filter(r=>r.date>last).length};
}
export function createGiwLocalReader(id,{onChange=()=>{},now=()=>new Date()}={}){
 const r=GIW_RECEIPTS[id];check(r);let gen=0,nextGen=0,state={status:'idle',message:'GIW 개인 EOD 원본 미선택',readAt:null,rows:null};
 const emptyNext=()=>({status:'idle',message:'새 판본 미선택',readAt:null,rows:null,overlap:null,pendingDate:null});
 let next=emptyNext();
 const publish=s=>{state=s;onChange();};
 const publishNext=s=>{next=s;onChange();};
 const clearNext=()=>{nextGen++;if(next.status!=='idle')publishNext(emptyNext());};
 const clear=()=>{gen++;nextGen++;next=emptyNext();if(state.status!=='idle')publish({status:'idle',message:'GIW 개인 원본 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;nextGen++;next=emptyNext();publish({status:'loading',message:'GIW 개인 원본 확인 중…',readAt:null,rows:null});
  try{const at=now(),day=new Date(at.getTime()+9*3600000).toISOString().slice(0,10);const rows=await readGiwWorkbook(file,id,day);
   if(g===gen)publish({status:'ready',message:'B171 장마감 원본의 SHA·종목·기간 일치 · 다른 출처와 병합하지 않음',readAt:at.toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'확인된 GIW 원본 판본/종목 또는 브라우저 압축 해제 확인 실패 · 표시하지 않음',readAt:null,rows:null});}
 }
 async function openNext(file,{requireVerified=false}={}){
  if(state.status!=='ready'){clearNext();return;}
  const g=++nextGen,base=state.rows,at=now();
  publishNext({...emptyNext(),status:'loading',message:'새 개인 판본 형식·기존 원본 겹침 확인 중…'});
  try{
   check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=524288);
   const bytes=await file.arrayBuffer();check(bytes.byteLength===file.size);
   const exact=GIW_B195_RECEIPTS[id],hashMatches=bytes.byteLength===exact.bytes&&await digest(bytes)===exact.sha;
   const sheet=await readGiwNextSheetBytes(new Blob([bytes]));const xml=new TextDecoder('utf-8',{fatal:true}).decode(sheet);
   const sheetMatches=await digest(sheet)===GIW_HISTORY_SHA[id];
   const {rows,pendingDate}=parseGiwNextHistorySheet(xml,id,giwLatestCandidateDay(at));
   check(!pendingDate||pendingDate>base.at(-1).date);
   const overlap=verifyGiwNextOverlap(base,rows,{allowNoNew:!!pendingDate});
   const verified=(hashMatches||sheetMatches)&&!pendingDate&&rows.length===exact.count&&rows[0].date===exact.first&&rows.at(-1).date===exact.last&&overlap.common===exact.overlap&&overlap.newRows===1;
   if(requireVerified)check(verified);
   // Only a separate candidate display: verified base is never overwritten.
   if(g===nextGen){
    if(pendingDate&&!overlap.newRows)publishNext({status:'pending',message:'최신 날짜 전부 0 표시 · 확정 종가 미확보 · 기존 원본 유지',readAt:at.toISOString(),rows:null,overlap,pendingDate});
    else publishNext({status:'ready',message:verified?(hashMatches?'B195 원파일 일치':'B196 공식 이력 시트 일치 · 파일 해시 다름')+' · 기존 원시 종가 759일 일치 · 12/28 EOD 1행 추가 · 발표시각/트래커 미대조':'구판 공통일 일치 · 신규 구간 출처·장마감 공표·거래일 미대조 (선택 파일 참고)'+(pendingDate?' · 최신 날짜 0 표시 제외':''),readAt:at.toISOString(),rows:verified?rows:rows.map(x=>({...x,source:r.symbol+' 선택 파일 (공식 신규 판본 미대조)',sourceUrl:''})),overlap,pendingDate,verified,hashMatches,receipt:verified?exact:null});
   }
  }catch{if(g===nextGen)publishNext({...emptyNext(),status:'error',message:'새 판본 형식·기존 원본 공통일/정밀도·신규 기간 확인 실패 · 기존 원본 유지'});}
 }
 return {open,clear,openNext,clearNext,nativeHistory(){return state.status==='ready'?[historyChunk('giw-'+id+'-b171','exact-receipt',state.rows),...(next.verified?[historyChunk('giw-'+id+'-b195',next.hashMatches?'exact-receipt':'giw-sheet',next.rows)]:[])]:[];},
  view(period){if(state.status!=='ready')return {...state,summary:null,view:null};const def=byId.get(id),v=periodView(def,state.rows,period);
   const newer={status:next.status,message:next.message,readAt:next.readAt,overlap:next.overlap,pendingDate:next.pendingDate,verified:!!next.verified,receipt:next.receipt??null,view:next.status==='ready'?periodView(def,next.rows,period):null};
   return {status:state.status,message:state.message,readAt:state.readAt,summary:{count:r.count,first:r.first,last:r.last,periods:PERIODS.filter(p=>!!periodView(def,state.rows,p.id).change).length},view:v,newer};},
  summary:()=>state.status==='ready'?(next.verified?'GIW 확인 EOD 이력 '+next.receipt.count+'거래일 · '+next.receipt.last+' 종료 · 구판 별도 유지 · 정기 수집 아님 · 장치 읽기 '+next.readAt:'GIW 공식 EOD 개인 원본 '+r.count+'거래일 · '+r.last+' 종료 · 정기 수집 아님 · 장치 읽기 '+state.readAt):null};
}

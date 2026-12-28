// B172: strictly bounded local S&P DJI Performance Graph XLS (BIFF8).
// Never execute Excel/formulas, fetch, persist, upload or replace series.
import {byId,PERIODS} from './phase15-registry.mjs';
import {validDay,periodView} from './phase15-model.mjs';
import {historyChunk} from './phase15-local-history-compare.mjs';
export const DJIA_SOURCE_URL='https://www.spglobal.com/spdji/en/indices/equity/dow-jones-industrial-average/';
export const DJIA_SOURCE='S&P DJI · DJIA USD Price Return (공식 종가)';
export const DJIA_RECEIPT=Object.freeze({
 sha:'bdd4ca1ada949cc85d23bc786c2876e57e78f65171affe20d6c3b613b68d9d4b',bytes:291328,count:1255,first:'2021-12-27',last:'2026-12-24',
 sourceUrl:DJIA_SOURCE_URL,source:DJIA_SOURCE,asOf:'2026-12-24',retrievedOn:'2026-12-29',retrievedAt:'2026-12-28T18:33:08.934Z',
 downloadUrl:'https://www.spglobal.com/spdji/en/idsexport/file.xls?hostIdentifier=48190c8c-42c4-46af-8d1a-0cd5db894797&redesignExport=true&languageId=1&selectedModule=PerformanceGraphView&selectedSubModule=Graph&yearFlag=fiveYearFlag&indexId=1720081'
});
const check=x=>{if(!x)throw Error('DJIA XLS 원판/형식 확인 실패');};
const dv=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const sha=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');
const utf16=new TextDecoder('utf-16le',{fatal:true}),latin=b=>String.fromCharCode(...b);
const END=0xfffffffe,FREE=0xffffffff,FAT=0xfffffffd;
// Strict CFB v3 / 512-byte sectors, bounded single header DIFAT. No arbitrary
// stream extraction: read directory and named Workbook only, no MiniFAT.
function workbook(bytes){
 const h=dv(bytes);check(bytes.length>=4096&&bytes.length<=4_000_000&&bytes.length%512===0);
 check([208,207,17,224,161,177,26,225].every((v,i)=>bytes[i]===v)&&h.getUint16(26,true)===3&&h.getUint16(28,true)===0xfffe&&h.getUint16(30,true)===9&&h.getUint32(56,true)===4096);
 const n=bytes.length/512-1,nfat=h.getUint32(44,true);check(nfat>0&&nfat<=109&&nfat*128>=n&&h.getUint32(72,true)===0);
 const sector=i=>{check(Number.isInteger(i)&&i>=0&&i<n);return bytes.subarray((i+1)*512,(i+2)*512);};
 const fatIds=Array.from({length:nfat},(_,i)=>h.getUint32(76+4*i,true));check(new Set(fatIds).size===nfat);
 const fat=new Uint32Array(nfat*128);fatIds.forEach((id,i)=>{const v=dv(sector(id));for(let j=0;j<128;j++)fat[i*128+j]=v.getUint32(j*4,true);});
 check(fatIds.every(i=>fat[i]===FAT));
 const used=new Set(fatIds);
 function chain(start,expected){
  let sid=start;const chunks=[];while(sid!==END){check(sid<n&&!used.has(sid)&&sid!==FREE&&(!expected||chunks.length<expected));used.add(sid);chunks.push(sector(sid));sid=fat[sid];}
  check(chunks.length>0&&(!expected||chunks.length===expected));
  const b=new Uint8Array(chunks.length*512);chunks.forEach((c,i)=>b.set(c,i*512));return b;
 }
 const dir=chain(h.getUint32(48,true));const d=dv(dir),entries=[];
 for(let p=0;p<dir.length;p+=128){const len=d.getUint16(p+64,true),kind=dir[p+66];if(kind!==2)continue;
  check(len>=2&&len<=64&&len%2===0&&d.getUint16(p+len-2,true)===0);
  const name=utf16.decode(dir.subarray(p,p+len-2));if(name==='Workbook'){
   check(d.getUint32(p+124,true)===0);entries.push({sid:d.getUint32(p+116,true),size:d.getUint32(p+120,true)});
  }
 }
 check(entries.length===1);const {sid,size}=entries[0];check(size>=4096&&size<=bytes.length);return chain(sid,Math.ceil(size/512)).subarray(0,size);
}
function records(b,start){
 const v=dv(b),out=[];let p=start;
 while(p+4<=b.length){const t=v.getUint16(p,true),len=v.getUint16(p+2,true);check(len<=8224&&p+4+len<=b.length);out.push({t,b:b.subarray(p+4,p+4+len)});p+=4+len;if(t===10)return out;}
 throw Error('BIFF EOF');
}
// First five SST strings identify this exported report. The disclaimer is
// skipped through BIFF CONTINUE character flags, not evaluated or output.
function firstStrings(parts){
 let k=0,p=8;check(parts[0].length>=8&&dv(parts[0]).getUint32(4,true)>=5);
 const advance=()=>{while(p===parts[k].length){k++;p=0;check(k<parts.length);}};
 const take=n=>{const out=new Uint8Array(n);for(let i=0;i<n;i++){advance();out[i]=parts[k][p++];}return out;};
 const u8=()=>take(1)[0],u16=()=>dv(take(2)).getUint16(0,true),u32=()=>dv(take(4)).getUint32(0,true);
 const out=[];
 for(let j=0;j<5;j++){
  const chars=u16(),flags=u8();check((flags&~13)===0);const rich=flags&8?u16():0,ext=flags&4?u32():0;check(ext<=1_000_000);
  let wide=flags&1,str='';
  for(let i=0;i<chars;i++){
   if(p===parts[k].length){advance();const f=parts[k][p++];check(f===0||f===1);wide=f;}
   check(p+(wide?2:1)<=parts[k].length);
   const c=wide?parts[k][p]|parts[k][p+1]<<8:parts[k][p];p+=wide?2:1;str+=String.fromCharCode(c);
  }
  take(rich*4+ext);out.push(str);
 }
 return out;
}
const dayFromSerial=n=>{check(Number.isInteger(n)&&n>=36526&&n<100000);return new Date(Date.UTC(1899,11,30)+n*86400000).toISOString().slice(0,10);};
const dateFromLabel=s=>{const m=/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{1,2}), (\d{4})$/.exec(s);check(m);return m[3]+'-'+String('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').indexOf(m[1])+1).padStart(2,'0')+'-'+m[2].padStart(2,'0');};
export function parseDjiaPerformanceXls(array,asOf){
 check(validDay(asOf)&&array instanceof Uint8Array);const b=workbook(array),global=records(b,0),bounds=global.filter(r=>r.t===0x85),dates=global.filter(r=>r.t===0x22);
 check(global[0].t===0x809&&dv(global[0].b).getUint16(0,true)===0x600&&bounds.length===1&&dates.length===1&&dv(dates[0].b).getUint16(0,true)===0);
 const bound=bounds[0].b;check(bound.length===25&&bound[4]===0&&bound[5]===0&&bound[6]===17&&bound[7]===0&&latin(bound.subarray(8))==='Performance Graph');
 const sst=global.findIndex(r=>r.t===0xfc);check(sst>=0);const parts=[global[sst].b];for(let i=sst+1;global[i]?.t===0x3c;i++)parts.push(global[i].b);
 const strings=firstStrings(parts),sheet=records(b,dv(bound).getUint32(0,true));
 check(sheet[0].t===0x809&&dv(sheet[0].b).getUint16(2,true)===0x10);
 const labels=new Map(),nums=new Map();
 for(const r of sheet){
  if(r.t===0x06||r.t===0x27e||r.t===0xbd)throw Error('허용되지 않은 셀');
  if(r.t!==0xfd&&r.t!==0x203)continue;
  const v=dv(r.b);check(r.b.length===(r.t===0xfd?10:14));const row=v.getUint16(0,true),col=v.getUint16(2,true),key=row+':'+col;check(col<=1&&!labels.has(key)&&!nums.has(key));
  if(r.t===0xfd){const i=v.getUint32(6,true);check(i<strings.length);labels.set(key,strings[i]);}
  else nums.set(key,v.getFloat64(6,true));
 }
 check(labels.size===5&&labels.get('3:0')==='As of:'&&labels.get('6:0')==='Effective date '&&labels.get('6:1')==='Dow Jones Industrial Average');
 const lastLabel=dateFromLabel(labels.get('3:1'));check(validDay(lastLabel)&&lastLabel<=asOf);
 const count=nums.size/2;check(Number.isInteger(count)&&count>=500&&count<=3000&&labels.get((count+10)+':0')?.includes('Source: S&P Dow Jones Indices LLC.'));
 const rows=[];let prev='';
 for(let i=7;i<7+count;i++){
  const date=dayFromSerial(nums.get(i+':0')),value=nums.get(i+':1'),day=new Date(date+'T00:00:00Z').getUTCDay();
  check(validDay(date)&&date>prev&&date<=asOf&&day!==0&&day!==6&&Number.isFinite(value)&&value>0);prev=date;rows.push({date,value,estimated:false});
 }
 check(prev===lastLabel);return rows;
}
export async function readDjiaWorkbook(file,asOf){
 check(file&&typeof file.arrayBuffer==='function'&&Number.isSafeInteger(file.size)&&file.size>0&&file.size<=4_000_000);
 const buf=new Uint8Array(await file.arrayBuffer());check(buf.length===file.size);const rows=parseDjiaPerformanceXls(buf,asOf),r=DJIA_RECEIPT;
 const verified=buf.length===r.bytes&&await sha(buf)===r.sha;
 if(verified)check(rows.length===r.count&&rows[0].date===r.first&&rows.at(-1).date===r.last);
 return {verified,rows:rows.map(x=>({...x,source:verified?DJIA_SOURCE:'선택 DJIA XLS 형식 · 원천 미대조',sourceUrl:verified?DJIA_SOURCE_URL:null}))};
}
export function createDjiaLocalReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 DJIA XLS 미선택',readAt:null,data:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 DJIA XLS 해제',readAt:null,data:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'DJIA XLS 판본 확인 중…',readAt:null,data:null});
  try{const at=now(),asOf=new Date(at.getTime()+9*3600000).toISOString().slice(0,10),data=await readDjiaWorkbook(file,asOf);
   if(g===gen)publish({status:'ready',message:data.verified?'B172 실제 입수 원판 SHA 일치':'DJIA XLS 구조 확인 · 출처/가격수익 판본 미대조',readAt:at.toISOString(),data});
  }catch{if(g===gen)publish({status:'error',message:'DJIA XLS 원판/형식 확인 실패 · 표시하지 않음',readAt:null,data:null});}
 }
 return {open,clear,nativeHistory(){return state.status==='ready'?[historyChunk('spdjia-b172',state.data.verified?'exact-receipt':'unverified',state.data.rows)]:[];},
  view(p){if(state.status!=='ready')return {status:state.status,message:state.message,readAt:null,summary:null,view:null};const {rows,verified}=state.data,def=byId.get('dow');
   return {status:state.status,message:state.message,readAt:state.readAt,summary:{verified,count:rows.length,first:rows[0].date,last:rows.at(-1).date,periods:PERIODS.filter(x=>periodView(def,rows,x.id).change).length},view:periodView(def,rows,p)};},
  summary:()=>state.status==='ready'?'DJIA 개인 XLS '+state.data.rows.length+'거래일 · '+state.data.rows.at(-1).date+' · '+state.message+' · 정기 수집 아님':null};
}

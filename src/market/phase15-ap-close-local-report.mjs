// B190: post-session public closing reports, not a primary EOD archive.
export const AP_CLOSE_RECEIPT=Object.freeze({sha:'307357a48f6b35fe83285007898ffbdde87817da36e626168183dec9ebce23c3',bytes:554,count:2,recordedAt:'2026-12-28T21:56:34Z',retrievedOn:'2026-12-29'});
export const AP_CLOSE_BASIS=Object.freeze({format:'INVESTLAB_AP_DJIA_COMP_REPORTED_CLOSES_V1',source:'The Associated Press',sourceUrl:'https://apnews.com/article/1ddfc7c05f6a6ae4723282764044f2be',reportedAt:'2026-12-28T21:42:51Z',corroborationUrl:'https://www.isthedow.com/stock-market-today',corroborationAsOf:'2026-12-28T21:11:00Z',observedOn:'2026-12-28',classification:'reported-close',unit:'지수 포인트',officialEodVerified:false});
export const AP_CLOSE_SPECS=Object.freeze([['dow','DJIA · AP 종가 보도'],['nasdaq','NASDAQ Composite · AP 종가 보도']].map(([id,label])=>Object.freeze({id,label,source:AP_CLOSE_BASIS.source,unit:AP_CLOSE_BASIS.unit,kind:AP_CLOSE_BASIS.classification,target:null,asOf:AP_CLOSE_BASIS.observedOn,sourceDate:AP_CLOSE_BASIS.reportedAt.slice(0,10),dateKind:'보도일',url:AP_CLOSE_BASIS.sourceUrl})));
const check=x=>{if(!x)throw Error('AP 종가 보도 원판 확인 실패');};
const exactRows=rows=>Array.isArray(rows)&&rows.length===AP_CLOSE_SPECS.length&&rows.every((v,i)=>v&&Object.keys(v).length===2&&v.id===AP_CLOSE_SPECS[i].id&&Number.isFinite(v.close)&&v.close>0&&Number(v.close.toFixed(2))===v.close);
export function parseApClose(text){
 check(typeof text==='string'&&text.length<=10000);const j=JSON.parse(text);
 check(j&&Object.entries(AP_CLOSE_BASIS).every(([k,v])=>j[k]===v)&&j.recordedAt===AP_CLOSE_RECEIPT.recordedAt&&j.retrievedOn===AP_CLOSE_RECEIPT.retrievedOn&&exactRows(j.rows));
 return j.rows.map(r=>({...r}));
}
export function apCloseComparisonRows(s){
 if(s?.status!=='ready'||!exactRows(s.rows))return null;
 return s.rows.map((v,i)=>({c:AP_CLOSE_SPECS[i],values:[v.close]}));
}
export function createApCloseReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'AP 종가 보도 개인 파일 미선택',rows:null,readAt:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'AP 종가 보도 개인 파일 해제',rows:null,readAt:null});};
 async function open(file){
  const g=++gen;publish({status:'loading',message:'AP 보도 판본 확인 중…',rows:null,readAt:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===AP_CLOSE_RECEIPT.bytes);
   const b=await file.arrayBuffer();check(b.byteLength===file.size);const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');check(hash===AP_CLOSE_RECEIPT.sha);
   const rows=parseApClose(new TextDecoder('utf-8',{fatal:true}).decode(b)),at=now();check(at.getTime()>=Date.parse(AP_CLOSE_RECEIPT.recordedAt));
   if(g===gen)publish({status:'ready',message:'AP 종가 보도 2건 원판 확인 · 공식 EOD 대조 전',rows,readAt:at.toISOString()});
  }catch{if(g===gen)publish({status:'error',message:'AP 파일 판본·일자·지수 불일치 · 미표시',rows:null,readAt:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'AP 12/28 종가 보도 · 공식 EOD/트래커/정기 갱신 별도 · 장치 읽기 '+state.readAt:null};
}

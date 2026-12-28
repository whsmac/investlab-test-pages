// B168: two individual public observations, not a continuous ICE history.
// No source values in the repository, no network, DB, or acceptance.
export const HY_BOUNDARY_RECEIPT=Object.freeze({sha:'6a2e30a23155471769d5b28fe41dc1a1aa8a59ebdbe0f8a1921377cbfa49d88d',bytes:1160,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T17:41:23Z'});
export const HY_BOUNDARY_SOURCES=Object.freeze([
 Object.freeze({asOf:'2023-12-22',source:'Equibles',url:'https://equibles.com/economicdata/bamlh0a0hym2/2023-12-22',publicationDate:null,previousAsOf:'2023-12-21',nextAsOf:'2023-12-26',proof:'public-secondary-observation'}),
 Object.freeze({asOf:'2026-12-24',source:'ALFRED / ICE Data Indices, LLC',url:'https://alfred.stlouisfed.org/release?rd=2026-12-25&rid=209',publicationDate:'2026-12-25',previousAsOf:null,nextAsOf:null,proof:'public-release-observation'})
]);
const check=ok=>{if(!ok)throw Error('HY 비교 참고판 확인 실패');};
export function parseHyBoundaryReport(text){
 check(typeof text==='string'&&text.length<=10_000);const j=JSON.parse(text);
 check(j?.format==='INVESTLAB_HY_OAS_BOUNDARY_REPORTS_V1'&&j.retrievedOn===HY_BOUNDARY_RECEIPT.retrievedOn&&j.recordedAt===HY_BOUNDARY_RECEIPT.recordedAt&&j.series==='BAMLH0A0HYM2'&&j.unit==='%'&&j.classification==='reported-observation'&&Array.isArray(j.rows)&&j.rows.length===2);
 const rows=j.rows.map((v,i)=>{const s=HY_BOUNDARY_SOURCES[i];check(v&&Object.entries(s).every(([k,x])=>v[k]===x)&&Number.isFinite(v.value)&&v.value>=0&&Number(v.value.toFixed(2))===v.value);return {...s,value:v.value};});
 // Calendar three-year target is a Sunday; secondary source lists next observation 12/26.
 // This is a distinct two-point comparison, never an inserted CSV row or official period result.
 return {rows,target:'2023-12-24',changeBp:Math.round(rows[1].value*100)-Math.round(rows[0].value*100),exactContinuous:false};
}
export function createHyBoundaryReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 HY 기준점 자료 미선택',readAt:null,data:null};const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 HY 기준점 자료 해제',readAt:null,data:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 HY 기준점 판본 확인 중…',readAt:null,data:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===HY_BOUNDARY_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===HY_BOUNDARY_RECEIPT.sha);
   const data=parseHyBoundaryReport(new TextDecoder('utf-8',{fatal:true}).decode(b)),at=now();check(at.toISOString().slice(0,10)>=data.rows[1].asOf);
   if(g===gen)publish({status:'ready',message:'B168 고정 참고판 확인 · 이전 기준점은 2차 자료',readAt:at.toISOString(),data});
  }catch{if(g===gen)publish({status:'error',message:'HY 기준점 판본·대상·기준일 불일치 · 표시하지 않음',readAt:null,data:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'HY 3년 기준점 참고 비교 2관측 · 이전 2차/최신 ALFRED 공개판 · 공식 연속 이력/갱신 아님 · 장치 읽기 '+state.readAt:null};
}

// B165: earlier reported Goldman US-equity one-week conditional estimates.
// Report dates are not model observation dates or actual trading dates.
export const CTA_PRIOR_RECEIPT=Object.freeze({sha:'2411daa7082b740710c0fcc2643584b35dbedd52f283c7921ffcf072bea4a550',bytes:2804,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T17:13:21Z'});
export const CTA_PRIOR_SOURCES=Object.freeze([
 Object.freeze({"publishedOn":"2026-10-13","url":"https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-131026","pageBytes":106372,"pageSha256":"ed28121826f58b7f8673256983607dcab467b103152875e12bad9fb8d43e0705","originalMemoDate":null,"modelAsOfDate":null,"shockPct":null,"scenarioBasis":"magnitude-not-stated"}),
 Object.freeze({"publishedOn":"2026-11-17","url":"https://www.tickmill.com/blog/institutional-insights-goldman-sachs-us-equity-positioning-levels-171126","pageBytes":106366,"pageSha256":"18b9954dfaec46dbd924af2f898c6e0bbb735d08bf667dd3e9b33c10f9b3da2c","originalMemoDate":null,"modelAsOfDate":null,"shockPct":null,"scenarioBasis":"magnitude-not-stated"}),
 Object.freeze({"publishedOn":"2026-12-01","url":"https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-positioning-key-levels-11226/","pageBytes":100534,"pageSha256":"b750133b22cfd5864ae405e18dff5a60d42c905b330f2df19785c4a36aad13e8","originalMemoDate":null,"modelAsOfDate":null,"shockPct":1.62,"scenarioBasis":"one-standard-deviation"})
]);

const scenarios=Object.freeze(['flat','up','down']);
const check=ok=>{if(!ok)throw Error('CTA 이전 조건부 보고 판본 확인 실패');};
export function parseCtaPriorReport(text){
 const r=CTA_PRIOR_RECEIPT;check(typeof text==='string'&&text.length<=100_000);
 const j=JSON.parse(text);
 check(j?.format==='INVESTLAB_CTA_US_WEEKLY_PRIOR_REPORTS_V1'&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&j.source==='Tickmill'&&j.author==='Patrick Munnelly'&&j.modelProvider==='Goldman Sachs'&&j.market==='US equities'&&j.horizon==='1w'&&j.unit==='USD billion'&&j.classification==='reported-model-conditional-forecast'&&Array.isArray(j.rows)&&j.rows.length===CTA_PRIOR_SOURCES.length);
 return j.rows.map((v,i)=>{
  const s=CTA_PRIOR_SOURCES[i];check(v&&Object.entries(s).every(([k,x])=>v[k]===x)&&Array.isArray(v.scenarios)&&v.scenarios.length===3);
  const entries=v.scenarios.map((entry,k)=>{
   const digits=i===0&&k===2?3:2;
   check(entry?.scenario===scenarios[k]&&Number.isFinite(entry.valueUsdBillion)&&entry.reportedDecimalPlaces===digits&&Number(entry.valueUsdBillion.toFixed(digits))===entry.valueUsdBillion);
   return {scenario:entry.scenario,valueUsdBillion:entry.valueUsdBillion,reportedDecimalPlaces:digits};
  });
  return {...s,scenarios:entries};
 });
}
export function createCtaPriorReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 CTA 이전 보고 미선택',readAt:null,rows:null};const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 CTA 이전 보고 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 CTA 보고 판본 확인 중…',readAt:null,rows:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===CTA_PRIOR_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===CTA_PRIOR_RECEIPT.sha);
   const rows=parseCtaPriorReport(new TextDecoder('utf-8',{fatal:true}).decode(b));if(g===gen)publish({status:'ready',message:'B165 고정 개인 참고 판본 확인 · Goldman 원메모 미확인',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'CTA 보고 판본·대상·기간·가정 불일치 · 표시하지 않음',readAt:null,rows:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'CTA 이전 미국 1주 조건부 전망 · 보도 3판/9건 · 실제 거래/원메모 날짜/공식 갱신 아님 · 장치 읽기 '+state.readAt:null};
}

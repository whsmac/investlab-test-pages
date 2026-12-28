// B184: two further public reports; no original memo, actual trade or reconstructed conditions.
export const CTA_ADDITIONAL_RECEIPT=Object.freeze({sha:'47207d3ce2ca18d931a22176404228309087de7bb6762f5f691b0e06f58675f7',bytes:2933,retrievedOn:'2026-12-29',recordedAt:'2026-12-28T21:01:48Z',facts:7});
export const CTA_ADDITIONAL_BASIS=Object.freeze({"format":"INVESTLAB_CTA_US_NOV03_DEC04_REPORTED_FORECASTS_V1","modelProvider":"Goldman Sachs","market":"US equities","unit":"USD billion","classification":"reported-model-conditional-forecast"});
export const CTA_ADDITIONAL_SOURCES=Object.freeze([
 Object.freeze({"id":"nov03","publisher":"Tickmill","author":"Patrick Munnelly","publishedOn":"2026-11-03","url":"https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-31126","evidenceUrl":"https://d1fyjtrsl71uh.cloudfront.net/collections/blog/0514f8e3-1d98-4658-b63c-5896c65b60c5.jpeg","evidenceKind":"publisher-infographic; up/down amounts only, shock unknown","originalMemoDate":null,"modelAsOfDate":null,"reportedReferenceDate":null,"reportedReferenceKind":null}),
 Object.freeze({"id":"dec04","publisher":"BTCC / Wall Street CN","author":"Li Jia","publishedOn":"2026-12-09","url":"https://www.btcc.com/en-CA/news/deep-article/15983","evidenceUrl":"https://img2.btuserlog.com/btcc/seoFile/20261208/618fe4a5-8cf6-49b3-9224-1a12c0f8fd11_1796740805494_5ec7f970.png","evidenceKind":"publisher chart dates Dec 4 for global and SP500; US total is article text only","originalMemoDate":null,"modelAsOfDate":null,"reportedReferenceDate":"2026-12-04","reportedReferenceKind":"reported Friday close (Robbie Stankard); original memo unknown"})
]);
export const CTA_ADDITIONAL_COORDS=Object.freeze([
 ...['1w','1m'].flatMap(horizon=>['flat','up','down'].map(scenario=>Object.freeze({sourceId:'nov03',horizon,scenario,condition:scenario==='flat'?'price-flat':'shock-magnitude-not-stated',reportedDecimalPlaces:2}))),
 Object.freeze({sourceId:'dec04',horizon:'1w',scenario:'flat',condition:'price-flat',reportedDecimalPlaces:1})
]);
const check=ok=>{if(!ok)throw Error('추가 CTA 공개 보도 판본 확인 실패');};
export function parseCtaAdditional(text){
 const r=CTA_ADDITIONAL_RECEIPT;check(typeof text==='string'&&text.length<=20000);const j=JSON.parse(text);
 check(j&&Object.entries(CTA_ADDITIONAL_BASIS).every(([k,v])=>j[k]===v)&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&Array.isArray(j.sources)&&j.sources.length===CTA_ADDITIONAL_SOURCES.length&&j.sources.every((v,i)=>v&&Object.entries(CTA_ADDITIONAL_SOURCES[i]).every(([k,x])=>v[k]===x))&&Array.isArray(j.rows)&&j.rows.length===r.facts);
 return j.rows.map((v,i)=>{const c=CTA_ADDITIONAL_COORDS[i];check(v&&Object.entries(c).every(([k,x])=>v[k]===x)&&Number.isFinite(v.valueUsdBillion)&&Number(v.valueUsdBillion.toFixed(c.reportedDecimalPlaces))===v.valueUsdBillion);return {...c,valueUsdBillion:v.valueUsdBillion};});
}
export function ctaAdditionalSpec(c){
 if(c.condition!=='price-flat'||c.scenario!=='flat')return null;
 const s=CTA_ADDITIONAL_SOURCES.find(v=>v.id===c.sourceId);if(!s)return null;
 return Object.freeze({id:'algo_buying',label:'미국 주식 '+(c.horizon==='1w'?'1주':'1개월')+' · 횡보 (가격 횡보)'+(s.reportedReferenceDate?' · 보도상 '+s.reportedReferenceDate+' 종가':''),source:s.publisher+' · Goldman Sachs 모델 추정(보고)',unit:'USD billion',kind:'scenario-estimate',target:'US equities · '+c.horizon,asOf:null,sourceDate:s.publishedOn,dateKind:'보도일',url:s.url});
}
export const CTA_ADDITIONAL_COMPARE_SPECS=Object.freeze(CTA_ADDITIONAL_COORDS.map(ctaAdditionalSpec).filter(Boolean));
export function createCtaAdditionalReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'추가 CTA 개인 보고 미선택',readAt:null,rows:null};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'추가 CTA 개인 보고 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'추가 CTA 보고 판본 확인 중…',readAt:null,rows:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===CTA_ADDITIONAL_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');check(sha===CTA_ADDITIONAL_RECEIPT.sha);
   const rows=parseCtaAdditional(new TextDecoder('utf-8',{fatal:true}).decode(b)),at=now();check(new Date(at.getTime()+9*3600000).toISOString().slice(0,10)>=CTA_ADDITIONAL_RECEIPT.retrievedOn);
   if(g===gen)publish({status:'ready',message:'B184 개인 CTA 보도 7건 확인 · 원메모 미확인',readAt:at.toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'추가 CTA 판본/기간/가정 불일치 · 표시하지 않음',readAt:null,rows:null});}}
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'CTA 미국 주식 1주·1개월 추가 보도 7개(횡보3·가정 폭 미기재4) · 실제 거래/공식 갱신 아님 · 장치 읽기 '+state.readAt:null};
}

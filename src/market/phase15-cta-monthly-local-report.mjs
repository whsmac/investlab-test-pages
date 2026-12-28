// B178: private report coordinates, never actual trading or original memo dates.
export const CTA_MONTHLY_PRIOR_RECEIPT=Object.freeze({"sha":"41640caa336ae4cb2c0068438c0c4b1a32fc2ddb4cd484d8c5eee5f5290b3d2f","bytes":3559,"retrievedOn":"2026-12-29","recordedAt":"2026-12-28T19:53:05Z"});
export const CTA_MONTHLY_PRIOR_SOURCES=Object.freeze([
 Object.freeze({"publishedOn":"2026-10-13","url":"https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-131026","originalMemoDate":null,"modelAsOfDate":null,"conditionEvidenceUrl":"https://d1fyjtrsl71uh.cloudfront.net/collections/blog/i-f04829f1bdf1e79deb5d4e50c029cd70846f2c6b00d6427ab6a28632bcdb8dce.png","conditionEvidenceKind":"publisher-reproduced-scenario-table","upSd":2,"downSd":2.5,"shockPct":null,"scenarioBasis":"asymmetric-standard-deviation","reportAsOfDate":null,"reportAsOfKind":null,"aggregateRoundingMatches":6}),
 Object.freeze({"publishedOn":"2026-11-17","url":"https://www.tickmill.com/blog/institutional-insights-goldman-sachs-us-equity-positioning-levels-171126","originalMemoDate":null,"modelAsOfDate":null,"conditionEvidenceUrl":"https://d1fyjtrsl71uh.cloudfront.net/collections/blog/i-d4908d458e03ff970700874028d2e81a1a294f2017ef09fa574d71f45de619c1.png","conditionEvidenceKind":"publisher-reproduced-scenario-table","upSd":2,"downSd":2.5,"shockPct":null,"scenarioBasis":"asymmetric-standard-deviation","reportAsOfDate":null,"reportAsOfKind":null,"aggregateRoundingMatches":6}),
 Object.freeze({"publishedOn":"2026-12-01","url":"https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-positioning-key-levels-11226/","originalMemoDate":null,"modelAsOfDate":null,"conditionEvidenceUrl":"https://d1fyjtrsl71uh.cloudfront.net/collections/blog/image_cmf5fncmf5fncmf5.jpeg","conditionEvidenceKind":"publisher-article-and-infographic","upSd":1,"downSd":1,"shockPct":3.78,"scenarioBasis":"one-standard-deviation","reportAsOfDate":"2026-11-30","reportAsOfKind":"publisher-infographic-close","aggregateRoundingMatches":null})
]);
// Reuse the supplemental table evidence for the immutable B165 weekly receipt.
// The 1-week and 1-month percentage shocks are not interchangeable.
export function ctaScenarioEvidence(report,horizon){
 const s=CTA_MONTHLY_PRIOR_SOURCES.find(x=>x.url===report.url&&x.publishedOn===report.publishedOn);
 if(!s)return null;
 if(horizon==='1m')return s;
 if(horizon==='1w'&&s.aggregateRoundingMatches===6)return s;
 return null;
}
export function ctaConditionLabel(report,horizon){
 const s=ctaScenarioEvidence(report,horizon);
 if(s?.shockPct===null)return '상승 +'+s.upSd+' 표준편차 / 하락 -'+s.downSd+' 표준편차 (% 미기재)';
 const shock=horizon==='1w'?report.shockPct:s?.shockPct;
 return Number.isFinite(shock)?'상승·하락 가정 ±'+shock+'% (1 표준편차)':'상승·하락 가정 폭 미기재';
}
const scenarios=['flat','up','down'];
const check=ok=>{if(!ok)throw Error('CTA 1개월 보도 판본 확인 실패');};
export function parseCtaMonthlyPriorReport(text){
 const r=CTA_MONTHLY_PRIOR_RECEIPT;
 check(typeof text==='string'&&text.length<=100000);const j=JSON.parse(text);
 check(j?.format==='INVESTLAB_CTA_US_MONTHLY_PRIOR_REPORTS_V1'&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&j.source==='Tickmill'&&j.author==='Patrick Munnelly'&&j.modelProvider==='Goldman Sachs'&&j.market==='US equities'&&j.horizon==='1m'&&j.unit==='USD billion'&&j.classification==='reported-model-conditional-forecast'&&Array.isArray(j.rows)&&j.rows.length===CTA_MONTHLY_PRIOR_SOURCES.length);
 return j.rows.map((v,i)=>{
  const s=CTA_MONTHLY_PRIOR_SOURCES[i];check(v&&Object.entries(s).every(([k,x])=>v[k]===x)&&Array.isArray(v.scenarios)&&v.scenarios.length===3);
  const entries=v.scenarios.map((v,k)=>{check(v?.scenario===scenarios[k]&&Number.isFinite(v.valueUsdBillion)&&v.reportedDecimalPlaces===2&&Number(v.valueUsdBillion.toFixed(2))===v.valueUsdBillion);return {scenario:v.scenario,valueUsdBillion:v.valueUsdBillion,reportedDecimalPlaces:2};});
  return {...s,scenarios:entries};
 });
}
export function createCtaMonthlyPriorReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 CTA 1개월 이전 보고 미선택',readAt:null,rows:null};const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 CTA 1개월 보고 해제',readAt:null,rows:null});};
 async function open(file){const g=++gen;publish({status:'loading',message:'개인 CTA 1개월 보고 확인 중…',readAt:null,rows:null});
  try{check(file&&typeof file.arrayBuffer==='function'&&file.size===CTA_MONTHLY_PRIOR_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===CTA_MONTHLY_PRIOR_RECEIPT.sha);
   const rows=parseCtaMonthlyPriorReport(new TextDecoder('utf-8',{fatal:true}).decode(b));if(g===gen)publish({status:'ready',message:'B178 고정 개인 참고 판본 확인 · 원메모 미확인',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'CTA 1개월 보고 판본·대상·기간·조건 불일치 · 표시하지 않음',readAt:null,rows:null});}
 }
 return {open,clear,view:()=>state,summary:()=>state.status==='ready'?'CTA 이전 미국 1개월 조건부 전망 · 보도 3판/9건 · 실제 거래/원메모 날짜/공식 갱신 아님 · 장치 읽기 '+state.readAt:null};
}

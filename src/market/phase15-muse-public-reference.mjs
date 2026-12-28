// B155 new public reported and model-derived facts, personal source file only.
// B142/B143 unchanged. Merely reported model forecasts are never actual flows.
export const MUSE_PUBLIC_RECEIPT=Object.freeze({
 sha:'f6b32ffb57bcae4fb9239baf9d63c57e865ddc0798bef5872bcffa1f922a2ec9',bytes:3640,count:5,ctaCount:3,hbmCount:2,
 retrievedOn:'2026-12-29',recordedAt:'2026-12-28T15:41:22.049Z'
});
const hedge='https://hedgeweek.com/news/hedge-funds-and-ctas-support-s-p-500-rebound-goldman-sachs-says';
const wall='https://www.bitget.com/news/detail/12560606265280';
const silicon='https://siliconanalysts.com/data/hbm-pricing';
export const MUSE_PUBLIC_SOURCES=Object.freeze({
 algo_buying:Object.freeze([hedge,wall]),
 hbm_price:Object.freeze([silicon,'https://siliconanalysts.com/data/hbm-pricing/methodology','https://siliconanalysts.com/market-data/hbm-pricing']),
 nasdaq100_growth_margin:Object.freeze(['https://chartrow.com/nasdaq-100/earnings','https://www.filings.report/indices/nasdaq-100'])
});
const check=ok=>{if(!ok)throw Error('개인 추가 공개 사실 판본 확인 실패');};
const text=s=>typeof s==='string'&&s.length>0&&s.length<=600;
const ctaKeys=Object.freeze([
 ['flat-context',hedge,null],['down',wall,'2026-12-21'],['up',wall,'2026-12-21']
]);
const hbmKeys=Object.freeze(['revenue-implied','contract-per-stack']);
export function parseMusePublicReference(text0){
 check(typeof text0==='string'&&text0.length<=100_000);
 const j=JSON.parse(text0),r=MUSE_PUBLIC_RECEIPT;
 check(j?.format==='INVESTLAB_MUSE_PUBLIC_REFERENCE_V1'&&j.batch==='B155'&&j.retrievedOn===r.retrievedOn&&j.recordedAt===r.recordedAt&&Array.isArray(j.rows)&&j.rows.length===r.count);
 const rows=j.rows.map((f,i)=>{
  check(f&&text(f.edition)&&text(f.source)&&text(f.note));
  if(i<3){
   const [scenario,url,hint]=ctaKeys[i];
   check(f.id==='algo_buying'&&f.horizon==='1m'&&f.scenario===scenario&&f.url===url&&f.memoDate===null&&f.memoDateHint===hint&&f.publishedOn==='2026-12-22'&&f.target==='미국 주식'&&f.classification==='reported-conditional-model-forecast'&&f.unit==='USD billion'&&Number.isFinite(f.value));
   return {id:f.id,edition:f.edition,source:f.source,url:f.url,publishedOn:f.publishedOn,memoDate:null,memoDateHint:hint,target:f.target,horizon:f.horizon,scenario,classification:f.classification,value:f.value,unit:f.unit,note:f.note};
  }
  const basis=hbmKeys[i-3];
  check(f.id==='hbm_price'&&f.source==='Silicon Analysts 자체 모델'&&f.url===silicon&&f.basis===basis&&f.sourcePeriod==='2026-07'&&f.publishedOn===null&&f.targetPeriod==='CY2026'&&f.product==='HBM3E'&&f.classification==='provider-model-estimate'&&f.unit==='USD/GB'&&[f.lower,f.representative,f.upper].every(Number.isFinite)&&f.lower>0&&f.lower<=f.representative&&f.representative<=f.upper);
  return {id:f.id,edition:f.edition,source:f.source,url:f.url,sourcePeriod:f.sourcePeriod,publishedOn:null,targetPeriod:f.targetPeriod,product:f.product,basis,classification:f.classification,unit:f.unit,lower:f.lower,representative:f.representative,upper:f.upper,note:f.note};
 });
 // Only the three new monthly coordinates and two distinct model bases are
 // allowed. Earlier 1-week CTA, HBM spot/ASP/report facts stay untouched.
 return rows;
}
export function createMusePublicReferenceReader({onChange=()=>{},now=()=>new Date()}={}){
 let gen=0,state={status:'idle',message:'개인 추가 공개 참고 파일 미선택',readAt:null,rows:[]};
 const publish=s=>{state=s;onChange();};
 const clear=()=>{gen++;if(state.status!=='idle')publish({status:'idle',message:'개인 추가 공개 참고 자료 해제',readAt:null,rows:[]});};
 async function open(file){const g=++gen;publish({status:'loading',message:'확인 판본·기간·정의 검증 중…',readAt:null,rows:[]});
  try{
   check(file&&typeof file.arrayBuffer==='function'&&file.size===MUSE_PUBLIC_RECEIPT.bytes);const b=await file.arrayBuffer();check(b.byteLength===file.size);
   const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),n=>n.toString(16).padStart(2,'0')).join('');check(sha===MUSE_PUBLIC_RECEIPT.sha);
   const rows=parseMusePublicReference(new TextDecoder('utf-8',{fatal:true}).decode(b));
   if(g===gen)publish({status:'ready',message:'B155 실제 확인 판본 SHA 일치 · 개인 참고 자료',readAt:now().toISOString(),rows});
  }catch{if(g===gen)publish({status:'error',message:'확인 판본·모델 정의·기간 불일치 · 표시하지 않음',readAt:null,rows:[]});}
 }
 return {open,clear,view(id){return {...state,rows:state.rows.filter(r=>r.id===id)};},summary(id){if(state.status!=='ready')return null;
  return id==='algo_buying'?'개인 GS CTA 1개월 조건부 보도 3건 · 정확 메모일 미확인 · 실제 매수 아님 · 장치 읽기 '+state.readAt:id==='hbm_price'?'개인 Silicon Analysts 자체 모델 2개 기준 · 2026-07 표시 · 실제 계약가격 아님 · 장치 읽기 '+state.readAt:null;
 }};
}

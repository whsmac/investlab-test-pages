import {aspAvailableAt} from './hbm.mjs';
import {creditAvailableAt} from './credit.mjs';
// Separate, fixed-vintage stress study. Never read the descriptive account
// projections or bind these older observations to live or historical models.
import cryptoMood from './reviewed-crypto.mjs';
import spot from './reviewed-spot.mjs';
import {sensitivity} from './session-risk.mjs';

const specs=[
 ['m2','연준 H.6 M2 계절조정','FED_H6_DDP_MONTHLY',18655,'2f3c4ef4afcbe12abb2fef335f5b78b96735dfa9fbdb71446d570a8f879c3316',
  '2026-09-01','2026-10-01',2,d=>d.series.FED_M2_SA_BILLIONS.rows],
 ['fed_assets','연준 H.4.1 총자산 수요일 잔액','FED_H41_OFFICIAL_XML',31566,'249f1ae22b1724bacd3ab77be5d3353ae771a46b3c9d316070c8518b94d52c95',
  '2026-11-04','2026-12-02',5,d=>d.rows],
 ['us2y','미국 재무부 2년물 명목 금리','UST_2026',10057,'3f1c4547f371356d83e552c59668034363a215c2ad65dfca58395e4b7c7349f1',
  '2026-11-06','2026-12-08',21,d=>d.series.UST_2Y]
];
const check=ok=>{if(!ok)throw Error('연구 판본 확인 불가');};

export async function macroDirections(files){
 check(files?.length===specs.length);
 const signals=[];
 for(const [id,source,code,size,digest,start,end,n,series] of specs){
  const matches=Array.from(files).filter(f=>f.size===size);
  check(matches.length===1);
  const bytes=await matches[0].arrayBuffer();
  check(bytes.byteLength===size);
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  check(hash===digest);
  const d=JSON.parse(new TextDecoder().decode(bytes));
  check(d.source===code&&d.retrieved_at.startsWith('2026-12-09T')&&d.first_available_at===null&&
   d.backtest_eligible===false&&d.modelEligible!==false&&!d.private);
  const rows=series(d),a=rows.at(-n),b=rows.at(-1);
  check(a[0]===start&&b[0]===end&&[a,b].every(r=>Number.isFinite(+r[1])&&+r[1]>0));
  const period=date=>id==='m2'?date.slice(0,7):date;
  signals.push({id,source,url:d.url,classification:'보고',previousDate:period(start),date:period(end),
   retrieved:d.retrieved_at.slice(0,10),sign:Math.sign(+b[1]-a[1])*(id==='us2y'?-1:1)});
 }
 return signals;
}

export function macroEdition(risk){
 const edition=['v17','v18','v19','v20'].includes(risk?.version)?{count:24,at:aspAvailableAt}:['v15','v16'].includes(risk?.version)?{count:23,at:creditAvailableAt}:risk?.version==='v11'?{count:20,at:spot.availableAt}:
  ['v12','v13','v14'].includes(risk?.version)?{count:21,at:cryptoMood.availableAt}:null;
 return edition&&risk.total===edition.count+7?edition:null;
}

export async function macroStudy(risk,session,files,now=new Date()){
 const edition=macroEdition(risk);
 check(edition&&risk.signals.length===7&&risk.results.length===2&&
  session?.length===2&&now.toISOString().slice(0,10)==='2026-12-29'&&now>=new Date(edition.at));
 const signals=await macroDirections(files);
 const results=['NDX','SPX'].map(symbol=>{
  const s=session.find(v=>v.symbol===symbol),r=risk.results.find(v=>v.symbol===symbol);
  check(r?.date==='2026-12-28'&&s?.date===r.date&&s.version===risk.version&&s.used===edition.count&&s.personal===7&&
   s.held===47-risk.total&&s.entries.length===47&&new Set(s.entries.map(v=>v.id)).size===47&&
   signals.every(v=>s.entries.some(e=>e.id===v.id&&e.usage==='양쪽 보류'))&&
   risk.signals.every(v=>s.entries.some(e=>e.id===v.id&&e.usage==='개인 비교 전용'))&&
   new Set(risk.signals.map(v=>v.id)).size===7&&r.path.length===10&&r.adjusted.length===10&&
   [r.base,...r.path,...r.adjusted].every(v=>Number.isFinite(v)&&v>0));
  // Recompute from the public path once, not from the already adjusted path.
  return {symbol,date:r.date,base:r.base,prior:r.adjusted,
   adjusted:sensitivity(r.base,r.path,[...risk.signals,...signals])};
 });
 return {signals,results,total:risk.total+signals.length,held:session[0].held-signals.length};
}

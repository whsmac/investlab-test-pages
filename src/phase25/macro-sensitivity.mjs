import {validDay} from '../market/phase15-model.mjs';
import {dramAvailableAt} from './dram-confirmation.mjs';
import {valuationWindow,valuationAvailableAt} from './valuation-signal.mjs';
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

// Optional older Treasury snapshots extend only the reference sample.
// They never supply a second vote or replace the 2026 observation.
const history=[
 ['UST_ARCHIVE',349087,'0215675660cb8a04e2a8ace8a166a5ab4faa93a7f8a7904bd4ae4a03d2307957'],
 ['UST_2025',10651,'37e420774973f3dd65d46f2d2dd16f17f9c99e2cbf43dce6d79a9b5063fd36a6']
];
async function verified(file,code,size,digest){
 const bytes=await file.arrayBuffer();
 check(bytes.byteLength===size);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 check(hash===digest);
 const d=JSON.parse(new TextDecoder().decode(bytes));
 check(d.source===code&&d.retrieved_at.startsWith('2026-12-09T')&&d.first_available_at===null&&
  d.backtest_eligible===false&&d.modelEligible!==false&&!d.private);
 return d;
}

// Measure magnitude against earlier, non-overlapping equal-length moves.
// Ties get half credit. Never cross a known definition break.
export function relativeMove(rows,step,delta){
 const end=rows.length-1,base=end-step;
 check(Number.isInteger(step)&&step>0&&base>=0);
 const magnitude=Math.abs(delta(rows[base],rows[end]));
 let count=0,score=0,i=base;
 for(;i>=step;i-=step){
  const past=Math.abs(delta(rows[i-step],rows[i]));
  check(Number.isFinite(past));
  score+=Number(past<magnitude)+.5*Number(past===magnitude);
  count++;
 }
 check(Number.isFinite(magnitude));
 return {from:rows[i][0],through:rows[base][0],count,rank:count>=10?score/count:null};
}

// v30 local comparison. A reversal increases distance travelled but
// never adds a vote. One monthly interval gives no extra information.
export function moveContinuity(rows){
 check(rows.length>=2&&rows.every(([date,value],i)=>Number.isFinite(+value)&&
  +value>0&&(!i||rows[i-1][0]<date)));
 let distance=0,reversals=0,last=0;
 for(let i=1;i<rows.length;i++){
  const move=rows[i][1]-rows[i-1][1];
  distance+=Math.abs(move);
  if(last*move<0)reversals++;
  if(move)last=move;
 }
 const net=Math.abs(rows.at(-1)[1]-rows[0][1]);
 return {intervals:rows.length-1,reversals,ratio:distance?Math.min(1,net/distance):0};
}

// The long leg is corroboration for the short leg, never a second vote.
// Require the exact same 21 Treasury observations, with no interpolation.
export function curveCheck(short,long){
 const a=short?.slice(-21),b=long?.slice(-21);
 if(a?.length!==21||b?.length!==21||a.some(([date,v],i)=>date!==b[i][0]||
    !Number.isFinite(Date.parse(date))||![v,b[i][1]].every(x=>Number.isFinite(x)&&x>0)||
    i&&!(date>a[i-1][0]&&Date.parse(date)-Date.parse(a[i-1][0])<=4*86400000)))return null;
 const bp=rows=>Math.round(100*(rows.at(-1)[1]-rows[0][1]));
 const shortBp=bp(a),longBp=bp(b);
 return {shortBp,longBp,spreadBp:longBp-shortBp,ratio:shortBp?Math.max(0,Math.min(1,longBp/shortBp)):0};
}

export function curveProjection(base,path,signals){
 if(!signals.some(s=>s.id==='us2y'&&s.curve))return null;
 return scaleByStrength(base,path,curveSignals(signals),true);
}

export function curveSignals(signals){
 return signals.map(s=>{
  if(s.id!=='us2y')return s;
  check(s.curve&&s.continuity&&!s.curveApplied&&s.curve.shortBp===s.change&&Number.isFinite(s.curve.ratio)&&s.curve.ratio>=0&&s.curve.ratio<=1);
  return {...s,curveApplied:true,continuity:{...s.continuity,ratio:s.continuity.ratio*s.curve.ratio}};
 });
}

export async function macroDirections(files,partial=false){
 check(files?.length>0&&files.length<=5);
 const chosen=new Map(Array.from(files,f=>[f.size,f]));
 const extras=history.filter(([,size])=>chosen.has(size));
 const present=specs.filter(row=>chosen.has(row[3]));
 check(chosen.size===files.length&&present.length>0&&(partial||present.length===3)&&
  chosen.size===present.length+extras.length&&(!extras.length||chosen.has(10057)&&chosen.has(10651)));
 const earlier=[];
 for(const [code,size,digest] of extras)earlier.push(await verified(chosen.get(size),code,size,digest));
 const signals=[];
 for(const [id,source,code,size,digest,start,end,n,series] of present){
  const d=await verified(chosen.get(size),code,size,digest);
  const rows=series(d),a=rows.at(-n),b=rows.at(-1);
  check(a[0]===start&&b[0]===end&&[a,b].every(r=>Number.isFinite(+r[1])&&+r[1]>0));
  const prior=rows.at(1-2*n);
  check(prior&&prior[0]<start&&Number.isFinite(+prior[1])&&+prior[1]>0);
  const delta=(x,y)=>id==='us2y'?Math.round((+y[1]-x[1])*100):100*(+y[1]/x[1]-1);
  const period=date=>id==='m2'?date.slice(0,7):date;
  const archives=id==='us2y'?earlier:[];
  const floor={m2:'2026-07-01',fed_assets:'2021-12-06',us2y:'2021-12-06'}[id];
  const sample=[...archives,d].flatMap(series).filter(r=>r[0]>=floor);
  check(sample.every(([date,value],i)=>Number.isFinite(+value)&&+value>0&&(!i||date>sample[i-1][0])));
  const strength=relativeMove(sample,n-1,delta);
  signals.push({id,source,strength,run:recentRun(id,sample),curve:id==='us2y'?curveCheck(rows,d.series.UST_10Y):null,continuity:moveContinuity(rows.slice(-n)),historyUrls:archives.map(r=>r.url),url:d.url,classification:'보고',previousDate:period(start),date:period(end),
   earlier:period(prior[0]),previousSign:Math.sign(+a[1]-prior[1])*(id==='us2y'?-1:1),
   priorChange:delta(prior,a),change:delta(a,b),changeUnit:id==='us2y'?'bp':'%',
   retrieved:d.retrieved_at.slice(0,10),sign:Math.sign(+b[1]-a[1])*(id==='us2y'?-1:1)});
 }
 return signals;
}

export function macroEdition(risk){
 const edition=['v99','v118'].includes(risk?.version)?{count:25,at:dramAvailableAt}:risk?.version==='v90'?{count:25,at:valuationAvailableAt}:['v17','v18','v19','v20','v21','v22','v24','v25','v26','v27','v29','v31','v32','v43','v47','v52','v54','v59','v63','v67','v73','v79','v86','v132'].includes(risk?.version)?{count:24,at:aspAvailableAt}:['v15','v16'].includes(risk?.version)?{count:23,at:creditAvailableAt}:risk?.version==='v11'?{count:20,at:spot.availableAt}:
  ['v12','v13','v14'].includes(risk?.version)?{count:21,at:cryptoMood.availableAt}:null;
 return edition&&risk.total===edition.count+7?edition:null;
}

export async function macroStudy(risk,session,files,now=new Date()){
 const edition=macroEdition(risk);
 check(edition&&(!['v90','v99','v118'].includes(risk.version)||valuationWindow(now))&&risk.signals.length===7&&risk.results.length===2&&
  session?.length===2&&now.toISOString().slice(0,10)==='2026-12-29'&&now>=new Date(edition.at));
 const signals=await macroDirections(files,['v21','v22','v24','v25','v26','v27','v29','v31','v32','v43','v47','v52','v54','v59','v63','v67','v73','v79','v86','v132','v90','v99','v118'].includes(risk.version));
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
   run:runProjection(r.base,r.path,risk.signals,signals),
   curve:curveProjection(r.base,r.path,[...risk.signals,...signals]),
   continuous:scaleByStrength(r.base,r.path,[...risk.signals,...signals],true),
   scaled:scaleByStrength(r.base,r.path,[...risk.signals,...signals]),
   adjusted:sensitivity(r.base,r.path,[...risk.signals,...signals])};
 });
 return {signals,results,total:risk.total+signals.length,held:session[0].held-signals.length};
}

// Separate what-if study. Give an older reading its full vote only if
// the previous equal-length change had the same direction.
export function localProjection(coverage,path,last,signals){
 const used=new Set(coverage.used.map(r=>r.id));
 check(coverage.cross&&coverage.events?.other&&!coverage.hold&&used.size===coverage.used.length&&
  signals.length>0&&signals.length<=3&&new Set(signals.map(r=>r.id)).size===signals.length&&
  signals.every(s=>specs.some(([id])=>s.id===id)&&!used.has(s.id)&&s.retrieved<=last.date&&
   [-1,0,1].includes(s.sign)&&[-1,0,1].includes(s.previousSign))&&
  path.length===10&&[last.close,...path.map(p=>p.close)].every(n=>Number.isFinite(n)&&n>0));
 const stable=signals.map(s=>({...s,sign:s.sign===s.previousSign?s.sign:0}));
 const base=last.close,prior=path.map(r=>r.close);
 return {base,date:last.date,prior,all:sensitivity(base,prior,signals),
  run:runProjection(base,prior,[],signals),
  curve:curveProjection(base,prior,signals),
  continuous:scaleByStrength(base,prior,signals,true),
  scaled:scaleByStrength(base,prior,signals),adjusted:sensitivity(base,prior,stable),consistent:stable.filter(s=>s.sign!==0).length};
}

// Proposal for local stress comparisons only. Sparse series retain the
// earlier two-period agreement rule instead of estimating a percentile.
export function scaleByStrength(base,path,signals,continuous=false){
 check(signals.length>0&&signals.every(s=>[-1,0,1].includes(s.sign)&&
  (s.strength?.rank==null||Number.isFinite(s.strength.rank)&&s.strength.rank>=0&&s.strength.rank<=1)));
 const weights=signals.map(s=>signalWeight(s,continuous));
 return path.map(close=>{
  const move=close-base;
  const opposite=signals.reduce((sum,s,i)=>s.sign*move<0?sum+weights[i]:sum,0);
  return base+move*(1-opposite/(4*signals.length));
 });
}

// One local vote per verified source, with the same attenuation as v30.
export function signalWeight(s,continuous=true){
 const ratio=continuous&&s.continuity?s.continuity.ratio:1;
 const rank=s.strength?.rank??Number(!s.strength||s.sign===s.previousSign);
 check([ratio,rank].every(v=>Number.isFinite(v)&&v>=0&&v<=1));
 return ratio*rank;
}

// Three disjoint changes in one verified edition. An interruption ends
// the run even if an older interval had the same direction.
export function recentRun(id,sample){
 const step={m2:1,fed_assets:4,us2y:20}[id];
 if(!step||sample.length<3*step+1)return null;
 const rows=sample.slice(-3*step-1);
 if(id==='m2'&&rows[0][0]<'2026-07-01')return null;
 for(const [i,[date,value]] of rows.entries()){
  if(!validDay(date)||!Number.isFinite(+value)||+value<=0)return null;
  if(id==='m2'&&!date.endsWith('-01')||id==='fed_assets'&&new Date(date).getUTCDay()!==3)return null;
  if(!i)continue;
  const gap=(Date.parse(date)-Date.parse(rows[i-1][0]))/86400000;
  if(id==='m2'?gap<28||gap>31:id==='fed_assets'?gap!==7:gap<=0||gap>4)return null;
 }
 const signs=[1,2,3].map(i=>Math.sign(rows[i*step][1]-rows[(i-1)*step][1]));
 let count=0;
 for(let i=2;i>=0&&signs[2]&&signs[i]===signs[2];i--)count++;
 return {from:rows[0][0],signs,count};
}

export function archiveMode(signals,mode){
 check(['adjusted','scaled','continuous','curve','run'].includes(mode));
 const selected=mode==='curve'?curveSignals(signals):signals;
 return selected.map(s=>{
  const weight=mode==='adjusted'?1:mode==='run'?s.run?.count/3:signalWeight(s,mode!=='scaled');
  check(Number.isFinite(weight)&&weight>=0&&weight<=1);
  return {...s,archiveWeight:weight};
 });
}

function runProjection(base,path,personal,signals){
 if(!signals.every(s=>s.run))return null;
 const archive=archiveMode(signals,'run');
 return path.map(close=>{
  const move=close-base;
  const opposition=personal.filter(s=>s.sign*move<0).length+
   archive.reduce((sum,s)=>sum+(s.sign*move<0?s.archiveWeight:0),0);
  return base+move*(1-opposition/(4*(personal.length+archive.length)));
 });
}

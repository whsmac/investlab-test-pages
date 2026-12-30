import {snapshotRows,snapshotRange} from './walk-snapshots.mjs';
import {priorReceipt} from './walk-receipts.mjs';
import snapshot from './gap-snapshot.mjs';
import {directionProfile,similarityPanel} from './walk-similarity.mjs';
import {contractBounds,contractStudy} from './walk-contracts.mjs';
import {calibrationPanel} from './walk-calibration.mjs';
import {provenance,evidenceRows} from './walk-provenance.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {el,fold} from './ui.mjs';

const fixed=new Set(['us10y','usdkrw','wti','sp500','nasdaq100']);
const groups=new Map(trackerDefinitions.filter(r=>!fixed.has(r.id)).map(r=>[r.id,r.group]));
const sizes=new Map();
for(const g of groups.values())sizes.set(g,(sizes.get(g)??0)+1);

// Missing signals retain their slot. Never scale up a sparse group or fit
// the amplitude to the target day. Use only the 20 prior close changes.
export function directionalEstimate(history,forecast,votes){
 const closes=history.slice(-21);
 if(closes.length!==21||![...closes,forecast].every(v=>Number.isFinite(v)&&v>0))return null;
 const seen=new Set();
 let total=0;
 for(const [id,v] of votes){
  if(!groups.has(id)||seen.has(id)||![-1,0,1].includes(v))return null;
  seen.add(id);
  total+=v/sizes.get(groups.get(id));
 }
 const movement=closes.slice(1).reduce((s,x,i)=>s+Math.abs(x/closes[i]-1),0)/20;
 const value=forecast+closes.at(-1)*movement*total/sizes.size/4;
 return Number.isFinite(value)&&value>0?value:null;
}

// With fixed positive group weights, setting every missing vote to the
// same endpoint gives the exact extremes. An observed zero stays zero.
export function missingRange(history,forecast,inputs,cta){
 const present=new Set(inputs.map(([id])=>id));
 if(present.has('algo_buying'))return null;
 if(cta)present.add('algo_buying');
 const missing=[...groups.keys()].filter(id=>!present.has(id));
 const endpoint=sign=>{
  const votes=[...inputs,...missing.map(id=>[id,sign])];
  if(cta)votes.push(['algo_buying',sign<0?Math.min(...cta.votes):Math.max(...cta.votes)]);
  return directionalEstimate(history,forecast,votes);
 };
 const low=endpoint(-1),high=endpoint(1),close=history.at(-1);
 if(low==null||high==null||low>high)return null;
 return {low,high,missing:missing.length,value:low>close?low:high<close?high:close};
}

// Optional releases are included as a whole or neutralized in-place.
// Missing slots still span both signs. Replace the two contract slots
// together before filling gaps, so a replacement never gets a second vote.
export function releaseRange(inputs,edition,bound){
 const keys=new Map();
 for(const [id] of edition.optional){
  if(!/^(gpu_price|(cpi|ppi|pce)_(headline|core))$/.test(id))return null;
  keys.set(id,id.split('_')[0]);
 }
 const groups=[...new Set(keys.values())];
 let low=Infinity,high=-Infinity,next=false;
 for(let mask=0;mask<2**groups.length;mask++){
  const votes=inputs.map(([id,v])=>[id,keys.has(id)&&!(mask & 1<<groups.indexOf(keys.get(id)))?0:v]);
  const current=bound(votes);
  if(!current)return null;
  low=Math.min(low,current.low);
  high=Math.max(high,current.high);
  const forward=contractBounds(edition.contracts?.next,votes,(list,edge)=>bound(list)?.[edge]);
  if(forward){
   next=true;
   low=Math.min(low,forward.low);
   high=Math.max(high,forward.high);
  }
 }
 return {low,high,next,combinations:2**groups.length};
}

// Reuse the two CTA extremes and the same admitted set, removing all
// B690 alternatives together. Never treat missing inputs as observed zeros.
export function definitionCheck(history,forecast,inputs,admitted,cta,measure,now=Date.now()){
 if(!(now>=Date.parse(snapshot.preparedAt))||!gaps.has('algo_buying'))return null;
 const eligible=inputs.filter(([id])=>admitted.has(id));
 if(eligible.length+Number(admitted.has('algo_buying'))!==admitted.size)return null;
 const direct=eligible.filter(([id])=>!gaps.has(id));
 const without=directionalEstimate(history,forecast,direct);
 if(without==null)return null;
 const values=[without];
 if(admitted.has('algo_buying')&&cta?.votes?.length!==3)return null;
 for(const sign of admitted.has('algo_buying')?cta.votes:[null]){
  const v=directionalEstimate(history,forecast,sign==null?eligible:[...eligible,['algo_buying',sign]]);
  if(v==null)return null;
  values.push(v);
 }
 const low=Math.min(...values),high=Math.max(...values),close=history.at(-1);
 return {removed:admitted.size-direct.length,low,high,without:measure(without),
  common:measure(low>close?low:high<close?high:close)};
}

// Retrospective source-definition check, never a claim that the gap
// register itself was available at the simulated origin.
const gaps=new Map(snapshot.items.filter(r=>groups.has(r.id)&&r.required).map(r=>[r.id,r]));
export function sourceBounds(history,forecast,inputs,prior,measure,now=Date.now()){
 if(!(now>=Date.parse(snapshot.preparedAt))||!gaps.has('algo_buying'))return null;
 const retained=inputs.filter(([id])=>!gaps.has(id));
 const priorOnly=retained.filter(([id])=>prior.has(id));
 const range=missingRange(history,forecast,retained,null);
 const neutral=directionalEstimate(history,forecast,retained);
 const dated=directionalEstimate(history,forecast,priorOnly);
 if(!range||neutral==null||dated==null)return null;
 return {count:5+retained.length,priorCount:5+priorOnly.length,range,
  neutral:measure(neutral),dated:measure(dated),robust:measure(range.value)};
}

export function dailyCases(history,forecast,actual,w,used){
 if(!w.extension||!Number.isFinite(forecast)||forecast<=0)return null;
 if(w.last?(!Number.isFinite(actual)||actual<=0):actual!==undefined)return null;
 const evidence=provenance(w,used);
 const {edition,weekly,m2,mood,market}=w.extension;
 if(!evidence||(edition.cta&&edition.cta.votes.length!==3))return null;
 const inputs=[...w.votes,...market,...edition.votes,...edition.optional];
 for(const [id,v] of weekly?.votes??[]){
  if(id==='fed_assets'&&weekly.remainder==null)continue;
  inputs.push([id,id==='fed_assets'?weekly.remainder:v]);
 }
 if(m2)inputs.push(['m2',m2.sign]);
 if(mood!=null)inputs.push(['fear_greed',mood]);
 if(!inputs.length&&!edition.cta)return null;
 const rows=evidenceRows(w.origin,evidence,edition.cta?[...inputs,['algo_buying',0]]:inputs);
 if(!rows)return null;
 const prior=new Set(rows.filter(r=>['발표 보고','발표 추정'].includes(r.status)).map(r=>r.id));
 const close=history.at(-1);
 const measure=value=>({value,error:w.last?100*Math.abs(value/actual-1):null,direction:Math.sign(value-close)});
 // Keep public inputs fixed. Stress all other slots without treating
 // a missing publication date as evidence available at the origin.
 const reportedIds=new Set(rows.filter(r=>r.status==='발표 보고').map(r=>r.id));
 const reports=inputs.filter(([id])=>reportedIds.has(id));
 const estimate=directionalEstimate(history,forecast,reports);
 const bounds=missingRange(history,forecast,reports,null);
 if(!bounds||estimate==null)return null;
 const reported={...measure(estimate),count:5+reports.length,bounds,stable:bounds.low>close||bounds.high<close};
 const extra=rows.filter(row=>priorReceipt(row,w.origin)).map(r=>r.id);
 const available=new Set([...prior,...extra]);
 const ids=snapshotRows(rows,w.origin).map(r=>r.id).filter(id=>!available.has(id));
 const witnessed=new Set([...available,...ids]);
 const cases=[],received=[],snapshots=[];
 for(const sign of edition.cta?.votes??[null]){
  const votes=edition.cta?[...inputs,['algo_buying',sign]]:inputs;
  const dated=directionalEstimate(history,forecast,votes.filter(([id])=>prior.has(id)));
  const all=directionalEstimate(history,forecast,votes);
  const expanded=extra.length?directionalEstimate(history,forecast,votes.filter(([id])=>available.has(id))):dated;
  if(!dated||!all||!expanded)return null;
  const value=ids.length?directionalEstimate(history,forecast,votes.filter(([id])=>witnessed.has(id))):expanded;
  if(!value)return null;
  snapshots.push(value);
  received.push(expanded);
  const forward=contractBounds(edition.contracts?.next,votes,list=>directionalEstimate(history,forecast,list));
  cases.push({dated:measure(dated),all:measure(all),forward});
 }
 const range=missingRange(history,forecast,inputs,edition.cta);
 if(!range)return null;
 const sensitivity=releaseRange(inputs,edition,list=>missingRange(history,forecast,list,edition.cta));
 if(!sensitivity)return null;
 const lower=Math.min(sensitivity.low,reported.value,...cases.map(c=>c.dated.value));
 const upper=Math.max(sensitivity.high,reported.value,...cases.map(c=>c.dated.value));
 const consensus={...sensitivity,low:lower,high:upper,...measure(lower>close?lower:upper<close?upper:close)};
 const issues=new Map([...(w.issues??[]),...(edition.issues??[]),...(w.extension.issues??[])]);
 if(!edition.cta)issues.set('algo_buying','시작일 전 28일 내 단일 1개월 전망판 미확인');
 if(!m2)issues.set('m2','해당일에 적용 가능한 연준 H.6 발표판 미확인');
 if(weekly?.remainder==null)issues.set('fed_assets','같은 수요일의 총자산과 국채 잔액 차감 조건 미충족');
 for(const r of edition.contracts?.current??[]){
  if(r.signs.length!==1)issues.set(r.id,r.target+' 전망 '+r.low+'~'+r.high+'% · 방향 미확정');
 }
 const sourceCheck=sourceBounds(history,forecast,inputs,prior,measure);
 // Use the closest price to the close inside each CTA scenario interval.
 const conservative=values=>measure(Math.max(Math.min(...values),Math.min(close,Math.max(...values))));
 const receiptBounds=missingRange(history,forecast,inputs.filter(([id])=>available.has(id)),
  available.has('algo_buying')?edition.cta:null);
 if(!receiptBounds)return null;
 const snapshotBounds=ids.length?missingRange(history,forecast,inputs.filter(([id])=>witnessed.has(id)),
  witnessed.has('algo_buying')?edition.cta:null):receiptBounds;
 if(!snapshotBounds||snapshotBounds.missing+ids.length!==receiptBounds.missing)return null;
 const stress=ids.length?snapshotRange(ids,inputs.filter(([id])=>witnessed.has(id)),
  list=>missingRange(history,forecast,list,witnessed.has('algo_buying')?edition.cta:null)):
  {...snapshotBounds,combinations:1};
 if(!stress)return null;
 const definitions=definitionCheck(history,forecast,inputs,witnessed,edition.cta,measure);
 const snapshot={admitted:[...witnessed],definitions,ids,stress,bounds:snapshotBounds,estimate:conservative(snapshots)};
 const receipts={snapshot,extra,bounds:receiptBounds,dated:conservative(cases.map(c=>c.dated.value)),expanded:conservative(received)};
 return {receipts,sourceCheck,profile:directionProfile(used,inputs,prior,edition.cta),consensus,reported,contracts:edition.contracts,issues,range,robust:measure(range.value),withoutCTA:!edition.cta,settlement:actual,actual:w.last?Math.sign(actual-close):null,hold:measure(close),publicOnly:measure(forecast),cases,rows,
  count:rows.length,datedCount:5+prior.size};
}

// Compare scenarios without treating the correlated CTA paths as votes.
export function conflict(r){
 const estimates=r.cases.flatMap(c=>[c.dated,c.all]);
 const differs=estimates.some(m=>m.direction!==r.publicOnly.direction);
 const coverage=r.cases.some(c=>c.dated.direction!==c.all.direction);
 const conditional=['dated','all'].some(k=>new Set(r.cases.map(c=>c[k].direction)).size>1);
 return {differs,coverage,conditional};
}

export function dailySummary(rows,select){
 if(!rows.length||rows.some(r=>r.actual==null))return null;
 let error=0,hits=0,changed=0,up=0,down=0;
 for(const r of rows){
  const m=select(r);
  error+=m.error;
  if(r.actual===1)up++;
  if(r.actual===-1)down++;
  if(r.actual!==0&&m.direction===r.actual)hits++;
  if(m.direction!==r.publicOnly.direction)changed++;
 }
 return {error:error/rows.length,hits,changed,up,down};
}

function contractPanel(box,runs,pending){
 const section=fold(box,'제안 v289 · 다음 분기 메모리 계약가격 전망 비교');
 el(section,'small','TrendForce 일반 DRAM·NAND 전체의 전분기 대비 추정입니다. 서버 DRAM·기업용 SSD 단독 가격이나 실계약가와 구분합니다. 두 품목을 함께 교체하고 발표일이 추정 시작일보다 앞선 수치만 씁니다.');
 if(pending){
  const r=pending.results[0].daily;
  for(const x of r.contracts?.next??[]){
   el(section,'small',x.target+' '+x.label+' · '+x.date+' 발표 · '+x.low+'~'+x.high+'% 추정');
  }
  if(!r.cases[0].forward)el(section,'small','다음 분기 두 품목의 비교 가능한 발표판 미확인 · 교체 보류');
  else for(const {symbol,daily} of pending.results){
   const low=Math.min(...daily.cases.map(c=>c.forward.low));
   const high=Math.max(...daily.cases.map(c=>c.forward.high));
   el(section,'small',pending.origin+' 기준 '+symbol+' · 교체 후 다음 거래일 모의 추정 '+low.toFixed(2)+'~'+high.toFixed(2));
  }
 }
 const grid=el(section,'div');grid.className='risk-grid';
 for(const symbol of ['NDX','SPX']){
  const study=contractStudy(runs,symbol);
  if(!study)continue;
  const card=el(grid,'article'),{paths,count}=study;
  const span=(field,digits=5)=>{
   const values=paths.map(p=>p[field]);
   const a=Math.min(...values).toFixed(digits),b=Math.max(...values).toFixed(digits);
   return a===b?a:a+'~'+b;
  };
  el(card,'p',symbol+' · 같은 '+count+'일 평균 절대백분율오차');
  el(card,'small','단순 보유 '+span('hold')+'% · 공개 '+span('publicOnly')+'%');
  el(card,'small','현재 분기 '+span('current')+'% · 다음 분기 '+span('next')+'%');
  el(card,'small','다음 분기 적용 시 방향 일치 '+span('hits',0)+' / '+paths[0].eligible+'일');
 }
 el(section,'small','CTA 세 조건과 계약가격 범위 양 끝의 방향을 각각 고정한 사후 모의입니다. 실제 예측 성과에서 제외합니다.');
}

function rangePanel(box,runs,pending){
 const section=fold(box,'제안 v286 · 누락 자료에 따른 방향 변화');
 el(section,'small','전체 자료에서 빠진 지표에 가능한 최저·최고 방향을 가정하고 CTA 조건도 함께 비교합니다. 어느 쪽이든 같은 방향이면 종가에 가까운 추정을 쓰고, 방향이 갈리거나 보합이 가능하면 종가를 유지합니다. 실제 관측값이나 확률 구간으로 기록하지 않습니다.');
 const grid=el(section,'div');grid.className='risk-grid';
 for(const {symbol} of (pending??runs[0]).results){
  const read=r=>r.results.find(x=>x.symbol===symbol).daily;
  const card=el(grid,'article');el(card,'p',symbol);
  if(pending){
   const {range,robust}=read(pending);
   el(card,'small',pending.origin+' · 누락 '+range.missing+'개 · 모의 범위 '+range.low.toFixed(2)+'~'+range.high.toFixed(2)+' · '+['하락','판단 보류','상승'][robust.direction+1]);
  }
  const rows=runs.map(read);
  if(!rows.length)continue;
  const n=rows.filter(r=>!r.robust.direction).length;
  el(card,'small','최근 '+rows.length+'일 · 판단 보류 '+n+'일 · 실제 보합은 방향 비교에서 제외');
  for(const [key,label] of [['hold','단순 보유'],['publicOnly','공개'],['robust','누락 범위 반영']]){
   const m=dailySummary(rows,r=>r[key]);
   el(card,'small',label+' 평균 절대백분율오차 '+m.error.toFixed(5)+'%'+(key==='hold'?'':' · 방향 일치 '+m.hits+'/'+(m.up+m.down)));
  }
 }
}

export function dailyPanel(box,runs,total,pending,history=[]){
 if(pending){
  const panel=fold(box,'제안 v280 · '+pending.origin+' 종가 기준 다음 거래일 모의 추정');
  el(panel,'small','1.5 Yahoo Finance 최종 공통 종가 기준 · 사전 저장된 예측이 아니며 성과에서 제외합니다. '+(pending.results[0].daily.withoutCTA?'CTA 판본 미확인 · CTA 제외':'CTA 횡보 / 상승 / 하락 순입니다.'));
  const inputs=fold(panel,'제안 v294 · 기준일별 연준·물가·연간 전망 입력');
  el(inputs,'small','H.4.1은 두 주의 발표판이 모두 확인되면 발표 다음 날부터, 그 외에는 최소 14일 전 관측값으로 계산합니다. 물가 최초 발표판은 미확인입니다. Z.1 분기 추정은 대안 자료입니다.');
  const {rows}=pending.results[0].daily;
  for(const r of rows){
   if(!/^(fed_assets|fed_treasuries|bank_reserves|tga|m2|cpi_.+|ppi_.+|pce_.+|margin_debt|retail_buying|pension_buying|institutional_buying|hbm_price|nasdaq100_growth_margin|sp500_growth_margin)$/.test(r.id))continue;
   el(inputs,'small',[r.label,r.source,'기준 '+r.basis,r.kind,r.published?'발표 '+r.published:'발표일 미확인',r.id==='ppi_core'?'식품·에너지 제외 대안':''].filter(Boolean).join(' · '));
  }
  for(const {symbol,daily:r} of pending.results){
   const format=m=>m.value.toFixed(2)+' '+['하락','보합','상승'][m.direction+1];
   const risk=conflict(r);
   el(panel,'p',symbol+' · '+(risk.differs?'방향 충돌':'방향 일치')+(risk.coverage?' · 자료 범위에 따라 달라짐':'')+(risk.conditional?' · CTA 조건에 따라 달라짐':''));
   el(panel,'small','보고 종가 '+r.hold.value.toFixed(2)+' · 공개 추정 '+format(r.publicOnly));
   el(panel,'small','발표 확인 '+r.datedCount+'개 · '+r.cases.map(c=>format(c.dated)).join(' / '));
   el(panel,'small','전체 '+r.count+'개 · '+r.cases.map(c=>format(c.all)).join(' / '));
  }
 }else el(box,'small','최종 공통 종가 기준 다음 거래일 추정 보류 · 관측 구간 또는 발표판 조건 미충족');

 el(box,'small','1.5 Yahoo Finance 보고 종가 · 최근 최대 20거래일의 사후 모의입니다. 두 지수에 같은 날짜의 자료가 있는 '+runs.length+'일만 비교합니다. 자료·판본 조건 미충족 '+(total-runs.length)+'일은 제외했습니다. 화면 12 성과에 포함하지 않습니다.');
 if(!runs.length&&!pending)return;
 el(box,'small','공개 5개 추정에 나머지 42개의 그룹별 평균 방향을 같은 비중으로 더합니다. 최대 조정폭은 직전 20거래일 평균 절대수익률의 ¼이며 자료가 없으면 중립입니다. 발표 확인은 시작일 전 발표가 확인된 추가 자료만, 전체는 물가 판본·GPU 호가 등 추가 가정도 사용합니다.');
 reportPanel(box,runs,pending);
 sourcePanel(box,runs,pending);
 calibrationPanel(box,history,runs,pending);
 similarityPanel(box,history,runs,pending);
 rangePanel(box,runs,pending);
 contractPanel(box,runs,pending);
 const absent=r=>r.results[0].daily.withoutCTA;
 const cohorts=[['비교 가능',runs.filter(r=>!absent(r))],['제안 v285 · CTA 제외',runs.filter(absent)],['47개 모두 포함',runs.filter(r=>r.results.every(x=>x.daily.count===47))]];
 for(const [label,subset] of cohorts){
  if(!subset.length)continue;
  const section=fold(box,label+' · '+subset.length+'일');
  const grid=el(section,'div');grid.className='risk-grid';
  for(const [i,{symbol}] of subset[0].results.entries()){
   const rows=subset.map(r=>r.results[i].daily);
   const card=el(grid,'article');
   const {up,down}=dailySummary(rows,r=>r.hold);
   el(card,'p',symbol+' · 실제 상승 '+up+' / 하락 '+down+' / 보합 '+(rows.length-up-down));
   const divergent=rows.filter(r=>conflict(r).differs);
   el(card,'small','제안 v281 · 공개와 하나 이상의 확장 추정 방향이 달랐던 날 '+divergent.length+'일');
   const show=(name,select)=>{
    const m=dailySummary(rows,select);
    el(card,'small',name+' · 평균 절대백분율오차 '+m.error.toFixed(5)+'%'+(name==='단순 보유'?'':' · 방향 일치 '+m.hits+'/'+(up+down)+' · 공개 대비 방향 변경 '+m.changed+'회'));
   };
   show('단순 보유',r=>r.hold);show('공개',r=>r.publicOnly);
   if(rows[0].withoutCTA){
    show('발표 확인 · CTA 제외',r=>r.cases[0].dated);
    show('전체 · CTA 제외',r=>r.cases[0].all);
    continue;
   }
   for(const [j,cta] of ['횡보','상승','하락'].entries()){
    show('발표 확인 · CTA '+cta,r=>r.cases[j].dated);
    show('전체 · CTA '+cta,r=>r.cases[j].all);
   }
  }
 }
 const dates=fold(box,'시작일별 입력과 출처');
 for(const r of pending?[pending,...runs]:runs){
  const {count,datedCount}=r.results[0].daily;
  const row=fold(dates,r.origin+' → '+(r.last??'다음 거래일')+' · 발표 확인(공개 포함) '+datedCount+' / 전체 '+count);
  row.ontoggle=()=>{
   if(!row.open||row.childElementCount>1)return;
   for(const {symbol,daily:d} of r.results){
    const direction=x=>['하락','보합','상승'][x+1];
    el(row,'p',symbol+' · '+(conflict(d).differs?'방향 충돌':'방향 일치')+' · 공개 '+direction(d.publicOnly.direction)+(d.actual==null?'':' · 실제 '+direction(d.actual)));
    el(row,'small','누락 '+d.range.missing+'개 · 모의 범위 '+d.range.low.toFixed(2)+'~'+d.range.high.toFixed(2)+' · '+(d.robust.direction?direction(d.robust.direction):'판단 보류'));
    el(row,'small',(d.withoutCTA?'CTA 제외':'CTA 횡보 / 상승 / 하락')+' · 발표 확인 '+d.cases.map(c=>direction(c.dated.direction)).join(' / ')+' · 전체 '+d.cases.map(c=>direction(c.all.direction)).join(' / '));
   }
   const {rows,contracts}=r.results[0].daily;
   for(const x of contracts?.next??[])el(row,'small','다음 분기 대안 · '+x.source+' · '+x.date+' 발표 · '+x.target+' '+x.label+' '+x.low+'~'+x.high+'% 추정');
   const missing=trackerDefinitions.filter(d=>!rows.some(e=>e.id===d.id));
   if(missing.length){
    const list=fold(row,'제안 v287 · 제외 사유 '+missing.length+'개');
    for(const {id,label} of missing){
     const reason=r.results[0].daily.issues.get(id)??'해당 구간의 관측 쌍 또는 사용 가능한 발표판 미확인';
     el(list,'small',label+' · '+reason);
    }
   }
   for(const e of rows){
    const basis=e.id==='ppi_core'?e.basis+' · 식품·에너지 제외 대안':e.basis;
    el(row,'small',[e.label,e.source,basis,e.kind,e.status,e.published&&'발표·보도 '+e.published].filter(Boolean).join(' · '));
   }
  };
 }
}

function reportPanel(box,runs,pending){
 const panel=fold(box,'제안 v295 · 공개 5개와 사전 발표 보고값만 사용한 모의 비교');
 el(panel,'small','공개 입력은 유지하고 추가 지표 중 시작일 전에 발표된 보고값과 그 차감값만 반영합니다. 추정·발표일 미확인·누락 칸을 모두 하락 또는 상승으로 가정해도 종가의 한쪽에 머물면 방향 유지로 봅니다.');
 if(pending){
  const next=fold(panel,'제안 v296 · '+pending.origin+' 기준 다음 거래일 민감도');
  for(const {symbol,daily:{reported:r}} of pending.results){
   el(next,'p',symbol+' · '+r.count+'개 반영 · 추정 '+r.value.toFixed(2)+' · '+['하락','보합','상승'][r.direction+1]);
   el(next,'small','나머지 '+r.bounds.missing+'개 변동 시 '+r.bounds.low.toFixed(2)+'~'+r.bounds.high.toFixed(2)+' · '+(r.stable?'방향 유지':'방향 불확실'));
  }
  for(const r of pending.results[0].daily.rows)if(r.status==='발표 보고')
   el(next,'small',[r.label,r.source,'기준 '+r.basis,r.kind,'발표 '+r.published].join(' · '));
 }
 if(!runs.length)return;
 const past=fold(panel,'제안 v297 · 같은 '+runs.length+'일의 사후 비교');
 el(past,'small','평균 절대백분율오차가 단순 보유보다 작아지는지 비교합니다. 보합일은 방향 일치율에서 제외합니다.');
 for(const {symbol} of runs[0].results){
  const rows=runs.map(r=>r.results.find(x=>x.symbol===symbol).daily);
  const stable=rows.filter(r=>r.reported.stable);
  el(past,'p',symbol+' · 방향 유지 '+stable.length+'일');
  for(const [key,name] of [['hold','단순 보유'],['publicOnly','공개'],['reported','공개 + 사전 보고']]){
   const m=dailySummary(rows,r=>r[key]);
   el(past,'small',name+' · '+m.error.toFixed(5)+'%'+(key==='hold'||!m.up&&!m.down?'':' · 방향 일치 '+m.hits+'/'+(m.up+m.down)));
  }
 }
}

function sourcePanel(parent,runs,pending){
 const sample=runs.filter(r=>r.results.every(x=>x.daily.sourceCheck));
 const latest=pending?.results.every(x=>x.daily.sourceCheck)?pending:null;
 if(!sample.length&&!latest)return;
 const box=fold(parent,'제안 v306 · 트래커와 동일 정의가 미확인된 '+gaps.size+'개를 제외한 비교');
 el(box,'small','1.5 B690 · '+snapshot.checkedOn+' 대조 기준을 과거에도 적용한 사후 모의입니다. 나머지 지표의 비중은 그대로 두며, 원자료가 모두 확인됐다는 뜻은 아닙니다.');
 if(latest){
  const d=latest.results[0].daily;
  const count=d.count-d.sourceCheck.count;
  el(box,'p',latest.origin+' 기준 · 전체 '+d.count+'개 중 대안 입력 '+count+'개 제외 · 공개 포함 '+d.sourceCheck.count+'개 유지 · 그중 공개와 사전 발표 자료 '+d.sourceCheck.priorCount+'개');
  for(const {symbol,daily:{sourceCheck:c}} of latest.results){
   el(box,'small',symbol+' · 제외 후 추정 '+c.neutral.value.toFixed(2)+' · 사전 발표 기준 추정 '+c.dated.value.toFixed(2));
   el(box,'small','제외·누락 '+c.range.missing+'개를 모두 하락 또는 상승으로 가정한 범위 '+c.range.low.toFixed(2)+'~'+c.range.high.toFixed(2)+' · '+(c.robust.direction>0?'상승 유지':c.robust.direction<0?'하락 유지':'방향 보류'));
  }
  const detail=fold(box,'제안 v307 · 대안 입력과 미확보 원자료');
  for(const {id,label} of trackerDefinitions){
   const gap=gaps.get(id);
   if(!gap)continue;
   const row=d.rows.find(r=>r.id===id);
   el(detail,'p',label+' · '+gap.required);
   el(detail,'small',row?[row.source,'기준 '+row.basis,row.kind,row.published?'발표·보도 '+row.published:'발표일 미확인'].join(' · '):'전체 모형에서도 미사용');
   el(detail,'small',gap.reason);
  }
 }
 if(!sample.length)return;
 const past=fold(box,'제안 v308 · 같은 '+sample.length+'일 평균 절대백분율오차');
 for(const {symbol} of sample[0].results){
  const rows=sample.map(r=>r.results.find(x=>x.symbol===symbol).daily);
  el(past,'p',symbol+' · Yahoo Finance 보고 종가 기준');
  for(const [label,read] of [['단순 보유',r=>r.hold],['공개',r=>r.publicOnly],['대안 제외',r=>r.sourceCheck.neutral],['대안 제외 후 사전 발표',r=>r.sourceCheck.dated]]){
   const m=dailySummary(rows,read);
   el(past,'small',label+' '+m.error.toFixed(5)+'%'+(label==='단순 보유'||!m.up&&!m.down?'':' · 방향 일치 '+m.hits+'/'+(m.up+m.down)));
  }
 }
}

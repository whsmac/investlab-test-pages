import {h10ReleaseFloor} from '../analysis/h10-cutoff.mjs';
import {matchesInputSeries,consistentInputQuote} from './public-inputs.mjs';
import {sameQuoteMethod} from './public-breaks.mjs';
import {alternativeInput} from './alternative-editions.mjs';
import {afterCloseDay,nonReportedClose,matchesWeeklyAverage,announcedPolicy,sameMoneyEdition,adjacentPeriods,boardEdition,pendingReason,timestampDay,publicationDay,closeBoundaryDay,closeReleaseDatesMatch} from './observation-status.mjs';
import {INDICATORS} from '../market/phase15-registry.mjs';
import {validDay} from '../market/phase15-model.mjs';

export const trackerDefinitions=INDICATORS.filter(d=>d.tracker);
const components={range:['lower','upper'],multi:['growth','margin']};
export const trackerAges=Object.freeze({'일간':5,'주간':14,'월간':62,'분기':150,'비정기':100});
const day=86400000;
export const minimumComparisons=count=>Math.max(10,Math.ceil(count/2));

// These 1.5 references measure overnight awards, not the tracker balance
// or regular facility usage. An eligibility flag alone cannot change that.
function operationProxy(record){
 return [record?.source,record?.series,record?.sourceUrl,record?.url].some(v=>
  typeof v==='string'&&(/\b(?:RRPONTSYD|RPONTSYD)\b/i.test(v)||
  /^https:\/\/markets\.newyorkfed\.org\/api\/rp\/results\/search\.json(?:[?#]|$)/i.test(v)));
}

// Compare the direction of change within each series; never pool raw units.
// Only verified observation dates can stand in for a public closing quote.
// Other editions must have a known availability date, without backdating revisions.
function signal(def,item,balanced,asOf,weeklyFx=false){
 const boundClose=['market-indices','market-trends','portfolio-fx'].includes(item?.binding?.route);
 const publicClose=boundClose&&
  item?.binding?.route===def.binding.route&&item.binding.symbol===def.binding.symbol;
 if(!item||!item.rows?.length)return '이력 없음';
 if(item.id!==def.id)return '지표 불일치';
 // An eligibility flag cannot override a mismatched published ticker or route.
 if(boundClose&&!publicClose)return '게시 경로·종목 불일치';
 // Normalized public series still need the registry's scale and cadence.
 // Otherwise an entire bp series can pass same-unit pair checks as percent.
 if(publicClose&&(item.kind!==def.kind||item.unit!==def.unit||item.cadence!==def.cadence))
  return '게시 지표 유형·단위·주기 불일치';
 if(item.scope==='private-descriptive-only'||item.modelEligible===false||item.historicalPointInTimeEligible===false||
    item.alternativeDefinition||item.private||(!publicClose&&item.modelEligible!==true))return '모델 사용 또는 정의 미확인';
 if(publicClose&&nonReportedClose(item))return '게시 종가 보고값 확인 필요';
 // A subsequent session must not invalidate an earlier forecast through
 // either a changed source or a correction marker on that later row.
 if(publicClose&&validDay(asOf)){
  const later=r=>r?.date>asOf&&validDay(r.date)&&(r.trading_date==null||r.trading_date===r.date);
  if(item.rows.some(later))item={...item,rows:item.rows.filter(r=>!later(r))};
  if(!item.rows.length)return '이력 없음';
 }
 // Only the primary H.10 series has the multi-year history. The later
 // KRW=X quote remains available separately for portfolio valuation.
 const primaryFx=balanced&&def.id==='usdkrw'&&item.binding?.route==='portfolio-fx';
 const rows=primaryFx?item.rows.filter(r=>r?.source==='Federal Reserve H.10 DEXKOUS'):item.rows;
 if(primaryFx&&!rows.length)return 'H.10 원천 이력 없음';
 if(alternativeInput(primaryFx?{...item,rows}:item))return '대안 통계·집계 범위 확인 필요';
 if((def.id==='on_rrp'||def.id==='srf')&&
    (operationProxy(item)||operationProxy(item.binding)||item.rows.some(operationProxy)))
  return '낙찰 합계와 잔액·정규 사용액 구분 필요';
 // A change in an index level is not a change in the inflation rate.
 if(def.kind==='inflation'&&(item.valueBasis==='monthly-index-level'||item.unit!==def.unit||
    item.rows.some(r=>r?.valueBasis==='monthly-index-level')))return '물가 지수 수준과 상승률 구분 필요';
 if(item.status!=='정상')return '부분·지연 자료';
 const maxAge=trackerAges[item.cadence]??item.maxAgeDays;
 if(!Number.isFinite(maxAge)||maxAge<=0)return '관측 주기 미확인';
 const values=[];
 let anchor;
 for(const [index,r] of rows.entries()){
  if(!r||r.scope==='private-descriptive-only'||r.private)return '조회 전용 관측';
  if(r.historicalPointInTimeEligible===false)return '전망·잠정·정정 확인 대기';
  if(publicClose&&!matchesInputSeries(def.id,r))return '게시 경로·종목 불일치';
  if(publicClose&&!consistentInputQuote(def.id,r))return '게시 종가·거래일·단위 대조 필요';
  if(publicClose&&nonReportedClose(r))return '게시 종가 보고값 확인 필요';
  const pending=pendingReason(r);
  if(pending)return pending;
  const verifiedDay=timestampDay(r.verifiedAvailableAt);
  if(r.verifiedAvailableAt!=null&&!verifiedDay)return '검증 시각 미확인';
  const publishedDay=publicationDay(r);
  let known=r.availableOn??verifiedDay??(publicClose?r.date:null);
  if(verifiedDay&&known<verifiedDay)return '검증 전 사용 불가';
  // A dated release cannot be known on an earlier observation day.
  if(publishedDay===null||publishedDay>known||publicClose&&!closeReleaseDatesMatch(r,r.date,known))return '발표일·이용 가능일 대조 필요';
  const fields=components[def.kind]?.map(k=>r.value?.[k])??[r.value];
  const source=r.source||item.binding?.source;
  if(def.id==='fed_target_range'&&publishedDay&&publishedDay<r.date){
   if(!announcedPolicy(def.id,source,r))return '정책 발표일·효력일 대조 필요';
   // Keep an independently verified availability boundary. A previously
   // announced target cannot replace the active range before it takes effect.
   if(validDay(known)&&known<r.date)known=r.date;
  }
  const board=boardEdition(def.id,source,r.date);
  if(board&&matchesWeeklyAverage(def.id,r))return '수요일 잔액 대신 주간 평균 일치 · 기준 확인 필요';
  if(board&&publishedDay!==undefined&&publishedDay!==board.date)return '공식 발표일 불일치';
  const estimated=r.estimated??item.estimated;
  if(!validDay(known)||!validDay(r.date)||known<r.date||!fields.every(Number.isFinite)||
    typeof source!=='string'||!source.trim()||(def.kind==='range'&&fields[0]>fields[1])||
    typeof estimated!=='boolean'||r.modelEligible===false||r.alternativeDefinition||
    (values.length&&r.date<=values.at(-1).date))return '시점·출처·수치 검증 대기';
  // H.4.1 is released after the New York close. Keep prior pairs
  // available until a later trading session, without moving observation dates.
  // For H.6 a release date alone does not establish availability at that close.
  const cutoff=weeklyFx&&primaryFx?h10ReleaseFloor(r.date):board?.date??(def.id==='m2'&&source==='Federal Reserve Board H.6'?publishedDay:null);
  let usable=cutoff&&known<=cutoff?new Date(Date.parse(cutoff)+day).toISOString().slice(0,10):known;
  const late=afterCloseDay(r);
  if(late&&usable<=late)usable=new Date(Date.parse(late)+day).toISOString().slice(0,10);
  for(const at of [r.publishedAt,r.verifiedAvailableAt]){
   if(at==null)continue;
   const boundary=closeBoundaryDay(at);
   if(boundary>usable)usable=boundary;
  }
  if(values.length&&usable<values.at(-1).known)return '시점·출처·수치 검증 대기';
  if(asOf&&usable<=asOf)anchor=r;
  const prior=rows[index-1];
  const transition=prior&&(!sameMoneyEdition(def.id,source,prior,r)||!adjacentPeriods(item.cadence,prior,r)||!sameQuoteMethod(prior,r)||
    prior.expiration!==r.expiration||(prior.unit??item.unit)!==(r.unit??item.unit));
  values.push({known:usable,date:r.date,fields,source,estimated,gap:transition||r.breakBefore});
 }
 return (date,missing,shortHistory)=>{
  let lo=0,hi=values.length;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if(values[mid].known<=date)lo=mid+1;else hi=mid;
  }
  const a=values[lo-2],b=values[lo-1];
  // Keep contract metadata local. A roll breaks only the adjacent pair,
  // while a different method or unit also excludes historical comparisons.
  const row=rows[lo-1];
  if(row&&((row.unit??item.unit)!==item.unit||
     anchor&&!sameQuoteMethod(row,anchor))){
   if(missing)missing.discontinuous++;
   return null;
  }
  if(!a){
   if(missing){
    missing.short++;
    shortHistory.first=values[0].date;
    shortHistory.ends.push(date);
   }
   return null;
  }
  if(b.gap||b.source!==a.source||a.estimated!==b.estimated){
   if(missing)missing.discontinuous++;
   return null;
  }
  if(Date.parse(date)-Date.parse(b.date)>day*maxAge||Date.parse(b.date)-Date.parse(a.date)>day*maxAge){
   if(missing)missing.stale++;
   return null;
  }
  // Carry only the validated public scalar for the current comparison.
  // Never copy a history row or a retrospective account input.
  const prior=publicClose&&balanced&&date===asOf&&!b.estimated&&a.fields.length===1?
   {previousValue:a.fields[0]}:{};
  return {...b,...prior,previousDate:a.date,signs:b.fields.map((v,i)=>Math.sign(v-a.fields[i]))};
 };
}
// Reuse all eligibility and availability checks from historical matching.
// Never forward-fill a bond market holiday with the last quoted yield.
export function yieldPairReader(items){
 const def=trackerDefinitions.find(d=>d.id==='us10y'),item=items.get('us10y');
 const history=signal(def,item,true);
 return (previous,date)=>{
  // A later correction can invalidate the full series. Recheck only
  // through the requested session, retaining all earlier rejection rules.
  const read=typeof history==='function'?history:signal(def,item,true,date);
  if(typeof read!=='function')return null;
  const a=read(previous),b=read(date);
  if(!a||!b||a.date!==previous||b.date!==date||b.previousDate!==previous||
     a.estimated||b.estimated||a.source!==b.source)return null;
  return {source:b.source,bp:Number(((b.fields[0]-a.fields[0])*100).toFixed(3))};
 };
}
export function weigh(items,matches,date,balanced=false,weeklyFx=false){
 return scoreDirections(items,matches,date,balanced,new Map(),weeklyFx);
}

// Separate retrospective comparison only. The production weigh() entry point
// never accepts personal readers or changes the eligibility of archived items.
export function scoreDirections(items,matches,date,balanced,comparisons,weeklyFx=false){
 const used=[],excluded=[],caseMasks=[],scores=matches.map(()=>[]);
 for(const def of trackerDefinitions){
  const item=items.get(def.id);
  const comparison=comparisons.get(def.id);
  const read=comparison??signal(def,item,balanced,date,weeklyFx);
  if(typeof read==='string'){excluded.push({id:def.id,reason:read});continue;}
  const current=read(date);
  if(!current){excluded.push({id:def.id,reason:'최근 동일 출처 관측 쌍 부족'});continue;}
  // The public close routes represent reported prices. A whole series of
  // estimates can agree internally and still fail the published-pair audit.
  if(!comparison&&current.estimated&&['market-indices','market-trends','portfolio-fx'].includes(item.binding?.route)){
   excluded.push({id:def.id,reason:'게시 종가 보고값 확인 필요'});continue;
  }
  // Each pair must also match the current source and report type.
  // Other editions stay neutral and do not satisfy the sample minimum.
  // Aggregate diagnostics only for the public close pairs. Do not retain
  // historical rows or change the alignment and group weights.
  const missing=!comparison&&Number.isFinite(current.previousValue)?
   {total:matches.length,short:0,discontinuous:0,stale:0}:null;
  const shortHistory={ends:[]},sessionOffsets=[],caseDirections=[];
  let otherEdition=0;
  const past=matches.map(m=>{
   const short=missing?.short,stale=missing?.stale;
   const previous=comparison?read(m.end):read(m.end,missing,shortHistory);
   if(previous&&(previous.source!==current.source||previous.estimated!==current.estimated)){
    otherEdition++;
    if(missing){
     missing.discontinuous++;
     caseDirections.push({end:m.end,status:'break'});
    }
    return null;
   }
   if(missing){
    // Store dates and category only. Public quotes stay in the original series.
    if(previous){
     const vote=current.signs[0]*previous.signs[0];
     caseDirections.push({end:m.end,from:previous.previousDate,to:previous.date,
      status:vote>0?'same':vote<0?'opposite':'flat'});
    }else caseDirections.push({end:m.end,status:missing.short>short?'short':missing.stale>stale?'stale':'break'});
   }
   if(missing&&previous&&m.indexPrior&&(m.indexPrior!==previous.previousDate||m.end!==previous.date)){
    sessionOffsets.push({indexPrior:m.indexPrior,end:m.end,prior:previous.previousDate,last:previous.date});
   }
   return previous;
  });
  const comparable=past.filter(Boolean).length;
  const required=minimumComparisons(matches.length);
  if(comparable<required){
   // Preserve counts for rejected public pairs without adding a vote or retaining raw rows.
   const shortage=missing&&{...missing,comparable,required,date:current.date,source:current.source};
   excluded.push({id:def.id,reason:otherEdition?'동일 출처·보고/추정 구분의 비교 이력 부족':'비교 이력 부족',
    ...(shortage&&{shortage})});continue;
  }
  shortHistory.ends.sort();
  // Count only scalar public comparisons already used for the vote.
  const directions=missing?{same:0,opposite:0,flat:0}:null;
  used.push({id:def.id,label:def.label,unit:comparison?def.unit:item.unit,group:def.group,
    comparable,...(missing&&{windows:missing,directions,caseDirections}),...current,
    ...(sessionOffsets.length&&{sessionOffsets}),...(shortHistory.ends.length&&{shortHistory})});
  if(balanced&&matches.length<=30)caseMasks.push(past.reduce((mask,p,i)=>p?mask|(1<<i):mask,0));
  past.forEach((p,i)=>{
   if(!p)return;
   const alignment=current.signs.map((s,j)=>s*p.signs[j]);
   if(directions)directions[alignment[0]>0?'same':alignment[0]<0?'opposite':'flat']++;
   scores[i].push({group:def.group,value:alignment.reduce((v,x)=>v+x,0)/alignment.length});
  });
 }
 // Missing comparisons contribute no tilt. Each matched window retains positive weight.
 const sizes=new Map();
 for(const {group} of used)sizes.set(group,(sizes.get(group)||0)+1);
 // One vote per group in v2. Missing historical observations stay neutral;
 // they never increase the weight of the remaining signals.
 const weights=scores.map(row=>1+.5*row.reduce((sum,{value,group})=>
  sum+value/(balanced?sizes.get(group):1),0)/Math.max(1,balanced?sizes.size:used.length));
 return {used,excluded,weights,groups:sizes.size,balanced,...(balanced&&matches.length<=30?{caseMasks}:{})};
}
export function weightedMedian(values,weights){
 return weightedQuantile(values,weights,.5);
}
export function weightedQuantile(values,weights,quantile){
 const sorted=values.map((value,i)=>({value,w:weights[i]})).sort((a,b)=>a.value-b.value);
 let remaining=weights.reduce((a,b)=>a+b,0)*quantile;
 for(const [i,r] of sorted.entries()){
  remaining-=r.w;
  if(Math.abs(remaining)<1e-10&&i+1<sorted.length)return (r.value+sorted[i+1].value)/2;
  if(remaining<=0)return r.value;
 }
}

// Confirmation only. Compare the identity of the stronger index over
// aligned close-to-close intervals. Never include the final move or a
// cross-calendar return. A tie provides no support.
function medianMove(values){
 const sorted=values.slice().sort((a,b)=>a-b);
 return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
}

export function relativeLeaders(rows,peer,compareMoves=false,downside=false){
 if(downside&&!compareMoves)return null;
 if(!peer?.length||peer.at(-1).date!==rows.at(-1)?.date)return null;
 const lookup=new Map(peer.map((r,i)=>[r.date,i]));
 if(lookup.size!==peer.length)return null;
 const amplitudes=[],jointLoss=[];
 const signs=rows.map((r,i)=>{
  const j=lookup.get(r.date);
  if(!i||!j||r.breakBefore||peer[j].breakBefore)return null;
  const prev=rows[i-1],prior=peer[j-1],gap=Date.parse(r.date)-Date.parse(prev.date);
  if(prior.date!==prev.date||!(gap>0&&gap<=4*86400000)||
     ![prev,r,prior,peer[j]].every(d=>Number.isFinite(d.close)&&d.close>0))return null;
  const diff=r.close/prev.close-peer[j].close/prior.close;
  if(downside)jointLoss[i]=r.close<prev.close&&peer[j].close<prior.close;
  if(compareMoves)amplitudes[i]=[100*Math.abs(r.close/prev.close-1),100*Math.abs(peer[j].close/prior.close-1)];
  return Math.abs(diff)<1e-12?0:Math.sign(diff);
 });
 const current=signs.slice(-19,-1);
 if(current.filter(x=>x!==null).length<12)return null;
 return end=>{
  let paired=0,same=0,opposite=0;
  const samples=[[],[],[],[]];
  let earlier=0,recent=0,both=0;
  if(end>=19)for(let k=0;k<18;k++){
   const past=signs[end-18+k],now=current[k];
   if(past==null||now==null)continue;
   paired++;
   if(compareMoves){
    if(downside){
     const x=jointLoss[end-18+k],y=jointLoss[rows.length-19+k];
     earlier+=Number(x);recent+=Number(y);both+=Number(x&&y);
    }
    const a=amplitudes[end-18+k],b=amplitudes[rows.length-19+k];
    samples[0].push(a[0]);samples[1].push(b[0]);
    samples[2].push(a[1]);samples[3].push(b[1]);
   }
   if(past*now>0)same++;
   if(past*now<0)opposite++;
  }
  const result={paired,same,opposite,weight:paired>=12?same/18:0};
  if(compareMoves&&paired>=12){
   const [past,current,peerPast,peerCurrent]=samples.map(medianMove);
   // A flat series does not confirm a regime. Never increase the
   // contribution of a case beyond its original v67 support.
   const ratio=(x,y)=>Math.max(x,y)>0?Math.min(x,y)/Math.max(x,y):0;
   const support=Math.min(ratio(past,current),ratio(peerPast,peerCurrent));
   result.moves={past,current,peerPast,peerCurrent,support};
   result.weight*=support;
   // Count each mismatched position once. Missing pairs never count as
   // agreement. Leave the last return to the endpoint signal.
   if(downside){
    const different=earlier+recent-2*both;
    const consistency=1-different/paired;
    result.downside={earlier,recent,both,different,consistency};
    result.weight*=consistency;
   }
  }
  return result;
 };
}

// v21 uses the same index matches. Compare only earlier daily moves in
// each window. The final direction already has a vote in scoreDirections.
export function pathAgreement(rows,matches,items,coverage,segmented=false,peer=undefined,compareMoves=false,downside=false){
 const leaders=peer===undefined?null:relativeLeaders(rows,peer,compareMoves,downside);
 if(peer!==undefined&&!leaders)return null;
 const endIndex=new Map(rows.map((v,i)=>[v.date,i]));
 const readers=[];
 for(const input of coverage.used){
  const def=trackerDefinitions.find(d=>d.id===input.id);
  if(!['market-trends','portfolio-fx'].includes(def?.binding.route)||input.estimated||input.currentOnly)continue;
  const read=signal(def,items.get(input.id),true,rows.at(-1).date);
  if(typeof read!=='function')continue;
  function directions(end){
   const i=endIndex.get(end);
   if(!(i>=19))return [];
   const last=read(end);
   if(!last||last.estimated||last.source!==input.source)return [];
   return rows.slice(i-18,i).map((r,k)=>{
    const v=read(r.date);
    if(!v||v.estimated||v.source!==input.source||v.date!==r.date||v.date===last.date||
       v.previousDate!==rows[i-19+k].date||v.signs.length!==1)return null;
    return v.signs[0];
   });
  }
  const latest=directions(rows.at(-1).date);
  if(latest.filter(v=>v!==null).length<12)continue;
  readers.push({id:input.id,label:input.label,source:input.source,latest,directions});
 }
 const cases=matches.map(({start,end})=>{
  const signals=[];
  if(endIndex.get(end)-endIndex.get(start)===19&&end<rows.at(-20).date){
   for(const {id,latest,directions} of readers){
    const past=directions(end);
    const blocks=Array.from({length:3},()=>({paired:0,net:0}));
    let paired=0,opposed=0,aligned=0;
    past.forEach((v,i)=>{
     if(v===null||latest[i]===null)return;
     paired++;
     const block=blocks[Math.floor(i/6)];
     block.paired++;
     block.net+=v*latest[i];
     if(v*latest[i]<0)opposed++;
     if(v*latest[i]>0)aligned++;
    });
    if(paired>=12){
     const detail={id,paired,opposed,aligned};
     if(segmented){
      // Keep all three blocks in the denominator, even over holidays.
      const confirmed=blocks.filter(b=>b.paired>=4&&b.net*(aligned-opposed)>0).length;
      Object.assign(detail,{blocks,confirmed});
     }
     signals.push(detail);
    }
   }
  }
  // No new vote for missing intervals, including nonmatching holidays.
  const factor=signals.length<2 ? .75 : .75+.25*signals.reduce((s,r)=>s+(r.aligned-r.opposed)/18*(segmented?r.confirmed/3:1),0)/readers.length;
  if(!leaders)return {start,end,signals,factor};
  const leadership=leaders(endIndex.get(end));
  return {start,end,signals,leadership,factor:.75+(factor-.75)*leadership.weight};
 });
 const comparable=cases.filter(c=>c.signals.length>=2&&(!leaders||c.leadership.paired>=12)).length;
 if(comparable<minimumComparisons(matches.length))return null;
 return {comparable,cases,...(downside?{downside:true}:{}),...(compareMoves?{compareMoves:true}:{}),...(leaders?{leadership:true}:{}),...(segmented?{segmented:true}:{}),sources:readers.map(({id,label,source})=>({id,label,source}))};
}

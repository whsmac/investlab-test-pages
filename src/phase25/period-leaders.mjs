import {issuedBlock,blockWarning} from './block-rank.mjs';
import {fallComparison,frozenPool,separateHistory,bothBetter,holdEvidence,savedWindow,splitTop} from './rank-window.mjs';
import {countDip,dipCounts,leaderDip} from './leader-dip.mjs';
import {models,forecast,horizons} from '../analysis/phase25-market-forecast.mjs';
import {study} from '../analysis/forecast-study.mjs';
import {behindBoth,periodRanks,issuedRank,rankBaseline} from './period-rank.mjs';
import {modelRoles,inputEvidence,issuedRoles} from './model-roles.mjs';
import {readIssues,archiveKey,recordBatch,validReceipt} from './records.mjs';

// All eligible models, independently for each horizon. Never substitute the
// overall top three or another candidate when a winner is currently held.
export function leaderPreview(symbol,rows,items,rank=1){
 const day=rows.at(-1)?.date;
 if(!day||day<study.asOf)return [];
 return horizons.flatMap(h=>periodRanks(symbol,h).filter(v=>v.rank===rank).map(v=>{
  const result=forecast(rows,v.id,items,false,h);
  const roles=modelRoles(symbol,v.id,result);
  const evidence=inputEvidence(symbol,result,items);
  const direct=roles.filter(r=>r.role==='직접 입력');
  const ready=result.estimates.length===h&&roles.length===47&&direct.length>0&&direct.every(r=>evidence.has(r.id));
  return {...v,symbol,day,result,roles,evidence,direct,ready};
 }));
}

export function saveLeaders(symbol,rows,items,inputIssues,preview,now=new Date(),includeSecond=false){
 const ready=preview.filter(v=>v.ready).sort((a,b)=>a.rank-b.rank);
 if(ready.some(v=>v.symbol!==symbol||v.day!==rows.at(-1)?.date||v.result.model!==v.id||v.h!==v.result.estimates.length||
   !periodRanks(symbol,v.h).some(s=>s.id===v.id&&s.rank===v.rank&&(s.rank===1||includeSecond&&s.rank===2))))throw Error('기간별 후보 재계산 필요');
 for(const v of ready.filter(v=>v.rank===2)){
  const ranks=periodRanks(symbol,v.h);
  if(ranks.filter(s=>s.rank===2).length!==1||!ready.some(w=>w.h===v.h&&w.rank===1))throw Error('단독 1·2위 확인 필요');
 }
 const read=()=>readIssues(localStorage.getItem(archiveKey)).records;
 const before=read();
 const statuses=recordBatch(symbol,rows,now,ready.map(v=>v.result),inputIssues,items,includeSecond);
 const after=read();
 return ready.map((v,i)=>{
  const match=r=>r.date===v.day&&r.symbol===symbol&&r.horizon===v.h&&r.model===models[v.id];
  if(before.some(match))return 'existing';
  return after.some(match)?'saved':statuses[i]??'held';
 });
}

// A rank is evidence captured at issuance. Do not query the current study.
export function firstRankOutcome(v){
 const r=v.record;
 if(issuedRank(r)?.rank!==1||!validReceipt(v))return;
 const baseline=rankBaseline(issuedRank(r));
 const base=r.values[0],predicted=r.values.at(-1);
 const hold=Math.abs(base-v.close),error=Math.abs(predicted-v.close);
 return {baseline,fall:100*(base-v.close)/base,decline:predicted<base,error:100*error/v.close,hold:100*hold/v.close,lost:error>hold,hit:Math.sign(predicted-base)===Math.sign(v.close-base),excess:100*(error-hold)/v.close};
}

export function rankContrast(result){
 if(!result?.baseline)return '';
 const {advantage}=result.baseline;
 const describe=v=>v===0?'동일':Math.abs(v).toFixed(3)+'%p '+(v>0?'작음':'큼');
 return '종가 유지 대비 오차 · 발행 당시 모의 평균 '+describe(advantage)+' · 이번 최초 만기 '+describe(-result.excess);
}

export function firstRankSummary(list){
 const groups=new Map();
 for(const v of list.slice().sort((a,b)=>a.date.localeCompare(b.date))){
  const result=firstRankOutcome(v);
  if(!result)continue;
  const r=v.record,key=JSON.stringify([r.symbol,r.horizon,r.model]);
  const g=groups.get(key)??{symbol:r.symbol,h:r.horizon,model:r.model,n:0,hits:0,losses:0,changed:0,priorBetter:0,reversed:0,dips:dipCounts(),falls:0,fallHits:0,fallError:0,fallHold:0,error:0,hold:0,up:0,windows:0,split:0,splitLoss:0,roleCount:0,usage:new Map()};
  if(r.date<g.through)continue;
  g.n++;g.hits+=Number(result.hit);g.losses+=Number(result.lost);
  if(result.baseline){
   g.benchN=(g.benchN??0)+1;
   if(behindBoth(r)){
    g.behindN=(g.behindN??0)+1;
    g.behindHits=(g.behindHits??0)+Number(result.hit);
    g.behindUp=(g.behindUp??0)+Number(v.close>r.values[0]);
    g.behindLoss=(g.behindLoss??0)+Number(result.lost);
   }
  }
  const block=issuedBlock(r);
  if(block&&block.asOf===issuedRank(r)?.asOf){
   g.blockN=(g.blockN??0)+1;
   if(blockWarning(r)){
    g.blockSplit=(g.blockSplit??0)+1;
    g.blockLoss=(g.blockLoss??0)+Number(result.lost);
   }
  }
  const window=savedWindow(r);
  if(window){
   g.windows++;
   const pool=frozenPool(window);
   if(pool){
    g.rankedLong=(g.rankedLong??0)+1;
    if(window.history.rank>3&&window.a>3){
     g.bothOutside=(g.bothOutside??0)+1;
     g.bothOutsideLoss=(g.bothOutsideLoss??0)+Number(result.lost);
    }
    if(pool.rank>3){
     g.outside=(g.outside??0)+1;
     g.outsideLoss=(g.outsideLoss??0)+Number(result.lost);
    }
   }
   if(result.fall>0&&fallComparison(window)?.reverse){
    g.weakFalls=(g.weakFalls??0)+1;
    g.weakLoss=(g.weakLoss??0)+Number(result.lost);
   }
   const history=separateHistory(window);
   if(result.fall>0&&history?.falls&&history.hits===0){
    g.unprovenFalls=(g.unprovenFalls??0)+1;
    g.repeatMiss=(g.repeatMiss??0)+Number(!result.decline);
   }
   if(holdEvidence(window)){
    g.compared=(g.compared??0)+1;
    if(bothBetter(window)){
     g.bothBetter=(g.bothBetter??0)+1;
     g.bothReversed=(g.bothReversed??0)+Number(result.lost);
    }
   }
   if(splitTop(window)){
    g.split++;
    g.splitLoss+=Number(result.lost);
   }
  }
  if(result.baseline?.advantage>0){
   g.priorBetter++;
   g.reversed+=Number(result.lost);
  }
  if(v.low?.date>r.date&&v.low.date<v.date)countDip(g.dips,leaderDip(r.values[0],r.values.at(-1),v.low,v.close));
  if(result.fall>0){
   g.falls++;g.fallHits+=Number(result.decline);
   g.fallError+=result.error;g.fallHold+=result.hold;
   if(!result.decline&&(!g.worst||g.worst.fall<result.fall))g.worst={from:r.date,date:v.date,fall:result.fall};
  }
  g.up+=Number(v.close>r.values[0]);
  const roles=issuedRoles(r);
  if(roles){
   g.roleCount++;
   for(const row of roles)if(row.role==='직접 입력')g.usage.set(row.label,(g.usage.get(row.label)??0)+1);
  }
  g.error+=result.error;g.hold+=result.hold;
  g.changed+=Number(v.status!=='일치');g.through=v.date;
  groups.set(key,g);
 }
 return [...groups.values()];
}

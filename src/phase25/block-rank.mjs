import {blocksStudy} from '../analysis/blocks-study.mjs';
import {models} from '../analysis/phase25-market-forecast.mjs';
import {issuedRank} from './period-rank.mjs';

export function blockReview(symbol,h){
 const blocks=blocksStudy[symbol]?.periods?.find(p=>p.h===h)?.comparison??[];
 const checks=[];
 for(let i=1;i<blocks.length;i++){
  const prev=blocks[i-1],next=blocks[i];
  const leaders=prev.scores.filter(s=>s.rank===1);
  if(prev.through!==next.from||leaders.length!==1||!next.n)continue;
  const row=next.scores.find(s=>s.id===leaders[0].id);
  if(row)checks.push({next,row});
 }
 return {blocks,checks};
}

export function freezeBlockRank(symbol,horizon,id,date){
 const b=blockReview(symbol,horizon).blocks.at(-1);
 if(!b?.n||!(date>=b.through))return;
 const s=b.scores.find(v=>v.id===id);
 if(!s)return;
 return {symbol,horizon,model:models[id],asOf:b.through,n:b.n,hold:b.hold,...s};
}

export function issuedBlock(r){
 const b=r.blockRank;
 if(b&&b.symbol===r.symbol&&b.horizon===r.horizon&&b.model===r.model&&models[b.id]===r.model&&
    /^\d{4}-\d{2}-\d{2}$/.test(b.asOf)&&b.asOf<=r.date&&Number.isFinite(Date.parse(b.asOf))&&new Date(b.asOf).toISOString().slice(0,10)===b.asOf&&
    [20,60,120,240].includes(r.horizon)&&b.points<=100&&Number.isInteger(b.rank)&&b.rank>=1&&b.rank<=9&&Number.isInteger(b.n)&&b.n>0&&b.n<=720/r.horizon&&
    Number.isInteger(b.hits)&&b.hits>=0&&b.hits<=b.n&&[b.points,b.error,b.hold].every(x=>Number.isFinite(x)&&x>=0))return b;
}

export function blockWarning(r){
 const b=issuedBlock(r),rank=issuedRank(r);
 return !!b&&rank?.rank===1&&rank.asOf===b.asOf&&b.rank>3;
}

export function blockText(r){
 const b=issuedBlock(r);
 return b?b.asOf+' 기준 최근 720거래일 공통 표본 모의 '+b.rank+'위 · '+b.points+'점 · 방향 '+b.hits+'/'+b.n+'건 · 평균 절대 오차율 '+b.error+'% / 종가 유지 '+b.hold+'%':'';
}

// Select each slot from the preceding block only. Use the same subsequent
// maturities across all three slots and never count the slots as extra dates.
export function nextBlockTopThree(blocks){
 const slots=[1,2,3].map(rank=>({rank,hits:0,retained:0,fallHits:0,error:0,fallError:0}));
 let n=0,up=0,hold=0,falls=0,fallHold=0;
 const windows=[];
 for(let i=1;i<blocks.length;i++){
  const prev=blocks[i-1],next=blocks[i];
  if(!prev.n||!next.n||prev.through!==next.from||next.through<=next.from)continue;
  const leaders=slots.map(({rank})=>prev.scores.filter(r=>r.rank===rank));
  if(leaders.some(matches=>matches.length!==1))continue;
  const ids=leaders.map(([r])=>r.id);
  if(new Set(ids).size!==3)continue;
  const results=ids.map(id=>next.scores.find(s=>s.id===id));
  if(results.some(s=>!s||!Number.isFinite(s.error)))continue;
  if(next.falls&&(!Number.isFinite(next.fallHold)||results.some(s=>!Number.isFinite(s.fallError))))continue;
  windows.push({from:next.from,through:next.through,results,n:next.n,falls:next.falls,fallHold:next.fallHold});
  if(next.falls)fallHold+=next.fallHold*next.falls;
  n+=next.n;
  up+=next.up;
  falls+=next.falls;
  hold+=next.hold*next.n;
  slots.forEach((slot,j)=>{
   const s=results[j];
   slot.hits+=s.hits;
   slot.fallHits+=s.fallHits;
   if(next.falls)slot.fallError+=s.fallError*next.falls;
   slot.retained+=Number(s.rank<=3);
   slot.error+=s.error*next.n;
  });
 }
 if(!n)return null;
 return {windows,n,up,falls,hold:hold/n,fallHold:falls?fallHold/falls:null,
  slots:slots.map(s=>({...s,error:s.error/n,fallError:falls?s.fallError/falls:null}))};
}

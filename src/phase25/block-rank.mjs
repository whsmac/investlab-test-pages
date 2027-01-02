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

import reviewed from './reviewed-spot.mjs';
import {DRAM_SPOT_PRIOR_REPORT as prior} from '../market/phase15-memory-spot-prior-report.mjs';
import {MEMORY_SPOT as current} from '../market/phase15-memory-spot-reference.mjs';
import review from './reviewed-dram-prior.mjs';

export const dramAvailableAt=review.completedAt;
// Same SKU, different session times. Confirm an existing direction only.
// A missing, flat or contrary row cannot increase the vote.
export function dramConfirmation(now){
 if(!(+now>=Date.parse(dramAvailableAt)))return null;
 const board=current.groups.find(g=>g.id==='dram_price'&&g.board==='DRAM Spot Price');
 if(board?.asOf!=='2026-12-29T18:10:00+08:00'||board.rows.length!==7||
    board.asOf!==reviewed.spot.asOf||board.rows.some((row,i)=>row[2]!==reviewed.spot.changes[i]))return null;
 const pairs=[];
 for(const p of prior.rows){
  if(!p.session||p.asOf!=='2026-12-14'||p.session!=='11:00 GMT+8')continue;
  const matches=board.rows.filter(([sku])=>sku===p.sku);
  if(matches.length!==1||pairs.some(v=>v.sku===p.sku))return null;
  const [sku,value,move]=matches[0];
  if(![p.value,value].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(move))return null;
  pairs.push({sku,previous:p.value,value,move,change:100*(value/p.value-1)});
 }
 return pairs.length===2?{pairs,source:prior.source,url:prior.url,asOf:prior.updatedOn,latest:board.asOf}:null;
}
export function confirmDram(signal,now){
 const study=dramConfirmation(now);
 if(!study||signal.id!=='dram_price'||signal.date!==current.checkedOn)return null;
 const [up,down,flat]=signal.fields;
 if(up+down+flat!==7||signal.sign!==Math.sign(up-down))return null;
 const confirmed=study.pairs.filter(r=>Math.sign(r.change)===signal.sign&&Math.sign(r.move)===signal.sign).length;
 return {...signal,previousDate:study.asOf,secondUrl:study.url,confirmation:study,
  strength:Math.min(signal.strength,confirmed/7),
  description:signal.description+' · '+study.source+' '+study.asOf+' 11:00 (UTC+8) 보고와 동일 규격 '+study.pairs.length+'종 · 두 기간 방향 확인 '+confirmed+'/7 · 관측 시각 다름'};
}

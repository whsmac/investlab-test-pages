import {DAILY} from '../market/phase15-account-daily.mjs';
import {restoredReleasePrefix} from '../market/phase15-account-history.mjs';
import {el,fold} from './ui.mjs';

// Only validated account rows. Keep account-only observations outside votes,
// including on days when the market archive has no matching observation.
export function latestObservations(rows,through){
 const feeds=new Map(),cutoff=new Map();
 for(const r of rows){
  if(restoredReleasePrefix(r)!=='p15obs'||r.format!=='P15_DAILY_2'||r.scope!=='private-descriptive-only')continue;
  update(feeds,r);
  if(r.asOf<=through)update(cutoff,r);
 }
 function update(map,r){
  const previous=map.get(r.feed);
  if(previous?.date>r.asOf)return;
  if(previous?.date===r.asOf){
   if(previous.value!==r.value||previous.state!==r.state)previous.conflict=true;
   if(r.retrievedAt>previous.retrieved)previous.retrieved=r.retrievedAt;
   return;
  }
  map.set(r.feed,{date:r.asOf,value:r.value,state:r.state,retrieved:r.retrievedAt});
 }
 function format(feed,r){
  const {series,unit,id}=DAILY[feed];
  const held=r.conflict?'동일 출처 값 충돌':r.state==='revision'?'정정 대조 중':
   r.state==='single'?'단일 원천':null;
  return {series,id,retrieved:r.retrieved,date:r.date,after:r.date>through,held,unit,value:held?null:r.value};
 }
 return [...feeds].map(([feed,r])=>{
  const row=format(feed,r);
  if(row.after&&cutoff.has(feed))row.previous=format(feed,cutoff.get(feed));
  return row;
 }).sort((a,b)=>b.date.localeCompare(a.date)||a.series.localeCompare(b.series));
}

export function observationPanel(target,walk){
 const rows=walk.observations;
 if(rows?.length===0)return;
 const box=fold(target,'제안 v298 · 1.5 개인 보관본의 최근 관측');
 if(!rows)return el(box,'small','일별 보관본 복원 미완료 · 대조 보류');
 el(box,'small','공통 종가 '+walk.through+' 기준 · 출처별 마지막 보고 관측입니다. 발표일은 미확인으로 두고 모의 입력과 성과에서 제외합니다.');
 const line=r=>[r.series,'기준 '+r.date,r.held??'보고 '+r.value+' '+r.unit,
  '조회 '+r.retrieved.slice(0,16).replace('T',' ')+' UTC',r.after?'공통 종가 이후':''].filter(Boolean).join(' · ');
 for(const r of rows)el(box,'small',line(r));
 const later=rows.filter(r=>r.after);
 if(!later.length)return;
 const detail=fold(box,'제안 v305 · 공통 종가 이후 갱신된 출처 '+later.length+'개');
 el(detail,'small','같은 출처의 공통 종가 기준일 이내 마지막 관측입니다. 이후 조회한 값은 당시 입수 여부를 확인할 수 없습니다.');
 for(const r of later)el(detail,'small',r.previous?line(r.previous):r.series+' · 기준일 이내 개인 일별 기록 없음');
}

// Same-source aliases from 1.5 automaticHistory B745. Revisions are a
// retrospective veto only. Never copy a private price into a source file.
const sources=new Map(Object.entries({
 'fred-nasdaq':'comp','fred-sox':'sox','fred-dow':'djia','fred-dow-b194':'djia',
 'fred-hy_spread':'hy','fred-hy_spread-b194':'hy','nasdaq-trader':'trader',
 'giw-nasdaq-b171':'giwcomp','giw-nasdaq-b195':'giwcomp',
 'giw-sox-b171':'giwsox','giw-sox-b195':'giwsox',
 'nq-b160':'nq','cnn-b152':'sentiment','cnn-b188':'sentiment','btc-b147':'btc'
}));

export function revisionHolds(rows){
 const dates=new Map();
 for(const r of rows){
  if(restoredReleasePrefix(r)!=='p15obs'||r.format!=='P15_DAILY_2'||
    r.scope!=='private-descriptive-only'||r.state!=='revision')continue;
  if(!dates.has(r.feed))dates.set(r.feed,new Set());
  dates.get(r.feed).add(r.asOf);
 }
 return dates;
}

export const heldDates=(holds,key)=>holds.get(sources.get(key));
export function heldEditions(chunks,holds){
 if(!holds.size)return chunks;
 return chunks.map(chunk=>{
  const dates=heldDates(holds,chunk.key);
  if(!dates)return chunk;
  return {...chunk,rows:chunk.rows.map(r=>dates.has(r.date)?
   {...r,state:'revision',breakBefore:true}:r)};
 });
}

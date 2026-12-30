import {trackerDefinitions} from './tracker-model.mjs';
import {el,fold} from './ui.mjs';

// With the fixed 42-slot denominator each new opposing vote moves the
// prediction towards the anchor. Attribute the realized change in absolute
// error in proportion to these moves, even when the path crosses the close.
export function attribute(base,extra,apply,actual){
 const n=actual.length;
 if(!n||!actual.every(x=>Number.isFinite(x)&&x>0))return null;
 const ids=[...base,...extra].map(([id])=>id);
 if(new Set(ids).size!==ids.length||!ids.every(id=>trackerDefinitions.some(d=>d.id===id)))return null;
 const before=apply(base),after=apply([...base,...extra]);
 const changes=extra.map(v=>apply([...base,v]));
 const effects=extra.map(([id,sign])=>({id,neutral:sign===0,share:0,days:0}));
 const days=[];
 for(let i=0;i<n;i++){
  const move=after[i]-before[i],parts=changes.map(path=>path[i]-before[i]);
  if(![move,...parts].every(Number.isFinite)||Math.abs(parts.reduce((s,x)=>s+x,0)-move)>1e-7||
     parts.some(x=>Math.abs(x)>1e-9&&Math.sign(x)!==Math.sign(move)))return null;
  const change=100*(Math.abs(after[i]-actual[i])-Math.abs(before[i]-actual[i]))/actual[i];
  const total=parts.reduce((s,x)=>s+Math.abs(x),0);
  if(total>0)parts.forEach((x,j)=>{
   if(x!==0)effects[j].days++;
   effects[j].share+=change*Math.abs(x)/total/n;
  });
  days.push({before:before[i],after:after[i],actual:actual[i],change});
 }
 return {days,effects,delta:days.reduce((sum,d)=>sum+d.change,0)/n};
}

const pp=x=>(x>0?'+':'')+x.toFixed(6)+'%p';
export function attributionPanel(parent,symbol,results){
 const box=fold(parent,'제안 v271 · '+symbol+' 추가 지표별 오차 변화');
 el(box,'small','26개 기준에서 추가한 지표만 비교합니다. 하루의 절대백분율오차 차이를 각 지표가 추정 지수를 움직인 크기에 비례해 나눈 뒤 평균했습니다. 양수는 오차 증가, 음수는 감소입니다. 인과관계나 미래 성과를 뜻하지 않습니다.');
 for(const [i,result] of results.entries()){
  if(!result)continue;
  const detail=fold(box,'CTA '+['횡보','상승','하락'][i]+' · '+pp(result.delta));
  const ranked=[...result.effects].sort((a,b)=>Math.abs(b.share)-Math.abs(a.share));
  for(const e of ranked.filter(e=>e.days)){
   const label=trackerDefinitions.find(d=>d.id===e.id).label;
   el(detail,'small',label+' · '+pp(e.share)+' · 전망 변화 '+e.days+'일');
  }
  for(const neutral of [true,false]){
   const list=ranked.filter(e=>!e.days&&e.neutral===neutral).map(e=>trackerDefinitions.find(d=>d.id===e.id).label);
   if(list.length)el(detail,'small',(neutral?'중립':'방향 입력이나 전망 변화 없음')+' · '+list.join(' / '));
  }
  const daily=fold(detail,'제안 v272 · 거래일별 추정과 실제 보고 종가');
  for(const [j,d] of result.days.entries())el(daily,'small','+'+(j+1)+'일 · 26개 '+d.before.toFixed(3)+' → 확대 '+d.after.toFixed(3)+' · 실제 '+d.actual.toFixed(3)+' · '+pp(d.change));
 }
}

// Retain the original 26-input calculation. Within each group of additions
// cancel opposed pairs; the fixed per-slot weights are equal in a group.
export function balanceAdditions(extra){
 const groups=new Map();
 for(const entry of extra){
  const [id,v]=entry,group=trackerDefinitions.find(r=>r.id===id)?.group;
  if(!group||![-1,0,1].includes(v))throw Error('추가 지표 방향 확인 필요');
  if(!v)continue;
  if(!groups.has(group))groups.set(group,[]);
  const list=groups.get(group);
  if(list.length&&list[0][1]===-v)list.pop();
  else list.push(entry);
 }
 return [...groups.values()].flat();
}

export function balancePanel(parent,symbol,result,baseline){
 const view=fold(parent,'제안 v273 · '+symbol+' 그룹 내 반대 방향 상쇄');
 el(view,'small','기존 26개는 유지합니다. 추가 지표 중 같은 그룹의 우호·비우호 한 쌍을 중립으로 두고 남은 방향만 반영합니다. 그룹별 분모는 그대로입니다.');
 const pct=x=>x.toFixed(6)+'%';
 for(const [i,row] of result.balanced.entries()){
  el(view,'small','CTA '+['횡보','상승','하락'][i]+' · '+row.pairs+'쌍 상쇄 · 평균 절대백분율오차');
  el(view,'small','26개 '+pct(baseline)+' → 전체 '+pct(result.sensitivity[i])+' → 상쇄 후 '+pct(row.error));
 }
}

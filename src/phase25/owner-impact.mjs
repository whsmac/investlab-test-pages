import {forecast} from '../analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {heldScenario} from './held-scenario.mjs';
import {el,fold} from './ui.mjs';

// Recompute the public weighting without the indicator, not without the
// index price history that defines the target. Reuse across CTA conditions.
export function publicOmissions(market,paths){
 const omitted=new Map();
 for(const {symbol,ids,date,base} of paths){
  const rows=market.indices.get(symbol);
  if(rows?.at(-1)?.date!==date||rows.at(-1).close!==base)return null;
  const alternatives=new Map();
  for(const id of ids){
   const items=new Map(market.items);
   items.delete(id);
   const f=forecast(rows,'consensus',items);
   const kept=new Set(f.coverage.used.map(s=>s.id));
   if(kept.size!==ids.length-1||!ids.every(x=>kept.has(x)===(x!==id))||
      f.estimates.length!==10||f.estimates.some(r=>!Number.isFinite(r.close)||r.close<=0))return null;
   alternatives.set(id,f.estimates.map(r=>r.close));
  }
  omitted.set(symbol,alternatives);
 }
 return omitted;
}

export function timing(s,date){
 const dates=s.history?s.history.publications:s.series.flatMap(l=>l.points.flatMap(p=>p.evidence.map(e=>e.sourceDate)));
 if(!dates.length||dates.some(d=>!d))return '발표일 미확인';
 return dates.every(d=>d<date)?'전날까지 발표':'기준일 당일 이후';
}

// The fixed denominator is important: removing an owner vote must not
// redistribute its weight. Public leave-one-out effects are not additive.
export function ownerImpact(p,inputs,pending,alternatives){
 if(!alternatives||inputs.length!==pending.length||new Set(inputs.map(s=>s.id)).size!==pending.length||
    !pending.every(row=>inputs.some(s=>s.id===row.id))||!p.ids.every(id=>alternatives.has(id)))return null;
 const votes=new Map(inputs.filter(s=>s.sign).map(s=>[s.id,s.sign]));
 const calculate=(choices,adjusted=p.path)=>heldScenario(pending,choices,{base:p.base,adjusted}).path;
 const full=calculate(votes);
 const buckets=new Map(inputs.filter(s=>s.sign).map(s=>[s.id,timing(s,p.date)]));
 const dated=inputs.filter(s=>buckets.get(s.id)==='전날까지 발표');
 const datedPath=calculate(new Map(dated.map(s=>[s.id,s.sign])));
 const effects=trackerDefinitions.map(({id,label})=>{
  const publicInput=p.ids.includes(id);
  const changes=new Map(votes);
  changes.delete(id);
  const without=calculate(changes,publicInput?alternatives.get(id):p.path);
  const delta=full.map((v,i)=>v-without[i]);
  const peak=Math.max(...delta.map(Math.abs));
  return {id,label,timing:buckets.get(id),role:publicInput?'공개':votes.has(id)?'방향':'중립',delta,peak};
 });
 return {effects,datedCount:dated.length,datedPath,full};
}

const points=x=>Math.abs(x)<1e-8?'0':Math.abs(x)<0.0005?x.toExponential(2):x.toFixed(3);

export function impactPanel(parent,impact){
 const {effects,datedCount,datedPath,full}=impact;
 const changed=effects.filter(e=>e.peak>1e-8).sort((a,b)=>b.peak-a.peak);
 const view=fold(parent,'제안 v245 · 하나씩 제외했을 때 전망이 달라지는 지표 '+changed.length+'/47');
 el(view,'small','10거래일 중 한 번이라도 달라진 지표입니다. 수치는 전체 적용값에서 해당 지표 제외값을 뺀 지수 포인트입니다. 공개 입력은 가중치를 다시 계산하고 보관 방향은 한 표만 중립으로 둡니다. 차이를 합산할 수 없습니다.');
 for(const i of [0,4,9]){
  const active=changed.filter(e=>Math.abs(e.delta[i])>1e-8);
  const ranked=active.sort((a,b)=>Math.abs(b.delta[i])-Math.abs(a.delta[i]));
  el(view,'small','+'+(i+1)+'거래일 · 변화 '+active.length+'개'+(ranked.length?' · 상위 '+ranked.slice(0,3).map(e=>e.label+' '+points(e.delta[i])+'pt').join(' / '):''));
 }
 const grid=el(view,'div');grid.className='risk-grid';
 for(const e of changed){
  const day=e.delta.findIndex(x=>Math.abs(x)===e.peak)+1;
  const entry=fold(grid,e.label+' · '+e.role+' · 최대 +'+day+'일 '+points(e.delta[day-1])+'pt');
  el(entry,'small',e.delta.map((v,i)=>'+'+(i+1)+'일 '+points(v)+'pt').join(' · '));
 }
 for(const role of ['공개','방향','중립']){
  const labels=effects.filter(e=>e.role===role&&e.peak<=1e-8).map(e=>e.label);
  if(labels.length)el(view,'small',role+' · 변화 없음 '+labels.length+'개 · '+labels.join(' / '));
 }
 const earlier=fold(parent,'제안 v246 · 종가 전날까지 발표일이 확인된 방향 '+datedCount+'개만 추가');
 el(earlier,'small','공개 5개를 유지하고 발표일 미상·당일 자료는 중립 처리했습니다. 자료 입수 시각과 당시 판본을 보장하지 않는 사후 비교입니다.');
 for(const time of ['전날까지 발표','기준일 당일 이후','발표일 미확인']){
  const labels=effects.filter(e=>e.timing===time).map(e=>e.label);
  if(labels.length)el(earlier,'small',time+' '+labels.length+'개 · '+labels.join(' / '));
 }
 for(const i of [0,4,9])el(earlier,'small','+'+(i+1)+'거래일 · 발표일 제한 '+datedPath[i].toFixed(3)+' → 전체 '+full[i].toFixed(3)+' · 차이 '+points(full[i]-datedPath[i])+'pt');
}

// Interpolate the single CTA vote between absent and full strength. The
// fixed group denominator makes this linear, including for a flat path.
export function ctaStrength(conditions,arms){
 if(conditions.length!==3||arms.length!==3||new Set(conditions.map(s=>s.condition)).size!==3)return null;
 const amounts=conditions.map(s=>s.series[0].points[0].values[0]);
 const max=Math.max(...amounts.map(Math.abs));
 if(!Number.isFinite(max)||!max||amounts.some((v,i)=>Math.sign(v)!==conditions[i].sign))return null;
 const weights=amounts.map(v=>Math.abs(v)/max);
 const results=[];
 for(const symbol of ['NDX','SPX']){
  const paths=arms.map(a=>a.results.find(r=>r.symbol===symbol)?.impact);
  if(paths.some(p=>!p))return null;
  const scaled=paths.map(({effects,full},i)=>{
   const cta=effects.find(e=>e.id==='algo_buying');
   return full.map((x,j)=>x-(1-weights[i])*cta.delta[j]);
  });
  const spread=values=>Math.max(...values)-Math.min(...values);
  const rows=paths[0].full.map((_,i)=>{
   const values=scaled.map(p=>p[i]);
   return {values,original:spread(paths.map(p=>p.full[i])),scaled:spread(values)};
  });
  results.push({symbol,rows});
 }
 return {results,weights,conditions:conditions.map(s=>s.condition)};
}

export function ctaPanel(parent,study){
 const view=fold(parent,'제안 v247 · CTA 조건별 금액 차이 반영');
 el(view,'small','2026-12-21 TheStreet 보도 · Goldman Sachs 미국 주식 1주 순매수 추정 · 모델 기준일 미확인. 같은 판본의 최대 절댓값을 100%로 두고 각 조건의 한 표만 줄입니다. 확률이나 실제 매매량이 아닙니다.');
 el(view,'p',study.conditions.map((c,i)=>c+' '+(100*study.weights[i]).toFixed(1)+'%').join(' / '));
 const grid=el(view,'div');grid.className='risk-grid';
 for(const {symbol,rows} of study.results){
  const count=k=>rows.filter(r=>r[k]>1e-8).length;
  const detail=fold(grid,symbol+' · 조건별 차이가 있는 날 '+count('original')+' → '+count('scaled')+'일 / 10일');
  el(detail,'small',study.conditions.join(' / ')+' 순 추정 지수 · 조건별 최고와 최저 차이');
  for(const [i,r] of rows.entries())el(detail,'small','+'+(i+1)+'일 · '+r.values.map(x=>x.toFixed(3)).join(' / ')+' · '+points(r.original)+' → '+points(r.scaled)+'pt');
 }
}

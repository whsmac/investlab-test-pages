import {amplitudePanel} from './walk-amplitude.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {comparisonStats} from './walk-calibration.mjs';
import {el,fold} from './ui.mjs';

const sizes=new Map();
for(const {group} of trackerDefinitions)sizes.set(group,(sizes.get(group)??0)+1);
const masses=new Map(trackerDefinitions.map(({id,group})=>[id,1/sizes.size/sizes.get(group)]));
const positive=n=>Number.isFinite(n)&&n>0;
const horizon=20;

// Only retain directions in memory. The public forecast uses the same
// five observations. Unknown slots keep their denominator in both views.
export function directionProfile(used,inputs,prior,cta){
 const full=new Map(),dated=new Map();
 for(const [id,v] of [...used.map(r=>[r.id,r.signs?.length===1?r.signs[0]:null]),...inputs]){
  if(!masses.has(id)||full.has(id)||![-1,0,1].includes(v))return null;
  full.set(id,v);
  if(prior.has(id)||used.some(r=>r.id===id))dated.set(id,v);
 }
 if(cta&&(full.has('algo_buying')||cta.votes.length!==3||!cta.votes.every(v=>[-1,0,1].includes(v))))return null;
 return {full,dated,cta:cta?.votes??null,priorCTA:prior.has('algo_buying')};
}

function alignment(a,b,key,i){
 let score=0;
 for(const [id,v] of a[key])score+=v*(b[key].get(id)??0)*masses.get(id);
 if(a.cta&&b.cta&&(key==='full'||a.priorCTA&&b.priorCTA))
  score+=a.cta[i]*b.cta[i]*masses.get('algo_buying');
 return score;
}

// Subtract the equally weighted residual so constant similarity has no
// effect. Use the same CTA condition on both dates, never realized CTA.
function predict(history,profile,close,base){
 const paths=[];
 for(const key of ['dated','full'])for(let i=0;i<(profile.cta?3:1);i++){
  const scores=history.map(h=>alignment(profile,h.profile,key,i));
  const mean=scores.reduce((a,b)=>a+b,0)/horizon;
  const correction=history.reduce((sum,h,j)=>sum+(scores[j]-mean)*h.residual,0)/(2+mean)/horizon;
  paths.push(base+close*correction);
 }
 if(!paths.every(positive))return null;
 const low=Math.min(...paths),high=Math.max(...paths);
 return {low,high,value:low>close?low:high<close?high:close,
  from:history[0].origin,through:history.at(-1).last,close,publicValue:base};
}

export function similarityStudy(series){
 const history=[],rows=[];
 let next=null;
 for(const {origin,last,daily:d} of series){
  const previous=history.at(-1),close=d.hold.value,base=d.publicOnly.value;
  if(next||!validDay(origin)||!positive(close)||!positive(base)||!d.profile||
    previous&&(origin<previous.last||origin===previous.last&&close!==previous.actual))return null;
  const estimate=history.length===horizon?predict(history,d.profile,close,base):null;
  if(history.length===horizon&&!estimate)return null;
  if(last===undefined){
   if(d.settlement!==undefined||series.at(-1).origin!==origin)return null;
   if(estimate)next={origin,...estimate};
   continue;
  }
  const actual=d.settlement;
  if(!validDay(last)||last<=origin||!positive(actual))return null;
  if(estimate)rows.push({origin,last,actual,...estimate});
  history.push({origin,last,actual,profile:d.profile,residual:(actual-base)/close});
  if(history.length>horizon)history.shift();
 }
 return {rows,next};
}

export function similarityPanel(parent,history,recent,pending){
 const box=fold(parent,'제안 v301 · 47개 지표 방향이 비슷했던 날의 오차 반영');
 el(box,'small','기준일까지 종가가 확인된 직전 20개 비교일을 사용합니다. 지표군별 비중은 같고 누락은 중립입니다. 유사도 가중 평균 오차에서 단순 평균 오차를 뺀 만큼 공개 추정을 보정합니다.');
 el(box,'small','공개 5개와 사전 발표 자료를 쓴 경우, 전체 자료를 쓴 경우, CTA 조건별 결과가 모두 같은 방향일 때 종가에 가장 가까운 추정을 사용합니다. 그 외에는 종가를 유지합니다. 사후 모의이며 실제 성과에서 제외합니다.');
 const dates=new Set(recent.map(r=>r.origin));
 const all=[...history,...recent];
 if(pending)all.push(pending);
 const grid=el(box,'div');grid.className='risk-grid';
 for(const {symbol} of all[0]?.results??[]){
  const panel=el(grid,'article');
  el(panel,'p',symbol+' · Yahoo Finance 보고 종가');
  const data=similarityStudy(all.map(r=>({origin:r.origin,last:r.last,daily:r.results.find(x=>x.symbol===symbol).daily})));
  if(!data){el(panel,'small','입력 방향 또는 종가 연결 미확인');continue;}
  const p=data.next;
  if(p){
   el(panel,'small',p.origin+' 기준 · 종가 '+p.close.toFixed(2)+' → 모의 추정 '+p.value.toFixed(2)+' · '+(p.value===p.close?'보류':p.value>p.close?'상승':'하락'));
   el(panel,'small',p.from+' → '+p.through+' 자료 · 조건별 추정 '+p.low.toFixed(2)+'~'+p.high.toFixed(2));
  }
  amplitudePanel(panel,data,dates);
  const sample=data.rows.filter(r=>dates.has(r.origin));
  if(!sample.length){el(panel,'small','이전 비교일 20개와 후속 보고 종가 대기');continue;}
  const detail=fold(panel,'제안 v302 · 같은 '+sample.length+'일의 평균 절대백분율오차');
  for(const [key,label] of [['close','단순 보유'],['publicValue','공개'],['value','유사도 보정']]){
   const m=comparisonStats(sample,key);
   el(detail,'small',label+' '+m.error.toFixed(5)+'%'+(key==='close'||!m.eligible?'':' · 방향 일치 '+m.hits+'/'+m.eligible+' · 보류 '+m.flat+'일'));
  }
  for(const r of sample)el(detail,'small',r.origin+' 기준 추정 '+r.value.toFixed(2)+' → '+r.last+' 보고 '+r.actual.toFixed(2));
 }
}

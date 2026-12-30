import {validDay} from '../market/phase15-model.mjs';
import {el,fold} from './ui.mjs';

const horizon=20;
const positive=v=>Number.isFinite(v)&&v>0;
const loss=(value,actual)=>100*Math.abs(value/actual-1);

// CTA paths are scenarios, not three independent observations. A single
// disagreement across releases or conditions vetoes a directional move.
export function commonMove(r){
 const close=r.hold.value;
 const values=r.cases.flatMap(c=>[c.dated.value,c.all.value]);
 if(values.length!==(r.withoutCTA?2:6)||!positive(close)||!values.every(positive))return null;
 const min=Math.min(...values),max=Math.max(...values);
 return min>close?min:max<close?max:close;
}

// Scale by the fraction of the maximum possible reduction in absolute
// percentage error achieved against holding. The triangle inequality caps
// this at one. Use only settled pairs, including the close at the origin.
export function rollingCalibration(series,move=commonMove){
 const history=[],residuals=[],rows=[];
 let end=null,next=null;
 for(const {origin,last,daily:r} of series){
  if(next||!validDay(origin)||(end&&end>origin))return null;
  const close=r.hold.value,raw=move(r);
  if(!positive(raw)||!positive(r.publicOnly.value))return null;
  let prediction=null;
  if(history.length===horizon){
   const gain=history.reduce((s,x)=>s+x.gain,0);
   const limit=history.reduce((s,x)=>s+x.limit,0);
   const weight=limit?Math.min(1,Math.max(0,gain/limit)):0;
   const value=close+weight*(raw-close);
   const sorted=residuals.slice().sort((a,b)=>a-b);
   const radius=sorted.length>=10?sorted[Math.ceil(.9*sorted.length)-1]*close:null;
   prediction={origin,from:history[0].origin,through:end,weight,close,raw,value,
    low:radius==null?null:Math.max(0,value-radius),high:radius==null?null:value+radius,n:sorted.length};
  }
  if(last===undefined){
   if(r.settlement!==undefined||r.actual!=null)return null;
   next={origin,prediction};
   continue;
  }
  const actual=r.settlement;
  if(!validDay(last)||last<=origin||!positive(actual)||Math.sign(actual-close)!==r.actual)return null;
  if(prediction){
   rows.push({...prediction,last,actual,publicValue:r.publicOnly.value});
   residuals.push(Math.abs(actual-prediction.value)/close);
   if(residuals.length>horizon)residuals.shift();
  }
  history.push({origin,gain:loss(close,actual)-loss(raw,actual),limit:100*Math.abs(raw-close)/actual});
  if(history.length>horizon)history.shift();
  end=last;
 }
 return {rows,next:next?.prediction??null};
}

export function comparisonStats(rows,key){
 if(!rows.length)return null;
 let error=0,hits=0,flat=0,eligible=0,covered=0,bands=0;
 for(const r of rows){
  error+=loss(r[key],r.actual);
  if(r.actual!==r.close){
   eligible++;
   if(r[key]===r.close)flat++;
   else if(Math.sign(r[key]-r.close)===Math.sign(r.actual-r.close))hits++;
  }
  if(r.low!=null){
   bands++;
   if(r.actual>=r.low&&r.actual<=r.high)covered++;
  }
 }
 return {error:error/rows.length,hits,eligible,flat,covered,bands};
}

export function calibrationPanel(parent,history,recent,pending){
 const box=fold(parent,'제안 v282 · 이전 오차로 조정한 다음 거래일 전망');
 el(box,'small','1.5 Yahoo Finance 보고 종가 · 최근 최대 60거래일 중 '+(history.length+recent.length)+'일 사용. 발표 확인·전체 자료와 사용 가능한 CTA 조건이 모두 같은 방향이면 가장 작은 변동폭을 씁니다. 방향이 갈리면 종가를 유지합니다.');
 el(box,'small','직전 20개 비교일에 단순 보유보다 줄인 오차를 최대 감소 가능 폭으로 나눈 비율만 반영합니다(0~100%). 사후 연구이며 화면 12 성과에 포함하지 않습니다.');
 const all=[...history,...recent];
 if(all.length<horizon){el(box,'small','이전 비교일 20개 미만 · 조정 보류');return;}
 const partial=history.filter(r=>r.results[0].daily.withoutCTA);
 if(partial.length){
  const note=fold(box,'제안 v284 · CTA 제외 사전 자료 '+partial.length+'일');
  el(note,'small','시작 전 28일 이내 사용 가능한 1개월 CTA 판본이 없어 발표 확인과 전체 두 추정만 사용했습니다. 최근 20일 CTA 비교에는 포함하지 않습니다.');
  for(const r of partial){
   const {rows}=r.results[0].daily;
   const day=fold(note,r.origin+' → '+r.last+' · '+rows.length+'개');
   day.ontoggle=()=>{
    if(!day.open||day.childElementCount>1)return;
    for(const e of rows)el(day,'small',[e.label,e.source,e.basis,e.kind,e.status,e.published].filter(Boolean).join(' · '));
   };
  }
 }
 const review=fold(box,'제안 v299 · 발표판과 계약 전망을 바꿔도 유지되는 방향');
 el(review,'small','공개 5개에 사전 보고만 더한 경우와 사전 발표 추정까지 더한 경우를 전체 모형과 비교합니다. 전체 모형에서는 물가 전체·근원을 함께 넣거나 빼고 GPU도 포함·제외합니다. 누락은 양 끝 방향, CTA는 조건별로 계산합니다.');
 el(review,'small','두 제품의 다음 분기 전망이 함께 있으면 DRAM과 NAND를 동시에 교체한 경우도 비교합니다. 모든 경우가 종가 한쪽에 있을 때 가장 가까운 값을 쓰고, 방향이 갈리면 종가를 유지합니다. 범위는 모의 추정의 차이입니다.');
 const details=el(review,'div');details.className='risk-grid';
 const grid=el(box,'div');grid.className='risk-grid';
 for(const {symbol} of all[0].results){
  const series=(pending?[...all,pending]:all).map(r=>({
   origin:r.origin,last:r.last,daily:r.results.find(x=>x.symbol===symbol).daily
  }));
  const data=rollingCalibration(series);
  const joint=rollingCalibration(series,r=>r.consensus?.value);
  if(joint)releaseCard(details,symbol,joint,series,recent);
  const card=el(grid,'article');el(card,'p',symbol);
  if(!data){el(card,'small','종가 또는 기준일 불일치로 보류');continue;}
  const p=data.next;
  if(p){
   el(card,'p',p.origin+' 기준 · 종가 '+p.close.toFixed(2)+' → 모의 추정 '+p.value.toFixed(2)+' · '+(p.value>p.close?'상승':p.value<p.close?'하락':'종가 유지'));
   el(card,'small',p.from+' → '+p.through+' · 공통 추정 '+p.raw.toFixed(2)+' · 변동폭 반영 '+(p.weight*100).toFixed(1)+'%');
   if(p.low!=null)el(card,'small','제안 v283 · 이전 오차 '+p.n+'개의 90백분위 참고 범위 '+p.low.toFixed(2)+'~'+p.high.toFixed(2)+' · 확률 보장 없음');
  }
  const dates=new Set(recent.map(r=>r.origin));
  const rows=data.rows.filter(r=>dates.has(r.origin));
  if(!rows.length){el(card,'small','조정 후 비교 가능한 종가 대기');continue;}
  el(card,'p',rows[0].origin+' → '+rows.at(-1).last+' · '+rows.length+'일 평균 절대백분율오차');
  for(const [label,key] of [['단순 보유','close'],['공개','publicValue'],['공통 방향','raw'],['조정 후','value']]){
   const m=comparisonStats(rows,key);
   el(card,'small',label+' '+m.error.toFixed(5)+'%'+(key==='close'?'':' · 방향 일치 '+m.hits+'/'+m.eligible+' · 판단 보류 '+m.flat));
   if(key==='value'&&m.bands)el(card,'small','참고 범위 내 종가 '+m.covered+'/'+m.bands+'일');
  }
 }
}

function releaseCard(grid,symbol,joint,series,recent){
 const card=el(grid,'article');
 el(card,'p',symbol);
 const p=joint.next;
 if(p){
  const c=series.at(-1).daily.consensus;
  el(card,'small',p.origin+' 기준 · 판본 '+c.combinations+'조합 · '+(c.next?'다음 분기 비교 포함':'다음 분기 쌍 미확인'));
  el(card,'small','모의 범위 '+c.low.toFixed(2)+'~'+c.high.toFixed(2)+' · '+(c.direction>0?'상승':c.direction<0?'하락':'방향 보류'));
  el(card,'small','직전 20일 오차 조정 후 추정 '+p.value.toFixed(2)+' · 반영률 '+(p.weight*100).toFixed(1)+'%');
 }
 const dates=new Set(recent.map(r=>r.origin));
 const rows=joint.rows.filter(r=>dates.has(r.origin));
 if(!rows.length)return;
 const panel=fold(card,'제안 v300 · 같은 '+rows.length+'일 평균 절대백분율오차');
 const origins=new Set(rows.map(r=>r.origin));
 const paired=series.filter(r=>origins.has(r.origin)&&r.daily.consensus.next).length;
 el(panel,'small','다음 분기 두 제품을 함께 비교한 날 '+paired+'일 · 나머지는 당분기 기준입니다.');
 for(const [label,key] of [['단순 보유','close'],['공개','publicValue'],['방향 유지 시만 반영','raw'],['오차 조정 후','value']]){
  const m=comparisonStats(rows,key);
  el(panel,'small',label+' '+m.error.toFixed(5)+'%'+(key==='close'||!m.eligible?'':' · 방향 일치 '+m.hits+'/'+m.eligible+' · 보류 '+m.flat));
 }
}

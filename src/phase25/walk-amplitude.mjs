import {comparisonStats} from './walk-calibration.mjs';
import {el,fold} from './ui.mjs';

// The entire interval must agree with the public direction. Choose the
// smallest departure from the public forecast within that interval.
export function candidate({close,publicValue:base,low,high}){
 if(base===close||low<=close&&high>=close||base>close&&high<close||base<close&&low>close)return base;
 return Math.max(low,Math.min(base,high));
}

// Each absolute percentage error is a weighted absolute deviation from
// (actual-base)/delta. Use the lower median to prefer less adjustment on ties.
export function amplitudeWeight(history){
 const points=[];
 let total=0;
 for(const row of history){
  const delta=candidate(row)-row.publicValue;
  if(!delta)continue;
  const weight=Math.abs(delta)/row.actual;
  points.push({weight,ratio:(row.actual-row.publicValue)/delta});
  total+=weight;
 }
 let mass=0;
 for(const {weight,ratio} of points.sort((a,b)=>a.ratio-b.ratio)){
  mass+=weight;
  if(mass>=total/2)return Math.min(1,Math.max(0,ratio));
 }
 return 0;
}

// Input is chronological output from similarityStudy. Never learn from
// the row being predicted, including its actual close.
export function amplitudeStudy(data){
 const history=[],rows=[];
 const project=row=>{
  const weight=amplitudeWeight(history);
  const target=candidate(row);
  const value=row.publicValue+weight*(target-row.publicValue);
  return {...row,weight,target,amplitude:value,from:history[0].origin,through:history.at(-1).last};
 };
 for(const row of data.rows){
  if(history.length===20)rows.push(project(row));
  history.push(row);
  if(history.length>20)history.shift();
 }
 return {rows,next:data.next&&history.length===20?project(data.next):null};
}

export function amplitudePanel(parent,data,dates){
 const {rows,next}=amplitudeStudy(data);
 const box=fold(parent,'제안 v303 · 공개 방향을 유지하는 변동폭 보정');
 el(box,'small','조건별 추정이 모두 공개 방향과 같을 때만 공개 추정에 가장 가까운 범위 끝까지 조정합니다. 범위 안이면 그대로 둡니다. 직전 20개 확정 비교일의 평균 절대백분율오차가 가장 작은 반영률을 사용합니다.');
 if(next){
  el(box,'small',next.origin+' 기준 · 공개 추정 '+next.publicValue.toFixed(2)+' → 변동폭 보정 추정 '+next.amplitude.toFixed(2));
  el(box,'small',next.from+' → '+next.through+' · 반영률 '+(100*next.weight).toFixed(1)+'%'+(next.target===next.publicValue?' · 조정 대상 아님':''));
 }
 const sample=rows.filter(r=>dates.has(r.origin));
 if(!sample.length){el(box,'small','유사도 비교 20개 이후의 보고 종가 대기');return;}
 const detail=fold(box,'제안 v304 · 같은 '+sample.length+'일의 평균 절대백분율오차');
 const changes=sample.filter(r=>r.publicValue!==r.amplitude);
 const improved=changes.filter(r=>Math.abs(r.amplitude-r.actual)<Math.abs(r.publicValue-r.actual)).length;
 el(detail,'small','변동폭 조정 '+changes.length+'일 · 공개 대비 오차 감소 '+improved+'일');
 for(const [key,label] of [['close','단순 보유'],['publicValue','공개'],['value','유사도 보정'],['amplitude','변동폭 보정']]){
  const m=comparisonStats(sample,key);
  el(detail,'small',label+' '+m.error.toFixed(5)+'%'+(key==='close'||!m.eligible?'':' · 방향 일치 '+m.hits+'/'+m.eligible+' · 보류 '+m.flat+'일'));
 }
 for(const r of changes)el(detail,'small',r.origin+' 기준 · 반영률 '+(100*r.weight).toFixed(1)+'% · 추정 '+r.amplitude.toFixed(2)+' → '+r.last+' 보고 '+r.actual.toFixed(2));
}

import {el,fold} from './ui.mjs';
import {validDay} from '../market/phase15-model.mjs';

// Use the actual admitted set, not every series in the restored archive.
export function admittedRows(daily){
 const snapshot=daily.receipts?.snapshot;
 if(!Array.isArray(snapshot?.admitted))return null;
 const rows=daily.rows.filter(r=>r.fixed||snapshot.admitted.includes(r.id));
 return rows.length===47-snapshot.bounds.missing&&new Set(rows.map(r=>r.id)).size===rows.length?rows:null;
}

export function coverageChoice(current,earlier,prefer){
 const a=admittedRows(current),b=admittedRows(earlier);
 if(!a||!b)return null;
 const shifted=prefer(a,b);
 const d=shifted?earlier:current;
 const {stress,estimate,definitions}=d.receipts.snapshot;
 const close=d.hold.value;
 // Keep only the movement common to every combination and missing-slot sign.
 const value=stress.low>close?stress.low:stress.high<close?stress.high:close;
 const guarded={value,direction:Math.sign(value-close),
  error:d.settlement==null?null:100*Math.abs(value/d.settlement-1)};
 return {shifted,count:(shifted?b:a).length,estimate,guarded,stress,definitions};
}

// One matched observation per trading day, even when multiple scenarios agree.
export function matchedRuns(runs){
 const sample=[];
 let through=null;
 for(const r of runs){
  if(!validDay(r.origin)||!validDay(r.last)||r.origin>=r.last||(through&&through>r.origin))return null;
  through=r.last;
  if(r.results.length!==2||!['NDX','SPX'].every(s=>r.results.some(x=>x.symbol===s)))continue;
  const [a,b]=r.results.map(x=>x.daily.lag?.coverage);
  if(!a||!b||a.shifted!==b.shifted||a.count!==b.count)continue;
  if(!r.results.every(({daily:d})=>d.actual!=null&&Number.isFinite(d.settlement)&&d.settlement>0&&
   [d.lag.coverage.estimate,d.lag.coverage.guarded,d.lag.choice.receipts.snapshot.estimate,d.hold].every(m=>Number.isFinite(m.error))))continue;
  sample.push(r);
 }
 return sample;
}

export function coveragePanel(parent,runs,latest,metric){
 const sample=matchedRuns(runs);
 if(!sample)return;
 const box=fold(parent,'제안 v324 · 기준일에 쓸 수 있었던 지표로 관측 구간 선택');
 el(box,'small','공개 5개와 발표·입수·판본 근거가 있는 자료만 셉니다. 기존 자료의 출처와 보고·추정 구분을 유지하면서 지표가 늘 때만 한 거래일 앞당깁니다. 미확인 지표와 추가 자료 포함 여부, CTA 조건에 따라 방향이 갈리면 종가를 유지합니다.');
 if(latest?.results.every(x=>x.daily.lag.coverage)){
  for(const {symbol,daily:d} of latest.results){
   const {coverage:c,start,middle,end}=d.lag;
   el(box,'p',symbol+' · '+latest.origin+' 기준 · '+(c.shifted?start+' → '+middle:middle+' → '+end)+' · '+c.count+'/47개');
   el(box,'small','Yahoo Finance 보고 종가 '+d.hold.value.toFixed(2)+' · 모의 추정 '+c.estimate.value.toFixed(2)+' · 공통 방향만 반영 '+c.guarded.value.toFixed(2)+' · '+['하락','보류','상승'][c.guarded.direction+1]);
  }
 }
 definitionPanel(box,latest,sample,metric);
 if(!sample.length)return;
 const full=r=>r.results[0].daily.lag.coverage.count===47;
 const detail=fold(box,'제안 v325 · 전체 입력일과 일부 입력일 분리 비교');
 el(detail,'small',sample[0].origin+' → '+sample.at(-1).last+' · 결과 확인 '+sample.length+'거래일 · 기존 선택과 다른 날 '+sample.filter(r=>r.results[0].daily.lag.coverage.shifted!==r.results[0].daily.lag.choice.shifted).length+'일 · 미결 추정 제외');
 el(detail,'small','같은 날짜의 평균 절대백분율오차가 단순 보유와 조정 전보다 모두 낮은지 비교합니다. 대안 자료가 포함된 사후 모의이며 실제 발행 성과에서 제외합니다.');
 for(const [name,subset] of [['47개 모두 사용',sample.filter(full)],['일부 사용',sample.filter(r=>!full(r))]]){
  if(!subset.length){el(detail,'p',name+' · 결과 확인 전');continue;}
  const section=fold(detail,name+' · '+subset.length+'거래일');
  const grid=el(section,'div');grid.className='risk-grid';
  for(const symbol of ['NDX','SPX']){
   const rows=subset.map(r=>r.results.find(x=>x.symbol===symbol).daily);
   const card=el(grid,'article');
   el(card,'p',symbol+' · '+subset[0].origin+' → '+subset.at(-1).last);
   metric(card,rows,'단순 보유',d=>d.hold);
   metric(card,rows,'기존 구간 선택',d=>d.lag.choice.receipts.snapshot.estimate);
   metric(card,rows,'조정 전',d=>d.lag.coverage.estimate);
   metric(card,rows,'공통 방향만 반영',d=>d.lag.coverage.guarded);
  }
 }

 const changes=sample.filter(r=>r.results[0].daily.lag.coverage.shifted!==r.results[0].daily.lag.choice.shifted);
 if(!changes.length)return;
 const compare=fold(detail,'제안 v326 · 관측 구간 선택이 달라진 '+changes.length+'일');
 el(compare,'small','각 날짜의 입력 개수와 변동 구간을 비교합니다. 두 방식에서 기준일 전 근거가 없는 지표는 계산에서 제외합니다.');
 for(const symbol of ['NDX','SPX']){
  const rows=changes.map(r=>r.results.find(x=>x.symbol===symbol).daily);
  const different=rows.filter(d=>Math.abs(d.lag.choice.receipts.snapshot.estimate.value-d.lag.coverage.estimate.value)>1e-9).length;
  el(compare,'p',symbol+' · 추정값이 달라진 날 '+different+'일');
  metric(compare,rows,'단순 보유',d=>d.hold);
  metric(compare,rows,'기존 구간 선택',d=>d.lag.choice.receipts.snapshot.estimate);
  metric(compare,rows,'사전 근거로 선택',d=>d.lag.coverage.estimate);
 }
 for(const {origin,results} of changes){
  const {choice,coverage,start,middle,end}=results[0].daily.lag;
  const window=shift=>shift?start+' ~ '+middle:middle+' ~ '+end;
  el(compare,'small',origin+' 기준 · 기존 '+window(choice.shifted)+' ('+(47-choice.receipts.snapshot.bounds.missing)+'개) → 사전 근거 '+window(coverage.shifted)+' ('+coverage.count+'개)');
 }
}

function definitionPanel(parent,latest,sample,metric){
 const available=r=>r.results.every(x=>x.daily.lag.coverage?.definitions);
 const rows=sample.filter(available);
 if(!rows.length&&!(latest&&available(latest)))return;
 const box=fold(parent,'제안 v329 · 동일 정의 미확인 자료를 함께 제외한 비교');
 el(box,'small','1.5 B690의 2026-12-30 대조표를 사후 적용합니다. 기준일에 사용한 대안만 묶어서 빼고 다른 비중과 관측 구간은 유지합니다. 대안 제외와 포함 시의 CTA 조건 모두 같은 방향이면 종가에 가장 가까운 값만 반영합니다. 나머지는 종가를 유지합니다.');
 if(latest&&available(latest)){
  const c=latest.results[0].daily.lag.coverage;
  el(box,'p',latest.origin+' 기준 · 입력 '+c.count+'개 중 대안 '+c.definitions.removed+'개 제외 후 '+(c.count-c.definitions.removed)+'개');
  for(const {symbol,daily:d} of latest.results){
   const {definitions:f,estimate}=d.lag.coverage;
   el(box,'small',symbol+' · 대안 포함 추정 '+estimate.value.toFixed(2)+' · 제외 추정 '+f.without.value.toFixed(2)+' · 공통 방향 추정 '+f.common.value.toFixed(2));
  }
 }
 for(const full of [true,false]){
  const subset=rows.filter(r=>(r.results[0].daily.lag.coverage.count===47)===full);
  if(!subset.length)continue;
  const detail=fold(box,'제안 v330 · '+(full?'전체':'일부')+' 입력 '+subset.length+'거래일 · 대안 적용 전후');
  el(detail,'small',subset[0].origin+' → '+subset.at(-1).last+' · 같은 기간 평균 절대백분율오차가 단순 보유와 대안 포함 방식보다 모두 낮은지 확인합니다. 실제 발행 성과에서 제외합니다.');
  const grid=el(detail,'div');grid.className='risk-grid';
  for(const symbol of ['NDX','SPX']){
   const days=subset.map(r=>r.results.find(x=>x.symbol===symbol).daily);
   const card=el(grid,'article');
   el(card,'p',symbol+' · 대안 사용 '+days.filter(d=>d.lag.coverage.definitions.removed>0).length+'일');
   metric(card,days,'단순 보유',d=>d.hold);
   metric(card,days,'대안 포함',d=>d.lag.coverage.estimate);
   metric(card,days,'대안 제외',d=>d.lag.coverage.definitions.without);
   metric(card,days,'공통 방향',d=>d.lag.coverage.definitions.common);
   const blocks=definitionBlocks(subset);
   if(blocks.length>1){
    const periods=fold(card,'제안 v331 · 연속 20거래일씩 비교');
    el(periods,'small','평균 절대백분율오차 · 보유 / 대안 포함 / 제외 / 공통 방향 순 · 종가 연결이 끊기거나 입력 구분이 바뀌면 나눕니다.');
    for(const block of blocks){
     const series=block.map(r=>r.results.find(x=>x.symbol===symbol).daily);
     const errors=series.map(d=>{
      const {estimate,definitions}=d.lag.coverage;
      return [d.hold,estimate,definitions.without,definitions.common].map(m=>m.error);
     });
     const mean=errors[0].map((_,i)=>(errors.reduce((sum,e)=>sum+e[i],0)/series.length).toFixed(5)+'%');
     el(periods,'small',block[0].origin+' → '+block.at(-1).last+' · '+mean.join(' / '));
    }
   }
  }
 }
}

// Group backwards from the latest settlement. Never fill a break with a
// different input class or score an incomplete block as twenty sessions.
export function definitionBlocks(sample){
 const blocks=[];
 let current=[];
 for(let i=sample.length-1;i>=0;i--){
  const r=sample[i],next=current[0];
  if(next&&(r.last!==next.origin||r.results.some(({symbol,daily})=>
   daily.settlement!==next.results.find(x=>x.symbol===symbol)?.daily.hold.value)))current=[];
  current.unshift(r);
  if(current.length===20){
   blocks.unshift(current);
   current=[];
  }
 }
 return blocks;
}

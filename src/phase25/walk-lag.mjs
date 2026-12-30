import {coverageChoice,coveragePanel} from './walk-coverage.mjs';
import {snapshotPanel} from './walk-snapshots.mjs';
import {marketDay} from './walk-receipts.mjs';
import {rollingCalibration,comparisonStats} from './walk-calibration.mjs';
import {disposition} from './source-gaps.mjs';
import {dailySummary} from './walk-direction.mjs';
import {el,fold} from './ui.mjs';

// Compare only evidence available to the two runs. Never rank windows
// by their result, predicted direction, or the number of correct calls.
export function preferEarlier(current,earlier){
 if(earlier.length<=current.length)return false;
 const byId=new Map(earlier.map(r=>[r.id,r]));
 if(byId.size!==earlier.length||new Set(current.map(r=>r.id)).size!==current.length)return false;
 return current.every(r=>{
  const other=byId.get(r.id);
  if(!other||!r.source||r.source!==other.source||r.kind!==other.kind)return false;
  if(r.fixed)return other.fixed&&r.basis===other.basis;
  if(other.fixed||!r.uncertain&&other.uncertain)return false;
  return !['발표 보고','발표 추정'].includes(r.status)||r.status===other.status;
 });
}

export function lagComparison(w,current,earlier){
 const e=w.earlier;
 if(!earlier||e.origin!==w.origin||e.last!==w.last||e.end!==w.start||
    !(e.start<w.start&&w.start<w.end&&w.end<w.origin)||
    earlier.hold.value!==current.hold.value||earlier.settlement!==current.settlement)return null;
 const close=current.hold.value;
 const low=Math.min(current.consensus.low,earlier.consensus.low);
 const high=Math.max(current.consensus.high,earlier.consensus.high);
 const value=low>close?low:high<close?high:close;
 const ids=new Set(current.rows.map(r=>r.id));
 const extra=earlier.rows.filter(r=>!ids.has(r.id));
 const shifted=preferEarlier(current.rows,earlier.rows);
 const selected=shifted?earlier:current;
 const choice={shifted,start:shifted?e.start:w.start,end:shifted?e.end:w.end,
  rows:selected.rows,receipts:selected.receipts,sourceCheck:selected.sourceCheck,datedCount:selected.datedCount,estimate:selected.consensus};
 return {coverage:coverageChoice(current,earlier,preferEarlier),choice,earlierRows:earlier.rows,start:e.start,middle:w.start,end:w.end,count:earlier.count,prior:earlier.datedCount,extra,
  earlier:earlier.consensus,combined:{low,high,value,direction:Math.sign(value-close),
   error:w.last?100*Math.abs(value/current.settlement-1):null}};
}

const aligned=r=>r.results.length===2&&r.results.every(x=>x.daily.lag)&&
  JSON.stringify(r.results[0].daily.lag.earlierRows)===JSON.stringify(r.results[1].daily.lag.earlierRows);
export function lagPanel(parent,runs,pending,history=[]){
 const sample=runs.filter(aligned);
 const latest=pending&&aligned(pending)?pending:null;
 if(!latest&&!sample.length)return;
 const box=fold(parent,'제안 v309 · 일별 관측 구간을 한 거래일 앞당긴 비교');
 el(box,'small','공개 5개와 예측 기준일을 고정하고 지연 적용하는 일별 관측을 한꺼번에 옮깁니다. 두 구간의 조건별 추정이 모두 같은 방향이면 종가에 가장 가까운 값을 쓰고, 그 외에는 종가를 유지합니다. 사후 모의로 실제 성과에서 제외합니다.');
 if(latest){
  const d=latest.results[0].daily,l=d.lag;
  el(box,'p',latest.origin+' 기준 · '+l.middle+' → '+l.end+' 입력 '+d.count+'개 · '+l.start+' → '+l.middle+' 입력 '+l.count+'개');
  el(box,'small','공개 5개 포함 사전 발표 확인 · 기존 '+d.datedCount+'개 / 앞당긴 구간 '+l.prior+'개');
  for(const {symbol,daily} of latest.results){
   const {earlier,combined}=daily.lag;
   el(box,'p',symbol+' · Yahoo Finance 보고 종가 '+daily.hold.value.toFixed(2));
   el(box,'small','기존 추정 '+daily.consensus.value.toFixed(2)+' · 앞당긴 추정 '+earlier.value.toFixed(2)+' · 두 구간 종합 '+combined.value.toFixed(2)+' · '+['하락','보류','상승'][combined.direction+1]);
  }
  if(l.extra.length){
   const detail=fold(box,'제안 v310 · 앞당긴 구간에서만 사용한 지표 '+l.extra.length+'개');
   for(const r of l.extra){
    el(detail,'p',r.label+' · '+r.source+' · '+r.kind);
    el(detail,'small','기준 '+r.basis+' · '+(r.published?'발표·보도 '+r.published:'발표일 미확인'));
    el(detail,'small','기존 구간 제외 · '+(d.issues.get(r.id)??'관측 쌍 미확인'));
   }
  }
 }
 selectionPanel(box,sample,latest);
 coveragePanel(box,[...history,...runs].filter(aligned),latest,showMetric);
 selectionHistory(box,history,runs,pending);
 if(!sample.length)return;
 const detail=fold(box,'제안 v311 · 같은 '+sample.length+'일의 평균 절대백분율오차');
 for(const {symbol} of sample[0].results){
  const rows=sample.map(r=>r.results.find(x=>x.symbol===symbol).daily);
  el(detail,'p',symbol+' · '+sample[0].origin+' → '+sample.at(-1).last);
  for(const [name,read] of [['단순 보유',r=>r.hold],['공개',r=>r.publicOnly],['기존',r=>r.consensus],['앞당긴 구간',r=>r.lag.earlier],['두 구간 종합',r=>r.lag.combined]]){
   showMetric(detail,rows,name,read);
  }
 }
}

function selectionPanel(parent,sample,latest){
 const box=fold(parent,'제안 v312 · 관측 구간 선택과 47개 지표 활용');
 el(box,'small','기존 구간의 모든 지표와 출처, 보고·추정 구분, 사전 발표 근거를 유지하면서 입력이 늘 때만 한 거래일 앞선 구간을 씁니다. 두 구간의 값을 섞지 않습니다.');
 if(latest){
  const d=latest.results[0].daily,c=d.lag.choice;
  el(box,'p',latest.origin+' 기준 · '+(c.shifted?'앞선':'기존')+' 구간 '+c.start+' → '+c.end+' · '+c.rows.length+'/47개 사용');
  el(box,'small','공개 5개 포함 사전 발표 확인 '+c.datedCount+'개 · 발표일 또는 최초 판본 미확인 '+(c.rows.length-c.datedCount)+'개 · 미사용 '+(47-c.rows.length)+'개');
  for(const {symbol,daily} of latest.results){
   const m=daily.lag.choice.estimate;
   el(box,'small',symbol+' · Yahoo Finance 보고 종가 '+daily.hold.value.toFixed(2)+' → 모의 추정 '+m.value.toFixed(2)+' · '+['하락','보류','상승'][m.direction+1]);
  }
  const checks=latest.results.map(x=>x.daily.lag.choice.sourceCheck);
  if(checks.every(Boolean)){
   const check=checks[0];
   const test=fold(box,'제안 v315 · 선택 구간에서 동일 정의 미확인 대안 제외');
   el(test,'small','대안 제외 후 공개 포함 '+check.count+'개 · 그중 공개와 사전 발표 자료 '+check.priorCount+'개 · 제외·누락 '+check.range.missing+'개를 양 끝 방향으로 가정한 모의 범위입니다.');
   for(const [i,{symbol}] of latest.results.entries()){
    const r=checks[i];
    el(test,'small',symbol+' · 대안 제외 추정 '+r.neutral.value.toFixed(2)+' · 사전 발표 기준 추정 '+r.dated.value.toFixed(2));
    el(test,'small',r.range.low.toFixed(2)+'~'+r.range.high.toFixed(2)+' · '+['하락 유지','방향 보류','상승 유지'][r.robust.direction+1]);
   }
  }
  const proof=fold(box,'제안 v318 · 발표일과 입수일을 구분한 모의 추정');
  const added=c.receipts.extra;
  el(proof,'small',latest.origin+' 기준 · 공개 5개 포함 사전 발표 확인 '+c.datedCount+'개 + 사전 입수만 확인 '+added.length+'개 = '+(c.datedCount+added.length)+'개 · 전체 47개 중 제외 '+(47-c.datedCount-added.length)+'개');
  el(proof,'small','발표일을 모를 때는 1.5 입수 기록이 뉴욕 기준일 전인 자료만 추가합니다. 시각이 없는 입수일은 원문 날짜를 유지합니다. 두 관측값의 변화는 늦게 입수한 날짜로 판단합니다. 당일 입수와 판본 미확인은 제외합니다. CTA 조건별 방향이 갈리면 종가를 유지합니다.');
  for(const {symbol,daily} of latest.results){
   const {dated,expanded}=daily.lag.choice.receipts;
   el(proof,'small',symbol+' · 발표 기준 추정 '+dated.value.toFixed(2)+' → 입수 기록 포함 추정 '+expanded.value.toFixed(2));
  }
  for(const r of c.rows)if(added.includes(r.id))el(proof,'small',[r.label,r.source,'기준 '+r.basis,r.kind,'입수 '+r.received,'판정일 '+marketDay(r.received)].join(' · '));
  const stress=fold(proof,'제안 v320 · 제외 지표의 방향이 바뀌는 경우');
  el(stress,'small','제외한 자리에 모두 하락 또는 모두 상승을 넣고 CTA 조건도 함께 바꾼 모의 범위입니다. 범위에 종가가 들어가면 방향을 보류합니다. 통계적 신뢰구간은 아닙니다.');
  for(const {symbol,daily} of latest.results){
   const {low,high}=daily.lag.choice.receipts.bounds;
   const close=daily.hold.value;
   el(stress,'small',symbol+' · '+low.toFixed(2)+' ~ '+high.toFixed(2)+' · '+(low>close?'상승':high<close?'하락':'방향 보류'));
  }
  for(const r of c.rows){
   if(r.fixed||added.includes(r.id)||r.status.startsWith('발표 '))continue;
   const reason=r.uncertain?'판본 미확인':r.received?'기준일 전 입수 미확인 · '+r.received:r.status;
   el(stress,'small',[r.label,r.source,r.basis,r.kind,reason].join(' · '));
  }
  const list=fold(box,'제안 v313 · 선택한 구간의 출처와 기준일');
  const review=disposition();
  const gaps=new Map(review?.items.filter(r=>r.required).map(r=>[r.id,r.required]));
  if(gaps.size)el(list,'small','1.5 B690 · '+review.checkedOn+' 대조 기준 · 동일 정의 미확인 대안 '+c.rows.filter(r=>gaps.has(r.id)).length+'개 포함');
  for(const r of c.rows)el(list,'small',[r.label,r.source,'기준 '+r.basis,r.kind,r.status,r.published&&'발표·보도 '+r.published,r.received&&'입수 '+r.received,
   gaps.has(r.id)&&'대안 사용 · 미확인 원자료 '+gaps.get(r.id)].filter(Boolean).join(' · '));
 }
 snapshotPanel(box,latest,sample,showMetric);
 if(!sample.length)return;
 const detail=fold(box,'제안 v314 · 선택 규칙 적용 전후 '+sample.length+'일 비교');
 const decisions=sample.map(r=>r.results[0].daily.lag.choice);
 el(detail,'small','앞선 구간 선택 '+decisions.filter(c=>c.shifted).length+'일 · 47개 모두 사용 '+decisions.filter(c=>c.rows.length===47).length+'일 · 사후 모의 평균 절대백분율오차');
 const receipts=fold(box,'제안 v319 · 사전 입수 자료 추가 전후 비교');
 const changed=decisions.filter(c=>c.receipts.extra.length).length;
 el(receipts,'small',sample[0].origin+' → '+sample.at(-1).last+' · '+sample.length+'거래일 중 추가 입수 자료를 쓴 날 '+changed+'일 · 평균 절대백분율오차가 발표 기준과 단순 보유보다 모두 낮은지 비교합니다.');
 for(const {symbol} of sample[0].results){
  const rows=sample.map(r=>r.results.find(x=>x.symbol===symbol).daily);
  el(receipts,'p',symbol);
  showMetric(receipts,rows,'단순 보유',r=>r.hold);
  showMetric(receipts,rows,'발표 기준',r=>r.lag.choice.receipts.dated);
  showMetric(receipts,rows,'사전 입수 포함',r=>r.lag.choice.receipts.expanded);
  el(detail,'p',symbol+' · '+sample[0].origin+' → '+sample.at(-1).last);
  const metrics=[['단순 보유',r=>r.hold],['기존 구간',r=>r.consensus],['선택 후',r=>r.lag.choice.estimate]];
  if(rows.every(r=>r.lag.choice.sourceCheck))metrics.push(['선택 후 대안 제외',r=>r.lag.choice.sourceCheck.neutral],
   ['선택 후 대안 제외·사전 발표',r=>r.lag.choice.sourceCheck.dated]);
  for(const [name,read] of metrics){
   showMetric(detail,rows,name,read);
  }
 }
 for(const [i,c] of decisions.entries())if(c.shifted)el(detail,'small',sample[i].origin+' 기준 · '+c.start+' → '+c.end+' · 입력 '+sample[i].results[0].daily.count+'개에서 '+c.rows.length+'개로 확대');
}

function showMetric(detail,rows,name,read){
 const m=dailySummary(rows,read);
 const flat=rows.filter(r=>r.actual!==0&&read(r).direction===0).length;
 el(detail,'small',name+' '+m.error.toFixed(5)+'%'+(name==='단순 보유'||!m.up&&!m.down?'':' · 방향 일치 '+m.hits+'/'+(m.up+m.down)+' · 보류 '+flat+'일'));
}

// Keep a contiguous run. Missing or mismatched windows reset the calibration
// rather than extending its effective horizon across an unknown interval.
export function choiceStudy(runs,symbol){
 const blocks=[];
 let recent=[],previous;
 function finish(){
  if(recent.length)blocks.push(recent);
  recent=[];
 }
 for(const run of runs){
  if(previous&&(!previous.last||previous.last>run.origin))return null;
  previous=run;
  const d=run.results.find(x=>x.symbol===symbol)?.daily;
  if(!d||!aligned(run)){
   finish();
   continue;
  }
  const prev=recent.at(-1);
  if(prev&&(prev.last!==run.origin||prev.daily.settlement!==d.hold.value))finish();
  recent.push({origin:run.origin,last:run.last,daily:d});
 }
 blocks.push(recent);
 const rows=[];
 let next=null;
 for(const series of blocks){
  const study=calibrateBlock(series);
  if(!study)return null;
  rows.push(...study.rows);
  next=study.next;
 }
 return {rows,next};
}

function calibrateBlock(series){
 const study=rollingCalibration(series,r=>r.lag.choice.estimate.value);
 if(!study)return null;
 const byDate=new Map(series.map(r=>[r.origin,r.daily]));
 for(const r of study.rows){
  const d=byDate.get(r.origin);
  r.fixed=d.consensus.value;
  r.shifted=d.lag.choice.shifted;
  r.count=d.lag.choice.rows.length;
 }
 return study;
}

function selectionHistory(parent,history,runs,pending){
 const series=[...history,...runs];
 if(pending)series.push(pending);
 const panel=fold(parent,'제안 v316 · 관측 구간 선택 후 이전 오차로 변동폭 조정');
 el(panel,'small','직전 20개 연속 비교일에 단순 보유보다 오차가 줄어든 만큼 선택 모형의 변동폭을 반영합니다. 종가 연결이 끊기면 다시 20일을 기다립니다. 실제 발행 성과에서 제외합니다.');
 const grid=el(panel,'div');grid.className='risk-grid';
 for(const {symbol} of series[0]?.results??[]){
  const card=el(grid,'article');
  el(card,'p',symbol+' · Yahoo Finance 보고 종가 기준');
  const study=choiceStudy(series,symbol);
  if(!study){el(card,'small','비교일 또는 종가 확인 필요');continue;}
  const p=study.next;
  if(p){
   el(card,'small',p.origin+' 기준 · 선택 추정 '+p.raw.toFixed(2)+' → 조정 추정 '+p.value.toFixed(2));
   el(card,'small',p.from+' → '+p.through+' · 반영률 '+(100*p.weight).toFixed(1)+'%'+(p.value===p.close?' · 종가 유지':''));
   if(p.low!=null)el(card,'small','이전 오차 '+p.n+'개의 90백분위 참고 범위 '+p.low.toFixed(2)+'~'+p.high.toFixed(2)+' · 확률 보장 없음');
  }else if(pending)el(card,'small','연속 비교일 20개 또는 입력 근거 확인 대기');
  const periods=[['최근',runs],['이전',history]];
  for(const [name,period] of periods){
   const origins=new Set(period.map(r=>r.origin));
   const rows=study.rows.filter(r=>origins.has(r.origin));
   if(!rows.length)continue;
   const detail=fold(card,'제안 v317 · '+name+' '+rows.length+'일 평균 절대백분율오차');
   el(detail,'small',rows[0].origin+' → '+rows.at(-1).last+' · 앞선 구간 선택 '+rows.filter(r=>r.shifted).length+'일 · 47개 사용 '+rows.filter(r=>r.count===47).length+'일');
   for(const [key,label] of [['close','단순 보유'],['fixed','기존 구간'],['raw','선택 후'],['value','선택 후 조정']]){
    const m=comparisonStats(rows,key);
    el(detail,'small',label+' '+m.error.toFixed(5)+'%'+(key==='close'||!m.eligible?'':' · 방향 일치 '+m.hits+'/'+m.eligible+' · 보류 '+m.flat+'일'));
   }
  }
 }
}

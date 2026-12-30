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
  rows:selected.rows,sourceCheck:selected.sourceCheck,datedCount:selected.datedCount,estimate:selected.consensus};
 return {choice,earlierRows:earlier.rows,start:e.start,middle:w.start,end:w.end,count:earlier.count,prior:earlier.datedCount,extra,
  earlier:earlier.consensus,combined:{low,high,value,direction:Math.sign(value-close),
   error:w.last?100*Math.abs(value/current.settlement-1):null}};
}

export function lagPanel(parent,runs,pending){
 const aligned=r=>r.results.length===2&&r.results.every(x=>x.daily.lag)&&
  JSON.stringify(r.results[0].daily.lag.earlierRows)===JSON.stringify(r.results[1].daily.lag.earlierRows);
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
  const list=fold(box,'제안 v313 · 선택한 구간의 출처와 기준일');
  const review=disposition();
  const gaps=new Map(review?.items.filter(r=>r.required).map(r=>[r.id,r.required]));
  if(gaps.size)el(list,'small','1.5 B690 · '+review.checkedOn+' 대조 기준 · 동일 정의 미확인 대안 '+c.rows.filter(r=>gaps.has(r.id)).length+'개 포함');
  for(const r of c.rows)el(list,'small',[r.label,r.source,'기준 '+r.basis,r.kind,r.status,r.published&&'발표·보도 '+r.published,
   gaps.has(r.id)&&'대안 사용 · 미확인 원자료 '+gaps.get(r.id)].filter(Boolean).join(' · '));
 }
 if(!sample.length)return;
 const detail=fold(box,'제안 v314 · 선택 규칙 적용 전후 '+sample.length+'일 비교');
 const decisions=sample.map(r=>r.results[0].daily.lag.choice);
 el(detail,'small','앞선 구간 선택 '+decisions.filter(c=>c.shifted).length+'일 · 47개 모두 사용 '+decisions.filter(c=>c.rows.length===47).length+'일 · 사후 모의 평균 절대백분율오차');
 for(const {symbol} of sample[0].results){
  const rows=sample.map(r=>r.results.find(x=>x.symbol===symbol).daily);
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

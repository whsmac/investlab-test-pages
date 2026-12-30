import {dailySummary} from './walk-direction.mjs';
import {el,fold} from './ui.mjs';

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
 return {start:e.start,middle:w.start,end:w.end,count:earlier.count,prior:earlier.datedCount,extra,
  earlier:earlier.consensus,combined:{low,high,value,direction:Math.sign(value-close),
   error:w.last?100*Math.abs(value/current.settlement-1):null}};
}

export function lagPanel(parent,runs,pending){
 const sample=runs.filter(r=>r.results.every(x=>x.daily.lag));
 const latest=pending?.results.every(x=>x.daily.lag)?pending:null;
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
 if(!sample.length)return;
 const detail=fold(box,'제안 v311 · 같은 '+sample.length+'일의 평균 절대백분율오차');
 for(const {symbol} of sample[0].results){
  const rows=sample.map(r=>r.results.find(x=>x.symbol===symbol).daily);
  el(detail,'p',symbol+' · '+sample[0].origin+' → '+sample.at(-1).last);
  for(const [name,read] of [['단순 보유',r=>r.hold],['공개',r=>r.publicOnly],['기존',r=>r.consensus],['앞당긴 구간',r=>r.lag.earlier],['두 구간 종합',r=>r.lag.combined]]){
   const m=dailySummary(rows,read);
   const flat=rows.filter(r=>r.actual!==0&&read(r).direction===0).length;
   el(detail,'small',name+' '+m.error.toFixed(5)+'%'+(name==='단순 보유'||!m.up&&!m.down?'':' · 방향 일치 '+m.hits+'/'+(m.up+m.down)+' · 보류 '+flat+'일'));
  }
 }
}

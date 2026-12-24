import {reviewExperiments} from '../analysis/phase2-pattern-experiments.mjs';
import {researchIndexLabel,researchObservationPeriod} from './phase2-research-display.mjs';

export function mountExperiments(run,root,inputs){
 const clear=()=>root.replaceChildren();
 const add=(parent,tag,text)=>{
  const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
 };
 const num=x=>x.toLocaleString('ko-KR',{maximumFractionDigits:3});
 run.onclick=()=>{
  clear();
  try{
   const {prices,options}=inputs();
   const {rows,summary}=reviewExperiments(prices,options);
   if(!rows.length)throw Error('비교 구간과 후속 관측을 모두 확보해야 합니다.');
   add(root,'p',researchIndexLabel(options.ticker)+' · 비교 '+researchObservationPeriod(options.window)+' · 후속 '+researchObservationPeriod(options.horizon)+' · 평가 '+rows.length+'구간 · 여섯 실험 공통 '+summary[0].common+'구간');
   add(root,'p','예측력 판단 보류 · 최초 가용 시각과 실제 예측 실적은 검증되지 않았습니다.');
   add(root,'p','평가월 가정 '+(options.evaluationMonth?options.evaluationMonth+'월':'없음')+' · 검색 '+options.lookback+'년 · 최대 사례 '+options.caseCount+'건 · 이동평균 '+options.maPeriods.join('·')+'일');
   for(const [i,s] of summary.entries()){
    const card=add(root,'details','');
    add(card,'summary',s.label+' · 기본 주가와 짝지은 구간 '+s.paired+'/'+rows.length);
    if(s.paired)add(card,'p','같은 구간 평균 절대오차 '+num(s.mae)+'%p · 기본 주가 '+num(s.baseline)+'%p');
    if(i&&s.paired)add(card,'p','기본 주가보다 오차가 작은 구간 '+s.lower+'건 · 동일 '+s.equal+'건 · 큰 구간 '+s.higher+'건');
    if(s.common)add(card,'p','여섯 실험 공통 구간 평균 절대오차 '+num(s.commonMae)+'%p');
    for(const row of rows){
     const r=row.results[i];
     const lines=[row.anchor+' → '+row.target];
     if(r.count!==undefined)lines.push('사례 '+r.count+'건');
     lines.push(r.reason??('중앙값 '+num(r.median)+'%'));
     if(row.actual===null)lines.push('후속 관측 공백');
     else lines.push('관측 '+num(row.actual)+'%');
     if(r.error!==undefined)lines.push('절대오차 '+num(r.error)+'%p');
     if(row.results.every(x=>x.error!==undefined))lines.push('공통 포함');
     else if(r.error!==undefined&&row.results[0].error===undefined)lines.push('기본 주가 비교 불가');
     if(!r.audit){add(card,'p',lines.join(' · '));continue;}
     const detail=add(card,'details','');
     add(detail,'summary',lines.join(' · '));
     const {cycle,otherCycle,signals,excluded,issue,selected}=r.audit;
     if(cycle){
      const names={evaluation:'평가월 말',year:'연말',quarter:'분기 말',month:'월말'};
      add(detail,'p','달력상 경계 '+(cycle.map(x=>names[x]).join(' → ')||'없음')+' · 주기 불일치로 제외 '+otherCycle+'건');
     }
     if(issue)add(detail,'p',({stale:'유효기간 경과',unverified:'최초 가용 시각 미확인',same:'동일 관측 재사용',revision:'동일 관측일 수정본',absent:'마감 전 자료 없음','pre-window':'구간 내 신규 관측 없음'})[issue]??'관측값 또는 버전 확인 필요');
     if(signals){
      add(detail,'p','시작일과 종료일 각각 UTC 0시 전 가용한 자료입니다. 보유 수량 변화만으로 매매를 추정하지 않습니다.');
      for(const x of signals)add(detail,'p',x.label+' · '+(x.direction>0?'증가':x.direction<0?'감소':'불변')+' · '+x.from+' (가용 '+x.fromAvailable+') → '+x.to+' (가용 '+x.toAvailable+')');
      add(detail,'p','과거 구간 제외 · 자료 부족 '+excluded.missing+'건 · 동일 관측 '+excluded.reused+'건 · 방향 불일치 '+excluded.different+'건');
     }
     if(selected.length)for(const m of selected)add(detail,'p','과거 사례 '+m.start+' ~ '+m.end+' · 후속 종료 '+m.outcomeEnd);
     else add(detail,'p','선별된 과거 사례 없음');
    }
   }
  }catch(error){clear();add(root,'p','비교 보류 · '+error.message);}
 };
 return clear;
}

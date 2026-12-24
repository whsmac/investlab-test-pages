import {reviewExperiments} from '../analysis/phase2-pattern-experiments.mjs';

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
   add(root,'p',options.ticker+' · 비교 '+options.window+'일 · 후속 '+options.horizon+'일 · 평가 '+rows.length+'구간 · 여섯 실험 공통 '+summary[0].common+'구간');
   add(root,'p','예측력 판단 보류 · 최초 가용 시각과 실제 예측 실적은 검증되지 않았습니다.');
   for(const [i,s] of summary.entries()){
    const card=add(root,'details','');
    add(card,'summary',s.label+' · 기본 주가와 짝지은 구간 '+s.paired+'/'+rows.length);
    if(s.paired)add(card,'p','같은 구간 평균 절대오차 '+num(s.mae)+'%p · 기본 주가 '+num(s.baseline)+'%p');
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
     add(card,'p',lines.join(' · '));
    }
   }
  }catch(error){clear();add(root,'p','비교 보류 · '+error.message);}
 };
 return clear;
}

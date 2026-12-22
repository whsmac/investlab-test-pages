import {REGIME_LABELS,REGIME_STRATEGY_TOPICS,reviewRegimeHistory} from '../analysis/phase2-regime-review.mjs';
import {regimeResearchQuestions} from '../analysis/phase2-quarterly-plan.mjs';

let source=null;
export function setCycleSource(review){
 source=review;
 document.getElementById('qpCycleOutput')?.replaceChildren();
}

// A research lens is chosen explicitly. Five observed labels cannot select seven strategy topics.
const topics={
 'recovery-start':'growth',growth:'profit',maturity:'allocation',overheated:'reserve',
 slowing:'defense',recession:'survival','recovery-preparation':'quantity'
};
export function planCycleReview(v,id,review,consent){
 if(consent!==true)throw Error('개인 계획 사용 동의가 필요합니다.');
 const lens=REGIME_STRATEGY_TOPICS.find(x=>x.id===id);
 if(!lens)throw Error('연구할 국면을 선택하세요.');
 const {plan}=v;
 const question=regimeResearchQuestions(plan.regime).find(x=>x.id===topics[id]).question;
 const context={
  'recovery-start':()=>['미배정 계획 예산 '+v.unallocatedBudgetKrw.toLocaleString('ko-KR')+'원',plan.conditions.liquidity],
  growth:()=>['수익 목표 '+plan.goalPct+'%',plan.conditions.earnings],
  maturity:()=>[plan.vulnerability,plan.environment],
  overheated:()=>[plan.conditions.credit,plan.conditions.liquidity],
  slowing:()=>['허용낙폭 '+plan.lossLimitPct+'%',plan.vulnerability],
  recession:()=>[plan.conditions.earnings,plan.conditions.credit],
  'recovery-preparation':()=>plan.steps.map(s=>s.date+' · '+s.instrument+' 추가 목표 '+s.quantity+' · '+s.condition)
 }[id]();
 let assessment=null;
 if(review?.ticker===plan.ticker){
  const prior=reviewRegimeHistory(review.records,{ticker:plan.ticker,methodVersion:review.methodVersion,asOf:plan.recordedAt});
  if(prior.latest)assessment={date:prior.latest.asOf,label:REGIME_LABELS[prior.suppliedCandidate]??'미확정',conflict:prior.conflict,method:prior.methodVersion};
 }
 return {lens,question,context,assessment,alternatives:[...plan.alternatives]};
}

export function mountPlanCycle(root,v,labels,allowed){
 function add(p,tag,text=''){const e=document.createElement(tag);e.textContent=text;p.append(e);return e;}
 add(root,'h4','시장 국면별 전략 연구');
 add(root,'p','가정할 국면을 직접 선택하세요. 입력된 시장 후보와 별개이며 실제 국면 판정이나 매매 지시가 아닙니다.');
 const select=add(add(root,'label','연구 국면 '),'select');select.id='qpCycle';
 add(select,'option','선택하세요').value='';
 for(const lens of REGIME_STRATEGY_TOPICS)add(select,'option',lens.label).value=lens.id;
 const button=add(root,'button','국면별 계획 대조');button.type='button';button.id='qpCycleCompare';
 const out=add(root,'div');out.id='qpCycleOutput';out.setAttribute('role','status');
 select.onchange=()=>out.replaceChildren();
 button.onclick=()=>{
  out.replaceChildren();
  try{
   const result=planCycleReview(v,select.value,source,allowed()),a=result.assessment;
   add(out,'p',a?'계획 작성 당시 마지막 입력 후보 · '+a.label+' · '+a.date+' · '+a.method+(a.conflict?' · 판단 근거 상충':''):'계획 작성 시각까지 같은 지수의 입력 후보 자료 미연결');
   add(out,'h5',result.lens.label+' · '+result.lens.topic);
   add(out,'p',result.question);
   for(const line of result.context)add(out,'p',line);
   add(out,'p','비교할 계획 대안 · '+result.alternatives.map(k=>k==='mixed'?'성장·방어 혼합':labels[k]).join(' / '));
  }catch(e){out.textContent=e.message;}
 };
}

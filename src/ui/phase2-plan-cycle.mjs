import {REGIME_LABELS,REGIME_STRATEGY_TOPICS,reviewRegimeHistory} from '../analysis/phase2-regime-review.mjs';
import {parseResearchInstant as time} from '../analysis/phase2-common-contracts.mjs';
import {CONDITION_IDS,regimeResearchQuestions} from '../analysis/phase2-quarterly-plan.mjs';

let source=null;
export function setCycleSource(review){
 source=review;
 document.getElementById('qpPeriodEvidence')?.replaceChildren();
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
 let assessment=null,grounds=[];
 if(review?.ticker===plan.ticker){
  const prior=reviewRegimeHistory(review.records,{ticker:plan.ticker,methodVersion:review.methodVersion,asOf:plan.recordedAt});
  grounds=conditionSnapshot(prior.latest);
  if(prior.latest)assessment={date:prior.latest.asOf,label:REGIME_LABELS[prior.suppliedCandidate]??'미확정',conflict:prior.conflict,method:prior.methodVersion};
 }
 return {lens,question,context,assessment,grounds,alternatives:[...plan.alternatives]};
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
   for(const g of result.grounds){
    add(out,'p',labels[g.id]+' 조건 · '+v.plan.conditions[g.id]);
    add(out,'p',describe(g.input));
   }
   add(out,'h5',result.lens.label+' · '+result.lens.topic);
   add(out,'p',result.question);
   for(const line of result.context)add(out,'p',line);
   add(out,'p','비교할 계획 대안 · '+result.alternatives.map(k=>k==='mixed'?'성장·방어 혼합':labels[k]).join(' / '));
  }catch(e){out.textContent=e.message;}
 };
}

const directions={improving:'개선',unchanged:'보합',worsening:'악화',mixed:'상충'};
function conditionSnapshot(record){
 return CONDITION_IDS.map(id=>({id,input:record?.evidence.find(e=>e.ground===id)??null}));
}
function describe(e){
 return e?directions[e.direction]+' · '+e.source+' · 발표 '+e.publishedAt+' · 가용 '+e.availableAt+' · '+e.note:'해당 판단의 근거 미확인';
}

// Called with a validated period-end review only. Do not infer whether a
// private free-text trigger was met from an analyst's direction.
export function periodEvidence(v,history,consent){
 if(consent!==true)throw Error('개인 계획 사용 동의가 필요합니다.');
 const {plan,period,review}=v;
 if(!review||review.planId!==plan.id||review.planVersion!==plan.version||
    !(time(review.reviewedAt)>=Date.parse(period.next+'T00:00:00Z')))throw Error('종료 후 같은 계획 검토 필요');
 if(!history||history.ticker!==plan.ticker)return null;
 const start=Date.parse(period.start+'T00:00:00Z'),end=Date.parse(period.next+'T00:00:00Z');
 const at=time(plan.recordedAt);
 const scoped=reviewRegimeHistory(history.records,{ticker:plan.ticker,methodVersion:history.methodVersion,asOf:review.reviewedAt});
 const rows=scoped.records.filter(r=>time(r.asOf)>=Date.UTC(2000,0,1)&&time(r.asOf)<end);
 const baseline=rows.findLast(r=>time(r.asOf)<=at);
 const months=[];
 for(let i=0;i<period.months;i++){
  const d=new Date(start);d.setUTCMonth(d.getUTCMonth()+i);
  const month=d.toISOString().slice(0,7);d.setUTCMonth(d.getUTCMonth()+1);
  const group=rows.filter(r=>time(r.asOf)>at&&new Date(time(r.asOf)).toISOString().slice(0,7)===month);
  const last=group.at(-1);
  months.push({month,beforePlan:+d<=at,count:group.length,asOf:last?.asOf??null,grounds:conditionSnapshot(last)});
 }
 return {method:history.methodVersion,baselineAt:baseline?.asOf??null,baseline:conditionSnapshot(baseline),months};
}

export function mountPeriodEvidence(root,v,labels,allowed){
 function add(p,t,s=''){const node=document.createElement(t);node.textContent=s;p.append(node);return node;}
 const button=add(root,'button','월별 시장 근거와 변경조건 대조');button.type='button';button.id='qpPeriodCompare';
 const out=add(root,'div');out.id='qpPeriodEvidence';out.style.overflowWrap='anywhere';
 button.onclick=()=>{
  out.replaceChildren();
  try{
   const data=periodEvidence(v,source,allowed());
   if(!data){add(out,'p','같은 지수의 국면 기록과 판단 방법을 선택하세요.');return;}
   add(out,'h4','기간 종료 후 대조 · '+data.method);
   add(out,'p','작성 후 계획 기간 내 매월 마지막 입력 판단을 사용합니다(UTC). 입력 의견으로 조건 충족 여부를 자동 판정하지 않습니다.');
   for(const [i,id] of CONDITION_IDS.entries()){
    const status=v.review.conditions[id];
    add(out,'h5',labels[id]+' · '+v.plan.conditions[id]);
    add(out,'p','작성 당시 '+(data.baselineAt??'판단 없음')+' · '+describe(data.baseline[i].input));
    for(const m of data.months)add(out,'p',m.month+' · '+(m.beforePlan?'계획 작성 전':!m.count?'판단 기록 없음':m.count+'건 중 마지막 '+m.asOf+' · '+describe(m.grounds[i].input)));
    add(out,'p','사용자 검토 · '+({met:'충족','not-met':'미충족',unknown:'미확인'})[status.status]+' · '+(status.evidence??'근거 미입력'));
   }
  }catch(e){out.textContent=e.message;}
 };
}

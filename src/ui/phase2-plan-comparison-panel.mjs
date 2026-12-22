import {comparePeriodReviews,compareEarlierPlan,compareNextPlan} from '../analysis/phase2-plan-comparison.mjs';

function add(root,tag,text=''){
 const el=document.createElement(tag);
 el.textContent=text;root.append(el);return el;
}
const names={regime:'시장 가설',researchRef:'연구 참조',environment:'시장환경',vulnerability:'취약점',goalPct:'목표 수익률(%)',lossLimitPct:'허용낙폭(%)',budgetKrw:'총예산(원)'};
const number=n=>n===null?'미확인':n.toLocaleString('ko-KR',{maximumSignificantDigits:16});
function render(root,result,left,right,labels){
 const strategy=k=>k==='mixed'?'성장·방어 혼합':labels[k];
 const pair=(a,b)=>a+' → '+b;
 const identify=p=>p.id+' v'+p.version+' · 기간 시작 '+p.start+' · 작성 '+p.recordedAt;
 const timing={before:'시작 전 작성','at-start':'시작 시각에 작성',during:'기간 중 작성'};
 add(root,'p',pair(identify(left),identify(right)));
 add(root,'p','기간 시작 기준(UTC 0시) · '+pair(timing[result.timing.left],timing[result.timing.right]));
 if(result.timing.left==='during'||result.timing.right==='during')
  add(root,'p','기간 중 작성한 계획은 시작 당시의 판단으로 볼 수 없습니다.');
 if(result.skippedVersions)add(root,'p','비교 사이에 '+result.skippedVersions+'개 버전 번호가 빠져 있습니다.');
 if(result.next){
  add(root,'p',result.reviewedEarlier?'이전 기간 검토 시각 '+result.reviewedAt:
   result.reviewOrder==='simultaneous'?'검토와 다음 계획 작성 시각이 같습니다.':'다음 계획을 작성한 뒤에 검토했습니다.');
  add(root,'p',result.reviewedEarlier?'다음 계획 선언 전의 검토입니다. 실제 반영 여부는 미확인입니다.':'검토가 다음 계획 선언보다 앞서지 않아 실적과 충족 여부는 비교에서 제외했습니다.');
 }
 add(root,'h4','전략 변경조건');
 if(result.priorFit){
  const f=result.priorFit;
  const verdict=x=>x===null?'미확인':x?'충족':'미충족';
  const room=x=>x===null?'미확인':number(x)+'%p';
  const pct=x=>x===null?'미확인':number(x)+'%';
  add(root,'h4','같은 이전 실적에 두 계획의 기준 적용');
  add(root,'p','이전 수익률 '+pct(f.returnPct)+' · 이전 최대 낙폭 '+pct(f.maxDrawdownPct)+' · 다음 기간의 실적이나 예측은 아닙니다.');
  add(root,'p','여유가 음수이면 기준에 미달합니다. 수익률에서 목표를 빼고, 허용 낙폭에서 낙폭 크기를 뺍니다.');
  for(const [label,x] of [['이전 기준',f.before],['다음 기준',f.after]]){
   add(root,'p',label+' · 수익 여유 '+room(x.gainRoom)+' ('+verdict(x.goal)+') · 낙폭 여유 '+room(x.lossRoom)+' ('+verdict(x.within)+') · 동시 '+verdict(x.both));
  }
  const flips=[f.goalChanged?'수익 목표':null,f.lossChanged?'낙폭 한도':null].filter(Boolean);
  add(root,'p','판정이 바뀐 조건 · '+(flips.join(', ')||'확인된 변경 없음')+(f.bothChanged===null?' · 동시 판정 보류':''));
 }
 for(const c of result.conditions){
  add(root,'p',labels[c.key]+' · '+(c.changed?pair(c.before,c.after):'유지 · '+c.before)+(c.status?' · 이전 검토 '+labels[c.status]:''));
  if(c.evidence)add(root,'p','이전 조건의 검토 근거 · '+c.evidence);
  if(c.changed&&c.status)add(root,'p','이전 검토 결과는 변경된 조건에 적용하지 않습니다.');
 }
 add(root,'p','추가한 대안 · '+(result.added.map(strategy).join(', ')||'없음'));
 add(root,'p','제외한 대안 · '+(result.removed.map(strategy).join(', ')||'없음'));
 for(const [k,x] of Object.entries(result.fields)){
  const value=v=>k==='regime'?labels[v]:typeof v==='number'?number(v):v??'미연결';
  if(x.changed)add(root,'p',names[k]+' · '+pair(value(x.before),value(x.after)));
 }
 add(root,'h4','단계별 배정과 추가 목표수량');
 for(const [key,label] of [['allocated','배정'],['unallocated','미배정']]){
  const x=result[key];add(root,'p',label+' 예산(원) · '+pair(number(x.before),number(x.after)));
 }
 if(result.reviewedEarlier)add(root,'p','이전 지출 '+number(result.previousSpent)+'원 · 이전 잔여 예산 '+number(result.previousBudgetRemaining)+'원 · 자동 이월 없음');
 for(const x of result.targets){
  add(root,'p',x.instrument+' 추가 목표 · '+pair(number(x.before),number(x.after))+(x.previousMissing===null?'':' · 이전 입력 합계 '+number(x.previousTotal)+' · 미확인 '+x.previousMissing+'단계'));
  add(root,'p',x.instrument+' 배정 예산 '+pair(number(x.allocation.before),number(x.allocation.after))+'원');
  if(x.previousMissing!==null){
   if(x.knownSpent===null)add(root,'p','이전 실행 입력 없음');else add(root,'p','입력된 단계 합계 · 수량 '+number(x.knownQuantity)+' · 지출 '+number(x.knownSpent)+'원');
   if(x.previousMissing)add(root,'p','미입력 단계가 있어 최종 차이 미확인'+(x.exceeded?' · 입력분만으로 이전 목표수량 또는 예산 초과':''));
   else add(root,'p','이전 실행 입력 − 이전 계획 · 수량 '+number(x.quantityGap)+' · 지출 '+number(x.spentGap)+'원');
  }
 }
 if(result.schedule&&result.stepsChanged){
  const {peak,rows}=result.schedule;
  const detail=add(root,'details');detail.id='qpRevisionSchedule';
  const signed=n=>(n>0?'+':'')+number(n);
  add(detail,'summary',peak?'누적 배정 차이가 가장 큰 날 '+peak.date+' · '+signed(peak.delta)+'원':'전체 누적 배정액 동일 · 종목별 변화 보기');
  add(detail,'p','이전 → 수정 계획의 날짜별 누적 목표입니다. 차이는 수정 계획에서 이전 계획을 뺀 값이며 실제 집행액과 구분합니다. 최대 차이 동률은 첫 날짜를 표시합니다.');
  for(const r of rows){
   add(detail,'h5',r.date+' · '+pair(number(r.budget.before),number(r.budget.after))+'원 · 차이 '+signed(r.delta)+'원');
   if(!r.changes.length)add(detail,'p','종목별 누적 수량과 배정액 동일');
   for(const c of r.changes)add(detail,'p',c.instrument+' · 수량 '+pair(number(c.quantity.before),number(c.quantity.after))+' · 배정 '+pair(number(c.budget.before),number(c.budget.after))+'원');
  }
 }
 if(result.stepsChanged){
  for(const [plan,label] of [[left,'비교 전'],[right,'비교 후']]){
   add(root,'h4',label+' 매수 단계 '+plan.steps.length+'건');
   for(const step of plan.steps)add(root,'p',step.date+' · '+step.instrument+' · '+number(step.quantity)+' · '+number(step.budgetKrw)+'원 · '+step.condition);
  }
 }else add(root,'p','매수 단계 변경 없음');
 add(root,'p','선택한 파일의 선언 내용만 비교합니다. 실제 주문이나 자동 변경은 없습니다.');
}
export function mountPlanComparison(parent,current,labels,allowed,review=null){
 const box=add(parent,'details'),key=review?'qpNext':'qpEarlier';
 add(box,'summary',review?'바로 다음 기간 계획과 비교':'같은 기간 이전 버전과 비교');
 const label=add(box,'label',review?'같은 지수·주기의 다음 계획 JSON':'같은 ID·지수·기간의 이전 계획 JSON');
 const file=add(label,'input');file.type='file';file.accept='.json,application/json';file.id=key+'File';
 const clear=add(box,'button','비교 지우기');clear.type='button';clear.id=key+'Clear';
 const out=add(box,'section');out.style.overflowWrap='anywhere';out.id=key+'Result';out.setAttribute('aria-live','polite');
 let epoch=0;
 clear.onclick=()=>{epoch++;file.value='';out.replaceChildren();};
 file.onchange=async()=>{
  const token=++epoch,f=file.files[0];
  out.replaceChildren();
  const valid=()=>box.isConnected&&allowed()&&token===epoch;
  if(!valid()||!f)return;
  try{
   if(f.size>65536)throw Error('계획 파일은 64KB 이하로 선택하세요.');
   const raw=await f.text();if(!valid())return;
   const other=JSON.parse(raw),options={consent:true,asOf:new Date().toISOString()};
   const result=review?compareNextPlan(current,review,other,options):compareEarlierPlan(current,other,options);
   render(out,result,result.previous??current,result.next??current,labels);
   if(result.reviewedEarlier)mountFollowUp(out,current,review,other,labels,valid);
  }catch(e){
   if(valid())out.textContent=e instanceof SyntaxError?'계획 JSON 형식을 확인하세요.':'비교 보류 · '+e.message;
  }finally{if(valid())file.value='';}
 };
}

function mountFollowUp(root,current,review,next,labels,valid){
 const input=add(add(root,'label','다음 기간 종료 검토 JSON (선택)'),'input');
 input.type='file';input.accept='.json,application/json';input.id='qpFollowFile';
 input.style.maxWidth='100%';
 const clear=add(root,'button','다음 검토 지우기');clear.type='button';
 const out=add(root,'section');out.id='qpFollowResult';
 const states={reworded:'조건 변경으로 직접 비교 제외',unresolved:'계속 미확인',resolved:'미확인 후 판정 입력',
  unconfirmed:'다음 검토 미확인',same:'판정 유지',reversed:'충족 여부 반전'};
 let sequence=0;
 clear.onclick=()=>{sequence++;input.value='';out.replaceChildren();};
 input.onchange=async()=>{
  const file=input.files[0],token=++sequence;
  const active=()=>valid()&&input.isConnected&&token===sequence;
  out.replaceChildren();
  if(!file||!active())return;
  try{
   if(file.size>65536)throw Error('검토 파일은 64KB 이하로 선택하세요.');
   const raw=await file.text();
   if(!active())return;
   const x=comparePeriodReviews(current,review,next,JSON.parse(raw),{consent:true,asOf:new Date().toISOString()});
   add(out,'h4','연속 두 기간의 종료 검토');
   add(out,'p',current.start+' → '+next.start+' · 다음 검토 '+x.reviewedAt);
   add(out,'p','조건 문구가 같을 때만 판정 변화를 구분합니다. 두 기간의 시장 환경이 달라 전략 변경 효과로 단정할 수 없습니다.');
   for(const c of x.conditions){
    const node=add(out,'div');node.dataset.followCondition=c.key;
    add(node,'strong',labels[c.key]+' · '+states[c.transition]);
    add(node,'p','이전 '+labels[c.before]+' · '+(c.priorEvidence??'근거 미입력'));
    add(node,'p','다음 '+labels[c.after]+' · '+(c.nextEvidence??'근거 미입력'));
   }
   if(x.executions.length){
    const summary=add(out,'details');summary.id='qpExecutionCompare';
    const count=x.executions.filter(v=>v.comparable).length;
    add(summary,'summary','종목별 실행 비교 · 비교 가능 '+count+' / '+x.executions.length+'종목');
    add(summary,'p','수량은 추가매수 기준입니다. 차이는 실행 입력에서 계획을 뺀 값입니다. 미입력 단계와 계획에 없는 종목은 0으로 계산하지 않습니다.');
    for(const v of x.executions){
     add(summary,'h4',v.instrument);
     for(const [name,s] of [['이전',v.before],['다음',v.after]]){
      if(!s){add(summary,'p',name+' · 매수 계획 없음');continue;}
      add(summary,'p',name+' 목표 '+number(s.planned)+' · 배정 '+number(s.allocated)+'원');
      if(s.missing){
       add(summary,'p','미입력 '+s.missing+'단계 · 최종 합계 보류');
       if(s.excessQuantity||s.excessSpend)add(summary,'p','입력분만으로 확인한 최소 초과 · 수량 '+number(s.excessQuantity)+' · 지출 '+number(s.excessSpend)+'원');
      }else{
       add(summary,'p','실행 입력 '+number(s.quantity)+' · 지출 '+number(s.spent)+'원');
       add(summary,'p','계획 대비 수량 '+number(s.quantityGap)+' · 지출 '+number(s.spendingGap)+'원');
      }
     }
     if(v.comparable){
      add(summary,'p','다음 − 이전 · 매수 수량 '+number(v.quantityChange)+' · 지출 '+number(v.spendingChange)+'원');
      add(summary,'p','계획 대비 차이의 변화 · 수량 '+number(v.quantityGapChange)+' · 지출 '+number(v.spendingGapChange)+'원');
     }
    }
   }
   const gap=n=>n===null?'미확인':number(n)+'%p';
   add(out,'p','다음 기간 − 이전 기간 · 선언 수익률 차이 '+gap(x.returnGap)+' · 낙폭 완화 '+gap(x.drawdownRelief));
   add(out,'p','다음 기간 자체 기준 · 수익 목표 '+(x.laterGoal===null?'미확인':x.laterGoal?'충족':'미충족')+
    ' · 낙폭 한도 '+(x.laterBreach===null?'미확인':x.laterBreach?'초과':'이내'));
  }catch(e){
   if(active())out.textContent=e instanceof SyntaxError?'검토 JSON 형식을 확인하세요.':'비교 보류 · '+e.message;
  }finally{if(active())input.value='';}
 };
}

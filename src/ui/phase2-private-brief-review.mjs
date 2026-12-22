// Pass the general draft to the private plan only. Never pass a plan back.
let draft=null;
export function setCurrentBrief(brief){
 draft=brief;
 document.getElementById('qpBriefReview')?.replaceChildren();
}

export function mountPrivateBrief(root,validated,allowed){
 const {plan,unallocatedBudgetKrw}=validated;
 const add=(parent,tag,text='')=>{
  const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;
 };
 const button=add(root,'button','같은 기간 연구 초안과 계획 대조');
 button.id='qpMatchBrief';button.type='button';
 const panel=add(root,'div');panel.id='qpBriefReview';panel.setAttribute('role','status');
 button.onclick=()=>{
  panel.replaceChildren();
  if(!allowed()||!draft||!document.getElementById('sbConsent')?.checked){
   add(panel,'p','개인 계획과 연구 초안을 각각 확인하고 8개 항목 초안을 정리하세요.');return;
  }
  if(draft.ticker!==plan.ticker||draft.period.start!==plan.start||draft.period.months!==plan.months){
   add(panel,'p','계획과 연구 초안의 지수·시작일·월간 또는 분기 구분이 다릅니다.');return;
  }
  const won=n=>n.toLocaleString('ko-KR')+'원';
  const contexts={
   outlook:plan.environment,structural:plan.conditions.credit,earnings:plan.conditions.earnings,
   institution:'기관 전망과 시장 가설의 차이를 직접 확인하세요.',
   cash:plan.conditions.liquidity,growth:plan.vulnerability,
   leverage:'계획 허용낙폭 '+plan.lossLimitPct+'% · 목표 수익률 '+plan.goalPct+'%',
   capacity:'추가 매수 계획 예산 '+won(plan.budgetKrw)+' · 미배정 '+won(unallocatedBudgetKrw)
  };
  add(panel,'h4','개인 검토 전용 · 토의 안건과 복사 초안에서 제외');
  add(panel,'p','메모와 계획의 대조입니다. 조건 충족이나 실제 현금 잔액을 판정하지 않습니다.');
  for(const r of draft.rows){
   const article=add(panel,'article');
   add(article,'h5',r.label);
   add(article,'p',r.note?'연구 메모 · '+r.note:'연구 메모 미작성');
   add(article,'p','계획 검토 · '+contexts[r.id]);
  }
 };
}

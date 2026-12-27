const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const link=(url,label)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const button=(label,fn)=>{const b=el('button','',label);b.type='button';b.onclick=fn;return b;};
const labels={'fomc-minutes':'FOMC 의사록 (과거 회의)', 'policy-speech':'정책 관련 연설 (발언자 개인 견해)','policy-statement':'FOMC 정책 결정','policy-release':'연준 정책 보도자료'};
export function renderBoardBriefing(root,reader,existingPolicy){
 const panel=el('div','phase15-detail');panel.append(el('h4','','연준 공식 자료 기반 브리핑 (대안)'));
 const prior=existingPolicy?.rows?.at(-1);
 if(prior?.sourceUrl&&prior?.value&&Number.isFinite(prior.value.lower)&&Number.isFinite(prior.value.upper)){
  const stored=existingPolicy.private===true&&existingPolicy.binding?.route==='private-research-reference-existing';
  if(stored){
   const partial=existingPolicy.archiveCoverage?.complete!==true||existingPolicy.effectiveCoverage?.complete!==true;
   panel.append(el('p','muted','본인 정책금리 보관본 재사용 · 효력일 '+(prior.effectiveDate||prior.date)+(partial?' · 일부 복원':'')+(existingPolicy.collectedAt?' · 수집 '+existingPolicy.collectedAt:'')),el('p','','목표금리 범위 '+prior.value.lower+'~'+prior.value.upper+'% · 마지막 복원 변경일 기준, 이후 적용 여부 별도 확인 필요'),link(prior.sourceUrl,'Federal Reserve 공식 정책금리 원천'));
  }else if(!existingPolicy.private){
   panel.append(el('p','muted','기존 선별 FOMC 정책 표본 재사용 · 발표 '+prior.date+(prior.effectiveDate?' · 효력 '+prior.effectiveDate:'')),el('p','','목표금리 범위 '+prior.value.lower+'~'+prior.value.upper+'% · 최신 정책 확인이 아닌 기존 표본'),link(prior.sourceUrl,'Federal Reserve FOMC 원문'));
  }
 }
 panel.append(el('p','muted','Board 정책 발표·의사록·정책 연설/보도자료 · 공식 원문 링크 및 한국어 요약 · 실제 발송 없음'),link('https://www.federalreserve.gov/feeds/feeds.htm','공식 연준 발표 목록'));
 const v=reader.view();panel.append(el('p',v.status==='ready'?'muted':'warning',v.message));
 if(v.status==='inactive')panel.append(button('본인 인증 후 연준 브리핑 읽기',()=>void reader.open({consent:true})));
 else if(v.status==='checking')panel.append(button('조회 취소',()=>reader.clear()));
 else{
  for(const b of v.items){const detail=el('details','phase15-detail');detail.append(el('summary','',labels[b.category]+' · '+b.publishedAt.slice(0,10)),el('p','muted',b.title+' · 원천 발표 '+b.publishedAt+' · 요약 판본 '+b.version.slice(0,12)+' · 원문 검토 '+b.collectedAt),el('p','phase15-original',b.summary),link(b.sourceUrl,'Federal Reserve Board 공식 원문'));panel.append(detail);}
  panel.append(button('본인 브리핑 해제',()=>reader.clear()));
 }
 root.append(panel);
}

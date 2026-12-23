function add(parent,tag,text){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
}
export function drawStoredRevisions(root,rows){
 root.replaceChildren();
 if(!rows.length){add(root,'p','기준일 이전 공개 요약 없음');return;}
 const group=add(root,'section','');group.style.overflowWrap='anywhere';
 add(group,'h3',rows[0].department+' · S&P500 연말 목표지수');
 add(group,'p','보관한 공개 요약 기준입니다. 막대를 선택하면 당시 기준일과 원문을 확인할 수 있습니다. 보고서 전문과 발행 시각은 미확인입니다. 시각이 필요한 기관 비교에는 포함하지 않습니다.');
 const max=Math.max(...rows.map(x=>x.value));
 const bars=add(group,'div',''),detail=add(group,'div','');
 detail.setAttribute('aria-live','polite');
 const pick=i=>{
  const r=rows[i];
  for(const b of bars.children)b.setAttribute('aria-pressed',String(b.dataset.edition===r.id));
  detail.replaceChildren();detail.dataset.editionDetail=r.id;
  add(detail,'h4',r.publicArticleDate+' 공개 요약 · '+r.value+' 포인트');
  add(detail,'p','인용 기준일 '+r.quotedReferenceDate+' · 목표 '+r.targetYear+'년 말 · 정확한 목표일 미제공');
  add(detail,'p',r.change===null?'이전 확보 발표 없음':'직전 대비 '+(r.change>0?'+':'')+r.change+' 포인트');
  add(detail,'p','변경 사유 미확보 · 기사 제목이나 주소에서 추정하지 않습니다.');
  add(detail,'p','출처 '+r.department+' · 보관 판본 '+r.id+' · 원문 재검증 전');
  const source=add(detail,'a','발행기관 공개 요약 원문 열기');
  source.href=r.sourceUrl;source.target='_blank';source.rel='noopener noreferrer';
  const list=add(detail,'details','');add(list,'summary','선택한 발표까지의 이력 '+(i+1)+'건');
  for(const x of rows.slice(0,i+1))add(list,'p',x.publicArticleDate+' · '+x.value+' 포인트 · '+x.id);
 };
 rows.forEach((r,i)=>{
  const b=add(bars,'button',r.publicArticleDate+' · '+r.value+' 포인트');
  b.type='button';b.dataset.edition=r.id;
  Object.assign(b.style,{display:'block',width:'100%',minHeight:'48px',textAlign:'left',whiteSpace:'normal'});
  const bar=add(b,'span','');bar.setAttribute('aria-hidden','true');
  Object.assign(bar.style,{display:'block',height:'7px',marginTop:'6px',background:'currentColor',width:(100*r.value/max)+'%'});
  b.onclick=()=>pick(i);
 });
 pick(rows.length-1);
}

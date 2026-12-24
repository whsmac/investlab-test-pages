import {researchIndexLabel} from './phase2-research-display.mjs';
// Shared read-only view. Content is text, not HTML, and never mutates forecast or notebook.
const add=(root,tag,text='')=>{const n=document.createElement(tag);n.textContent=text;root.append(n);return n;};
const descriptions={selected:'동일 사건',direct:'직접 연결 이전 사건',domain:'동일 지수·공통 선언 위험분야 후보'};
const kinds={hypothesis:'가설',both:'가설 및 반대 근거','counter-evidence':'반대 근거','counter-evidence-claim':'반대 주장'};
export function renderNotebookReferences(status,root,result,limit=25){
 root.replaceChildren();
 const messages={'unconnected':'로컬 연구노트 이용 동의 및 파일 연결 필요','event-not-selected':'선택 사건 없음','no-exact-record':'동일 후보 ID·지수·사건일의 기록 없음 (같은 날짜 대체하지 않음)','no-reference-items':'선택·관련 이전 기록에 해당 가설/반대 자료 없음'};
 if(result.status!=='matched'){status.textContent=messages[result.status]??'조회 보류';return;}
 const c=result.counts;status.textContent='동일 '+c.selected+'건 / 직접 연결 이전 '+c.direct+'건 / 공통분야 후보 '+c.domain+'건 · 작성자 주장 '+c.authorNotes+'건 / 출처 선언 근거 '+c.sourceClaims+'건 · 사후 참고 전용, 독립 검증 0건 · 모델 반영 없음';
 const sources=result.sourceSummary;
 if(sources?.claims){
  const info=add(root,'p','출처 주소 '+sources.urls+'개 · 주소와 버전 조합 '+sources.editions+'개 · 같은 판에서 내용·입장·유형이 같은 반복 기록 '+sources.repeated+'건');
  info.dataset.referenceSources='';
  add(root,'p','반복 기록을 뺀 주장 '+(sources.claims-sources.repeated)+'건입니다. 주소나 버전이 달라도 같은 원자료에서 나온 주장일 수 있습니다.');
 }
 for(const [i,x] of result.items.slice(0,limit).entries()){
  const row=add(root,'details');row.dataset.notebookReferenceRelation=x.relation;row.dataset.notebookReferenceItem=x.researchId+'|'+x.version+'|'+(x.evidenceId??x.kind);
  add(row,'summary',x.event.date+' · '+researchIndexLabel(x.event.ticker)+' · '+descriptions[x.relation]+' · '+x.title+' · v'+x.version+' · '+kinds[x.kind]);
  const link=sources?.links[i];
  if(link){
   const stance={supports:'지지',contradicts:'반대',context:'배경'}[x.stance];
   add(row,'p','출처 묶음 '+link.number+' · '+link.events+'개 사건에서 '+link.uses+'회 인용 · '+stance);
  }
  add(row,'p','사건 연구번호 (로컬): '+x.eventResearchNumber).style.overflowWrap='anywhere';
  add(row,'p',x.text);
  add(row,'p',(x.category==='author-note'?'작성자 주장 (출처 근거 아님)':'출처 선언 근거 (진위 미검증)')+' · 위험분야 '+(x.domainId??'미지정')+' · 기록 '+x.recordedAt+' · 당시 가용성 독립 검증 없음');
  if(x.category==='source-claim')add(row,'p','선언 출처 '+x.sourceUrl+' · 버전 '+x.sourceVersion+' · 공개 '+x.publishedAt+' · 가용 '+(x.availableAt??'미확인'));
  else if(x.relatedDate)add(row,'p','선언 관련일 '+x.relatedDate+' (실제 관측일 인증 아님)');
 }
 if(result.items.length>limit){const button=add(root,'button','다음 25건 더 보기 ('+limit+' / '+result.items.length+')');button.type='button';button.onclick=()=>renderNotebookReferences(status,root,result,limit+25);}
}

export function renderEventSourceReview(root,review){
 root.replaceChildren();
 if(!review)return;
 const box=add(root,'details');
 box.style.overflowWrap='anywhere';
 add(box,'summary','시장 영향 검토 · '+review.notes.length+'개 해석 · 원자료 근거 '+review.claims.length+'건');
 add(box,'p','사건 연구번호 (로컬): '+review.eventResearchNumber);
 add(box,'p',review.researchId+' · '+review.title+' · 연구노트 입력 내용입니다. 출처의 진위와 인과효과는 확인되지 않았습니다.');
 const labels={hypothesis:'가설','analysis-opinion':'분석 의견','counter-evidence-claim':'반대 주장','research-conclusion':'연구 결론','ai-analysis':'AI 의견','fact-claim':'사실 주장',opinion:'의견','verification-result':'검증 결과 주장',unclassified:'미분류'};
 for(const n of review.notes){
  add(box,'h5',labels[n.kind]+' · v'+n.version+' · 기록 '+n.recordedAt);
  add(box,'p',n.text);
  if(n.relatedDate)add(box,'p','별도 관련일 '+n.relatedDate);
 }
 for(const ref of review.references){
  const link=add(add(box,'p'),'a','별도 참고자료 · v'+ref.version+' · '+ref.text+' · '+ref.sourceUrl);
  link.href=ref.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';
 }
 const phase={prior:'사건일 전',later:'사건일 당일 또는 이후',unknown:'미확인'};
 const stance={supports:'지지',contradicts:'반대',context:'배경'};
 const rows=add(box,'div'),more=add(box,'button','다음 근거 10건 보기');
 more.type='button';
 let offset=0;
 function show(){
  for(const c of review.claims.slice(offset,offset+10)){
   const row=add(rows,'article');
   add(row,'h5',labels[c.kind]+' · '+stance[c.stance]+' · '+c.id+' · 노트 v'+c.version);
   add(row,'p',c.claim);
   add(row,'p','공표 '+c.publishedAt+' · 가용 '+(c.availableAt??'미확인')+' · 기록 '+c.recordedAt);
   add(row,'p','사건일 0시(UTC) 기준 · 자료 가용 '+phase[c.chronology.source]+' · 해석 기록 '+phase[c.chronology.record]);
   const link=add(row,'a','입력 원문 열기 · '+c.sourceVersion+' · '+c.sourceUrl);
   link.href=c.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';
  }
  offset+=10;more.hidden=offset>=review.claims.length;
 }
 more.onclick=show;show();
}

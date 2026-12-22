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
  add(row,'summary',x.event.date+' · '+x.event.ticker+' · '+descriptions[x.relation]+' · '+x.title+' · v'+x.version+' · '+kinds[x.kind]);
  const link=sources?.links[i];
  if(link){
   const stance={supports:'지지',contradicts:'반대',context:'배경'}[x.stance];
   add(row,'p','출처 묶음 '+link.number+' · '+link.events+'개 사건에서 '+link.uses+'회 인용 · '+stance);
  }
  add(row,'p',x.text);
  add(row,'p',(x.category==='author-note'?'작성자 주장 (출처 근거 아님)':'출처 선언 근거 (진위 미검증)')+' · 위험분야 '+(x.domainId??'미지정')+' · 기록 '+x.recordedAt+' · 당시 가용성 독립 검증 없음');
  if(x.category==='source-claim')add(row,'p','선언 출처 '+x.sourceUrl+' · 버전 '+x.sourceVersion+' · 공개 '+x.publishedAt+' · 가용 '+(x.availableAt??'미확인'));
  else if(x.relatedDate)add(row,'p','선언 관련일 '+x.relatedDate+' (실제 관측일 인증 아님)');
 }
 if(result.items.length>limit){const button=add(root,'button','다음 25건 더 보기 ('+limit+' / '+result.items.length+')');button.type='button';button.onclick=()=>renderNotebookReferences(status,root,result,limit+25);}
}

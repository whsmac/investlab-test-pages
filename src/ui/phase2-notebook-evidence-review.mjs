import {notebookEvidenceReview} from '../analysis/phase2-notebook-evidence-review.mjs';
const add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const statuses={'linked-declaration':'동일 선언 연결됨','source-stance-conflict':'동일 출처 상반 선언','opposed-declaration':'동일 주장 반대 선언','same-claim-context':'동일 주장 추가 맥락','domain-only':'동일 분야만 일치','new-unlinked':'새 미연결 근거'};
export function mountNotebookEvidenceReview(anchor){
 const root=document.createElement('details');root.id='nbEvidenceReviewQueue';root.style.overflowWrap='anywhere';anchor.after(root);
 const summary=add(root,'summary'),body=add(root,'div');let state=notebookEvidenceReview([]),limit=25;
 function draw(){
  body.replaceChildren();
  if(root.hidden||!root.open)return;
  add(body,'p','연구노트에 새로 등록된 선언을 해당 사건의 마지막 연결 분석과 자동 대조합니다. 출처·기록 시각·인과는 독립 검증되지 않았으며, 기존 분석·완료 상태를 변경하지 않습니다.');
  add(body,'p','비교 기준 없는 연구 '+state.withoutBaseline+'건 · 별도 분석 연결 필요');
  const rows=state.rows.slice().sort((a,b)=>Number(a.status==='linked-declaration')-Number(b.status==='linked-declaration'));
  for(const r of rows.slice(0,limit)){
   const row=add(body,'article');row.dataset.evidenceReviewStatus=r.status;row.dataset.evidenceReviewId=r.evidenceId;
   add(row,'h4',r.title+' · '+r.event.date+' · '+statuses[r.status]);
   add(row,'p','노트 v'+r.notebookVersion+' · 기준 노트 v'+r.baselineNotebookVersion+' / 분석 v'+r.processVersion+' · '+r.recordedAt);
   add(row,'p',r.evidenceId+' · '+r.domainId+' · '+r.stance+' · '+r.claim);
   add(row,'p',r.sourceUrl+' · '+r.sourceVersion+' · 발표 '+r.publishedAt+' · 가용 '+(r.availableAt??'미확인'));
   add(row,'p',r.stages.length?'선언이 일치하는 본문 단계: '+r.stages.join(', ')+' (인과·독립성 미판정)':'본문 단계 연결 없음');
   if(r.recordStatus==='completed'&&r.status!=='linked-declaration')add(row,'p','연구 완료 선언 유지 · 작성자 재검토 필요');
  }
  if(rows.length>limit){const b=add(body,'button','다음 25건');b.type='button';b.onclick=()=>{limit+=25;draw();};}
 }
 root.ontoggle=draw;
 return {update(records,consent){
  state=notebookEvidenceReview(records,{consent});limit=25;
  root.hidden=!consent||!records.length;if(root.hidden){root.open=false;summary.textContent='';body.replaceChildren();return;}
  summary.textContent='신규 근거 자동 대조 · 재검토 후보 '+state.pendingCount+'건 · 동일 선언 연결 '+state.linkedCount+'건';
  draw();
 }};
}

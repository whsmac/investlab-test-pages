import {reviewStages,reviewChanges,privateReviewList,privateReviewSources,savePrivateReview,privateCounterargumentCandidates} from '../analysis/private-research-review.mjs';
export function mountPrivateResearchReview(root,{getRecords,setRecords,isBusy,openSource}){
 const add=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n;};
 const panel=add(root,'details');add(panel,'summary','상반 자료·미확인 고영향 검토 (비공개)');
 add(panel,'p','현재 탭의 자료 버전을 선택하여 검토합니다. 등록 후 기존 비공개 초안과 함께 보관함 저장 또는 백업을 할 수 있습니다. 선언된 검토 순서이며 자동 사실 확인·실제 경보·공동 게시·모델 반영 없음.');
 const field=(parent,name,tag,max)=>{const l=add(parent,'label',name),n=add(l,tag);if(max)n.maxLength=max;n.style.maxWidth='100%';return n;};
 const a=field(panel,'검토 자료 버전 ','select');a.dataset.prrSource='';const b=field(panel,'상반 자료 버전 (비교 시) ','select');b.dataset.prrOther='';
 const candidates=add(panel,'div');candidates.dataset.prrCandidates='';candidates.style.overflowWrap='anywhere';
 const preview=add(panel,'div');preview.style.overflowWrap='anywhere';
 const form=add(panel,'fieldset');add(form,'legend','미확인 고영향 우선 검토');const quality=field(form,'출처 신뢰 선언 ','select'),impact=field(form,'사실일 경우 잠재 영향 ','select');quality.dataset.prrQuality='';impact.dataset.prrImpact='';for(const [v,label] of [['unknown','미확인'],['low','낮음'],['medium','보통'],['high','높음']]){quality.add(new Option(label,v));impact.add(new Option(label,v));}
 add(form,'p','신뢰도는 사실일 가능성과 확인 수준입니다. 영향력은 내용이 사실일 때 예상되는 시장 영향입니다. 두 평가는 별도로 기록하며 검증 단계는 직접 선택합니다.');
 const stage=field(form,'검증 단계 선언 ','select');stage.dataset.prrStage='';
 stage.add(new Option('미입력 · 기존 방식',''));
 for(const [k,label] of Object.entries(reviewStages))stage.add(new Option(label,k));
 const basis=field(form,'신뢰도 판단 근거 (단계 선택 시 필수) ','textarea',450);basis.dataset.prrBasis='';
 const why=field(form,'조건부 영향 범위·근거 ','textarea',450);why.dataset.prrWhy='';const p=add(form,'button','검토 순서 등록');p.type='button';p.dataset.prrPriority='';
 const comp=add(panel,'fieldset');add(comp,'legend','상반 자료·결론 재검토');const subject=field(comp,'공통 대상/가설 ','input',150),diff=field(comp,'차이·반론 ','textarea',350),conclusion=field(comp,'현재 검토 결론 ','textarea',350),reason=field(comp,'재검토/변경 이유 ','textarea',350);subject.dataset.prrSubject='';diff.dataset.prrDifference='';conclusion.dataset.prrConclusion='';reason.dataset.prrReason='';const save=add(comp,'button','상반 자료 검토 기록');save.type='button';save.dataset.prrContrast='';
 const status=add(panel,'p','자료 선택 전');status.setAttribute('role','status');status.dataset.prrStatus='';const out=add(panel,'div');out.dataset.prrResults='';out.style.overflowWrap='anywhere';
 const labels={unknown:'미확인',low:'낮음',medium:'보통',high:'높음'};
 const names={quality:'신뢰도',impact:'조건부 영향',stage:'검증 단계',qualityReason:'신뢰 근거',reason:'검토 근거'};
 let sources=[];const val=r=>r.ref.id+':'+r.ref.version,find=s=>sources.find(r=>val(r)===s.value);
 function renderPreview(){preview.replaceChildren();
 const reviews=privateReviewList(getRecords());
 const selected=[a.value,b.value].sort();
 const prior=reviews.find(x=>x.kind==='contrast'&&x.refs.map(r=>r.id+':'+r.version).sort().every((k,i)=>k===selected[i]));
 if(prior)add(preview,'p','같은 두 버전의 직전 검토 · '+prior.subject+' · '+prior.conclusion+(prior.reviewModified||prior.stale?' · 재확인 필요':''));
 for(const [label,s] of [['검토 자료',a],['비교 자료',b]]){const r=find(s);if(r){const d=add(preview,'details');add(d,'summary',label+' · '+r.title+' v'+r.version);add(d,'p',r.body);
 const rating=reviews.find(x=>x.kind==='priority'&&x.refs[0].id===r.ref.id&&x.refs[0].version===r.version);
 if(rating)add(d,'p',rating.reviewModified||rating.stale?'기존 평가 재확인 필요':'신뢰도 '+labels[rating.quality]+' · 조건부 영향 '+labels[rating.impact]+' · '+(reviewStages[rating.stage]??'검증 단계 미입력'));}}}
 function resetInputs(){for(const x of [basis,stage,why,subject,diff,conclusion,reason])x.value='';quality.value=impact.value='unknown';}
 function refresh(){const last=[a.value,b.value];sources=privateReviewSources(getRecords());for(const [i,s] of [a,b].entries()){s.replaceChildren(new Option('선택',''));for(const x of sources)s.add(new Option(x.title+' · v'+x.version,val(x)));if([...s.options].some(o=>o.value===last[i]))s.value=last[i];}
 if(!sources.length){resetInputs();status.textContent='자료 선택 전';}renderPreview();out.replaceChildren();
 candidates.replaceChildren();
 const discovered=privateCounterargumentCandidates(getRecords());
 add(candidates,'p','원본에 연결된 명시적 반론 후보 '+discovered.length+'건 · 실제 상충·독립 출처 확인 아님');
 for(const c of discovered){
  const d=add(candidates,'details');add(d,'summary',c.parentTitle+' ↔ '+c.replyTitle+(c.stale?' · 원본 새 버전 있음':'')+(c.reviewRecorded?' · 검토 기록 있음':''));
  add(d,'p',c.counterargument);
  const k=add(d,'button','이 두 정확 버전으로 검토');k.type='button';k.dataset.prrCandidatePair='';
  k.onclick=()=>{resetInputs();a.value=c.refs[0].id+':'+c.refs[0].version;b.value=c.refs[1].id+':'+c.refs[1].version;renderPreview();status.textContent='반론 후보의 두 버전 선택 · 결론은 직접 검토하세요.';};
 }
 const rows=privateReviewList(getRecords());add(out,'p','미확인 고영향 우선 검토 '+rows.filter(r=>r.priority&&!r.stale&&!r.reviewModified).length+'건 · 원본 변경 재검토 '+rows.filter(r=>r.stale).length+'건');
 for(const r of rows){const d=add(out,'details');const label=r.kind==='priority'?(r.priority?'미확인 고영향 우선 사실검토':'일반 검토'):'상반 자료 재검토';add(d,'summary',label+' · '+r.refs.map(x=>sources.find(s=>val(s)===x.id+':'+x.version)?.title??x.id).join(' / ')+(r.stale?' · 원본 변경, 다시 확인':'')+(r.reviewModified?' · 검토기록 변경, 다시 확인':'')+' · 검토 '+r.history.length+'개 버전');
 for(const x of r.refs){const k=add(d,'button','원본 '+x.id+' v'+x.version);k.type='button';k.onclick=()=>openSource(x);}
 if(r.kind==='contrast'){
  for(const x of r.refs){
   const src=sources.find(s=>val(s)===x.id+':'+x.version);
   if(src){add(d,'strong',src.title+' v'+x.version);add(d,'p',src.body);}
  }
 }
 for(const h of r.history){add(d,'p','검토 v'+h.version+' · '+h.createdAt+' · '+(h.kind==='priority'?'신뢰도 '+labels[h.quality]+' · 조건부 영향 '+labels[h.impact]+(h.stage?' · '+reviewStages[h.stage]+' · 신뢰 판단 근거 '+h.qualityReason+' · 조건부 영향 근거 ':' · 기존 통합 근거 ')+h.reason:h.subject+' · '+h.difference+' · 결론 '+h.conclusion+' · 이유 '+h.reason));}
 for(const c of reviewChanges(r)){
  const change=c.status==='rating'?(c.fields.map(k=>names[k]).join(' · ')||'평가 유지'):
   c.status==='gap'?'중간 검토 누락 · 비교 보류':c.status==='different-subject'?'가설 변경 · 결론 비교 보류':
   c.status==='changed'?'결론 변경 · '+c.from+' → '+c.to+' · 이유 '+c.reason:'결론 유지 · 이유 '+c.reason;
  add(d,'p','검토 v'+c.before+' → v'+c.after+' · '+change);
 }
 }
 }
 a.onchange=()=>{resetInputs();renderPreview();};
 b.onchange=()=>{for(const x of [subject,diff,conclusion,reason])x.value='';renderPreview();};
 function submit(input){try{if(isBusy())throw Error('보관함 처리 중');const rs=savePrivateReview(getRecords(),input,{id:crypto.randomUUID(),now:new Date().toISOString()});setRecords(rs);resetInputs();status.textContent='비공개 검토 기록 등록 · 이전 버전 보존 · 저장은 별도';}catch(e){status.textContent='등록 보류: '+e.message;}}
 p.onclick=()=>submit({kind:'priority',refs:[find(a)?.ref],quality:quality.value,impact:impact.value,reason:why.value,...(stage.value||basis.value.trim()?{stage:stage.value,qualityReason:basis.value}:{})});
 save.onclick=()=>submit({kind:'contrast',refs:[find(a)?.ref,find(b)?.ref],subject:subject.value,difference:diff.value,conclusion:conclusion.value,reason:reason.value});
 return {refresh,reset(){resetInputs();a.value=b.value='';status.textContent='자료 선택 전';refresh();panel.open=false;}};
}

import {createMoveReview} from '../analysis/phase2-move-review-groups.mjs';
function add(root,tag,text=''){
 const el=document.createElement(tag);
 el.textContent=text;
 root.append(el);
 return el;
}
function button(root,text,action){
 const el=add(root,'button',text);
 el.type='button';
 el.style.minHeight='44px';
 el.onclick=action;
 return el;
}
export function mountMoveReview(root,inputs){
 if(!inputs.length)return;
 const box=add(root,'details');
 box.dataset.moveReview='session';
 box.style.overflowWrap='anywhere';
 add(box,'summary','변동 조건별 건수와 동일 사건 검토');
 box.ontoggle=()=>{
  if(!box.open||box.childElementCount>1)return;
  const review=createMoveReview(inputs),selected=new Set(),lookup=new Map(review.items.map(x=>[x.id,x]));
  add(box,'p','자료가 있는 지수의 검색 결과만 집계합니다. 여러 기준에 걸린 같은 구간은 한 번만 선택하세요. 같은 사건에 속하는 구간을 모두 체크하고 별개 사건은 따로 등록하세요. 날짜가 같아도 자동으로 묶지 않습니다.');
  add(box,'p','이 화면의 임시 분류입니다. 재탐색하거나 화면을 닫으면 사라집니다. 실제 인과관계와 독립성은 미확인입니다.');
  const totals=add(box,'p'),matrix=add(box,'details');
  add(matrix,'summary','지수·관측기간·방향·기준별 보기');
  const rows=add(matrix,'div'),list=add(box,'div'),nav=add(box,'div');
  let page=0;
  const size=15;
  const prev=button(nav,'이전 구간',()=>{page--;renderList();});
  const next=button(nav,'다음 구간',()=>{page++;renderList();});
  const chosen=add(box,'p');
  const reason=add(add(box,'label','사건명과 판단 근거 (출처 포함) '),'textarea');
  reason.maxLength=500;
  reason.style.cssText='display:block;width:100%;max-width:32rem;box-sizing:border-box';
  const save=button(box,'선택한 구간을 한 사건으로 등록',()=>{
   try{
    review.assign([...selected],reason.value);
    selected.clear();reason.value='';status.textContent='임시 등록했습니다.';render();
   }catch(e){status.textContent=e.message;}
  });
  button(box,'선택 해제',()=>{selected.clear();renderList();});
  const status=add(box,'p'),groups=add(box,'div');
  status.setAttribute('role','status');
  function update(){chosen.textContent='선택 '+selected.size+'개';save.disabled=!selected.size;}
  const label=x=>x.ticker+' '+x.baseDate+' ~ '+x.date+' · '+x.window+'관측일 '+x.returnPct.toFixed(2)+'% · 기준 '+x.thresholds.join('/' )+'%';
  function renderList(){
   list.replaceChildren();
   prev.disabled=page===0;next.disabled=(page+1)*size>=review.items.length;
   nav.hidden=review.items.length<=size;
   for(const x of review.items.slice(page*size,(page+1)*size)){
    const owner=review.owner(x.id),line=add(list,'label');
    line.style.cssText='display:block;min-height:44px';
    const check=add(line,'input');check.type='checkbox';check.disabled=!!owner;check.checked=selected.has(x.id);
    check.onchange=()=>{if(check.checked)selected.add(x.id);else selected.delete(x.id);update();};
    line.append(' '+label(x)+(owner?' · 사건 '+owner:''));
   }
   update();
  }
  const summary=x=>'미분류 '+x.pending+'개 · 사용자 분류 기준 사건 수 '+(x.declaredEvents===null?'보류':x.declaredEvents+'건');
  function render(){
   const r=review.report();
   totals.dataset.reviewPending=String(r.total.pending);
   totals.textContent='고유 구간 '+r.total.hits+'개 · 등록 '+r.groups.length+'건 · '+summary(r.total);
   rows.replaceChildren();groups.replaceChildren();
   for(const x of r.rows)add(rows,'p',x.ticker+' '+x.window+'관측일 '+(x.direction==='up'?'상승':'하락')+' '+x.threshold+'% 이상 · '+(x.observed?'충족 '+x.hits+' / 계산 가능 '+x.observed+' · '+summary(x):'계산 가능 구간 없음'));
   for(const g of r.groups){
    const d=add(groups,'details');
    add(d,'summary','사건 '+g.number+' · '+g.ids.length+'개 구간 · '+g.evidence);
    for(const id of g.ids)add(d,'p',label(lookup.get(id)));
    button(d,'분류 취소',()=>{review.remove(g.number);status.textContent='미분류로 돌렸습니다.';render();});
   }
   renderList();
  }
  render();
 };
}

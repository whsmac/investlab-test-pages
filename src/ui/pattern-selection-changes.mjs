// Selection is about a date range. Distance comparisons also require unchanged paths.
export function showSelectionChanges(root,changes,focus,fmt){
 const add=(parent,tag,text)=>{
  const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
 };
 const panel=add(root,'details','');panel.id='fixedSelectionChanges';
 const rows=changes.flatMap(x=>x.rows);
 const count=state=>rows.filter(r=>r.state===state).length;
 add(panel,'summary','검색 목록 변화 · 첫 등장 '+count('new')+'회 · 재등장 '+count('returned')+'회 · 제외 '+count('left')+'회');
 add(panel,'p','전체 저장 이력에서 시작일과 종료일이 같은 사례를 찾고 선택한 구간의 변화만 셉니다. 재등장 전의 미선택 횟수는 저장 기록 기준입니다. 누락 구간을 건너뛰어 거리를 비교하지 않습니다.');
 const names={new:'첫 등장',returned:'재등장',retained:'계속 선택',left:'선택 제외'};
 const reasons={'source-path-changed':'원본 가격경로 변경','outcome-path-changed':'후속 가격경로 변경'};
 for(const x of changes){
  const section=add(panel,'details','');section.dataset.selectionDate=x.to;
  const selected=x.rows.filter(r=>r.rank!==null);
  add(section,'summary',x.from+' → '+x.to+' · 선택 '+selected.length+'건 · 최초 목록 중 '+selected.filter(r=>r.initialRank!==null).length+'건');
  section.ontoggle=()=>{
   if(!section.open||section.childElementCount>1)return;
   if(!x.rows.length)add(section,'p','두 검색 모두 선택 사례가 없습니다.');
   for(const r of x.rows){
    const group=add(section,'div','');
    add(group,'p',r.start+' ~ '+r.end+' · '+names[r.state]+(r.rank?' · 현재 '+r.rank+'위':''));
    if(r.lastDate)add(group,'p','직전 선택 '+r.lastDate+' · '+r.lastRank+'위'+(r.skipped?' · 사이 미선택 '+r.skipped+'회':''));
    if(r.initialChange)add(group,'p','첫 등장 대비 '+reasons[r.initialChange]+' · 거리 비교 보류');
    if(r.previousChange)add(group,'p','직전 선택 대비 '+reasons[r.previousChange]+' · 거리 비교 보류');
    if(r.adjacentDelta!==null)add(group,'p','직전 기록 대비 거리 변화 '+fmt(r.adjacentDelta,3));
    if(r.initialRank){
     const b=add(group,'button','최초 '+r.initialRank+'위 · '+x.to+' 기록 보기');
     b.type='button';b.style.minHeight='48px';b.onclick=()=>focus(r.initialRank,x.to);
    }
   }
  };
 }
}

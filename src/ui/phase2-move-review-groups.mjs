import {researchIndexLabel,researchObservationPeriod} from './phase2-research-display.mjs';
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
 el.style.minHeight='48px';
 el.onclick=action;
 return el;
}
export function mountMoveReview(root,inputs,typeLabel){
 if(!inputs.length)return;
 const conditionLabel=x=>typeLabel(x)+(x.kind==='ma-gap'&&Number.isFinite(x.threshold)?' '+x.threshold+'%':
  x.periods?.length?' '+x.periods.join('·')+'일선':'');
 const box=add(root,'details');
 box.dataset.moveReview='session';
 box.style.overflowWrap='anywhere';
 add(box,'summary','변동 조건별 건수와 동일 사건 검토');
 box.ontoggle=()=>{
  if(!box.open||box.childElementCount>1)return;
  const review=createMoveReview(inputs),selected=new Set(),lookup=new Map(review.items.map(x=>[x.id,x]));
  add(box,'p','자료가 있는 지수의 검색 결과만 집계합니다. 여러 기준에 걸린 같은 구간은 한 번만 선택하세요. 같은 사건에 속하는 구간을 모두 체크하고 별개 사건은 따로 등록하세요. 날짜가 같아도 자동으로 묶지 않습니다.');
  if(inputs.some(x=>x.compound))add(box,'p','복합 탐색 전체의 개별 신호를 표시합니다. 두 유형 이상이 모인 후보 목록과 범위가 다릅니다. 이동평균·고점 신호는 확인 가능한 날을 기준으로 분류합니다.');
  add(box,'p','파일에 저장하지 않은 분류는 임시 분류입니다. 재탐색하거나 화면을 닫으면 사라집니다. 실제 인과관계와 독립성은 미확인입니다.');
  const totals=add(box,'p'),matrix=add(box,'details');
  add(matrix,'summary','지수·관측기간·방향·기준별 보기');
  const rows=add(matrix,'div'),filters=add(box,'div'),list=add(box,'div'),nav=add(box,'div');
  let page=0,groupPage=0,registered=[],visible=review.items;
  const filter=add(add(filters,'label','검토 구간 표시 '),'select');
  filter.dataset.reviewScope='';
  filter.style.minHeight='48px';
  for(const [value,label] of [['all','전체'],['pending','미분류'],['selected','선택한 구간'],['assigned','분류 완료']])filter.add(new Option(label,value));
  const range=add(filters,'p');
  range.setAttribute('role','status');
  filter.onchange=()=>{page=0;refreshList();};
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
    groupPage=Math.floor(registered.length/size);
    selected.clear();reason.value='';status.textContent='임시 등록했습니다.';render();
   }catch(e){status.textContent=e.message;}
  });
  button(box,'선택 해제',()=>{selected.clear();refreshList();});
  const status=add(box,'p'),groups=add(box,'div');
  status.setAttribute('role','status');
  const files=add(box,'details');
  add(files,'summary','분류 파일 저장·불러오기');
  add(files,'p','사건 식별자와 판단 근거, 분류한 관측만 저장합니다. 파일을 보관하면 다음 탐색에서 같은 관측을 대조해 복원할 수 있습니다. 같은 식별자는 내용이 일치해야 합니다. 사용자가 입력한 근거의 진위는 확인하지 않습니다.');
  const consent=add(add(files,'label','본인 연구자료 저장·읽기 동의 '),'input');
  consent.type='checkbox';consent.dataset.reviewConsent='true';
  const maxBytes=8000000;
  const download=button(files,'분류 파일 저장',()=>{
   if(!consent.checked)return;
   const blob=new Blob([JSON.stringify(review.snapshot())],{type:'application/json'});
   if(blob.size>maxBytes){status.textContent='분류 파일이 8MB를 넘습니다.';return;}
   const a=add(files,'a');a.href=URL.createObjectURL(blob);a.download='investlab-event-groups.json';
   a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
   status.textContent='분류 파일 다운로드를 요청했습니다.';
  });
  const upload=add(add(files,'label','분류 파일 불러오기 '),'input');
  upload.type='file';upload.accept='.json';upload.style.maxWidth='100%';
  let epoch=0;
  consent.onchange=()=>{epoch++;upload.value='';update();};
  upload.onchange=async()=>{
   const file=upload.files[0],token=++epoch;
   upload.value='';
   if(!consent.checked||!file)return;
   try{
    if(file.size>maxBytes)throw Error('8MB 이하 파일을 선택하세요.');
    const bytes=await file.arrayBuffer();
    if(token!==epoch||!box.isConnected||!consent.checked)return;
    const count=review.restore(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
    for(const id of selected)if(review.owner(id))selected.delete(id);
    status.textContent='사건 '+count+'건 추가 · 동일 분류 중복 제외';
    render();
   }catch(e){if(token===epoch&&box.isConnected)status.textContent='복원 보류 · 기존 분류 유지 · '+(e instanceof SyntaxError||e instanceof TypeError?'JSON 형식 확인':e.message);}
  };
  function update(){download.disabled=!consent.checked||!groups.childElementCount;upload.disabled=!consent.checked;const outside=filter.value==='condition'?[...selected].filter(id=>!scopedIds.has(id)).length:0;
   chosen.textContent='선택 '+selected.size+'개'+(outside?' · 선택 조건 밖 '+outside+'개 포함 · 선택한 구간 보기에서 확인하세요.':'');
   save.disabled=!selected.size||outside>0;}
  const side=x=>({up:'상승',down:'하락',flat:'보합'})[x.direction];
  const comparison=add(box,'details');
  add(comparison,'summary','두 조건의 중복과 고유 사건 비교');
  add(comparison,'p','같은 관측 신호와 사용자가 같은 사건으로 분류한 경우를 따로 셉니다. 두 조건 외의 미분류 신호는 이 비교에 포함하지 않습니다.');
  const choices=review.report().rows;
  comparison.hidden=choices.length<2;
  function choose(label,initial){
   const select=add(add(comparison,'label',label+' '),'select');
   select.style.cssText='display:block;max-width:100%;min-height:48px';
   for(const [i,x] of choices.entries()){
    const name=x.kind?conditionLabel(x):researchObservationPeriod(x.window)+' · '+x.threshold+'% 이상';
    select.add(new Option(researchIndexLabel(x.ticker)+' · '+side(x)+' · '+name,String(i)));
   }
   select.selectedIndex=initial;
   select.onchange=compare;
   return select;
  }
  const first=choose('첫 조건',0),second=choose('둘째 조건',1);
  const result=add(comparison,'div');result.dataset.reviewComparison='';result.setAttribute('role','status');
  function compare(){
   result.replaceChildren();
   if(comparison.hidden)return;
   if(first.value===second.value){add(result,'p','서로 다른 두 조건을 선택하세요.');return;}
   const x=review.compareConditions(Number(first.value),Number(second.value));
   if(!x.coverage){add(result,'p','계산 가능한 관측 구간이 없는 조건이 있어 비교를 보류합니다.');return;}
   add(result,'p','고유 신호 '+x.hits+'개 · 두 조건에 중복된 신호 '+x.sharedIntervals+'개');
   if(!x.partition){add(result,'p','미분류 신호 '+x.pending+'개 · 사건 수 비교 보류');return;}
   add(result,'p','사용자 분류 기준 고유 사건 '+x.declaredEvents+'건 · 실제 독립성 미확인');
   for(const [key,title] of [['both','두 조건 공통'],['leftOnly','첫 조건만'],['rightOnly','둘째 조건만']]){
    const ids=x.partition[key];
    add(result,'p',title+' '+ids.length+'건'+(ids.length?' · 사건 번호 '+ids.join(', '):''));
   }
  }
  const label=x=>x.kind?researchIndexLabel(x.ticker)+' '+conditionLabel(x)+' · '+side(x)+' · 관측 '+x.observationDate+' · 확인 '+x.date+' · '+x.signalId:researchIndexLabel(x.ticker)+' '+x.baseDate+' ~ '+x.date+' · '+researchObservationPeriod(x.window)+' '+x.returnPct.toFixed(2)+'% · 기준 '+x.thresholds.join('/' )+'%';
  const chosenConditions=new Set();
  const mix=add(matrix,'div');
  matrix.insertBefore(mix,rows);
  mix.dataset.conditionMix='';
  add(mix,'p','비교할 조건을 여러 개 선택하세요. 같은 신호와 같은 사건의 중복을 각각 제외합니다.');
  const mixStatus=add(mix,'p');
  mixStatus.setAttribute('role','status');
  const pendingOption=new Option('선택 조건의 미분류','condition');
  const pickAll=button(mix,'모든 조건 선택',()=>{
   choices.forEach((_,i)=>chosenConditions.add(i));
   updateMix();
  });
  const resetMix=button(mix,'조건 선택 해제',()=>{chosenConditions.clear();updateMix();});
  const findPending=button(mix,'선택 조건의 미분류 보기',()=>{
   filter.value='condition';filter.onchange();filter.focus();
  });
  const sampleText=s=>'수익률 구간 비중복 최대 '+s.disjointReturns.length+'건 · 종가도 공유하지 않으면 최대 '+s.disjointPrices.length+'건';
  // Window geometry is immutable for this search, even after reclassification.
  const single=choices.map((_,i)=>{
   const windows=review.sampleWindows([i]);
   if(!windows)return '';
   const {blocks}=review.reviewOverlaps([i]);
   const largest=blocks.reduce((n,b)=>Math.max(n,b.ids.length),0);
   return ' · 기간 겹침 '+blocks.length+'묶음'+(largest?' (최대 신호 '+largest+'개)':'')+' · '+sampleText(windows);
  });
  if(single.some(Boolean))add(mix,'p','기간 겹침은 수익률 구간이 연달아 겹치는 신호를 한 묶음으로 셉니다. 기준 종가만 공유하면 분리합니다. 묶음 수로 사건 원인의 독립성을 판단할 수 없습니다.');
  const samples=add(mix,'div');
  samples.dataset.windowSamples='';
  samples.setAttribute('aria-live','polite');
  function renderOverlaps(indices){
   const result=review.reviewOverlaps(indices);
   if(!result?.blocks.length)return;
   const {blocks,multiple,repeated}=result;
   const pane=add(samples,'details');
   pane.dataset.overlapReview='';
   add(pane,'summary','기간 겹침 검토 · '+blocks.length+'묶음 · 여러 사건으로 분류한 묶음 '+multiple+'개 · 여러 묶음에 걸친 사건 '+repeated+'건');
   add(pane,'p','선택한 지수와 방향에서 수익률 구간이 연쇄적으로 겹치면 한 묶음입니다. 기준 종가만 공유하면 분리합니다. 같은 원인인지 직접 확인하세요. 분류는 바뀌지 않습니다.');
   const mode=add(pane,'select');
   mode.setAttribute('aria-label','검토할 기간 묶음');
   for(const [id,title] of [['all','전체 기간'],['split','한 묶음에 여러 사건'],['repeat','여러 묶음에 같은 사건'],['pending','미분류 포함']])mode.add(new Option(title,id));
   const day=add(add(pane,'label','신호 종료일로 찾기 '),'input');
   day.type='date';
   day.min=blocks[0].start;day.max=blocks.at(-1).end;
   day.style.cssText='min-width:0;max-width:100%;box-sizing:border-box;min-height:48px';
   const clearDate=button(pane,'종료일 해제',()=>{day.value='';day.onchange();});
   clearDate.disabled=true;
   const view=add(pane,'div');
   let index=0,offset=0,matches=blocks;
   function show(){
    view.replaceChildren();
    const b=matches[index];
    if(!b){add(view,'p','해당하는 묶음이 없습니다.');return;}
    add(view,'p',(index+1)+' / '+matches.length+'번째 묶음 · '+b.start+' ~ '+b.end+' · 신호 '+b.ids.length+'개 · 미분류 '+b.pending+'개 · 등록 사건 '+b.events.length+'건');
    const ids=day.value?b.ids.filter(id=>lookup.get(id).date===day.value):b.ids;
    if(day.value)add(view,'p','묶음 전체 중 '+day.value+' 종료 신호 '+ids.length+'개만 표시합니다.');
    button(view,'이전 묶음',()=>{index--;offset=0;show();}).disabled=index===0;
    button(view,'다음 묶음',()=>{index++;offset=0;show();}).disabled=index+1===matches.length;
    const repeat=new Set(b.repeated);
    for(const id of ids.slice(offset,offset+size)){
     const n=review.owner(id);
     const row=add(view,'p',label(lookup.get(id))+' · ');
     if(!n){row.append('미분류');continue;}
     button(row,'사건 '+n+' 근거 보기'+(repeat.has(n)?' (다른 묶음에도 있음)':''),()=>{
      const pos=registered.findIndex(g=>g.number===n);
      if(pos<0)return;
      groupPage=Math.floor(pos/size);renderGroups();
      const detail=groups.querySelectorAll('details')[pos%size];
      detail.open=true;detail.querySelector('summary').focus();
     });
    }
    if(ids.length>size){
     add(view,'p',(offset+1)+'~'+Math.min(offset+size,ids.length)+' / '+ids.length+'개 신호');
     button(view,'이전 신호',()=>{offset-=size;show();}).disabled=!offset;
     button(view,'다음 신호',()=>{offset+=size;show();}).disabled=offset+size>=ids.length;
    }
   }
   day.onchange=mode.onchange=()=>{
    matches=blocks.filter(b=>mode.value==='split'?b.events.length>1:mode.value==='repeat'?b.repeated.length:mode.value==='pending'?b.pending:true);
    if(day.value)matches=matches.filter(b=>b.ids.some(id=>lookup.get(id).date===day.value));
    clearDate.disabled=!day.value;
    index=offset=0;show();
   };
   pane.ontoggle=()=>{if(pane.open)show();else view.replaceChildren();};
  }
  function renderSamples(indices){
   samples.replaceChildren();
   if(!indices.length)return;
   const s=review.sampleWindows(indices,{explain:true});
   if(!s){add(samples,'p','계산 가능한 변동 조건만 선택하면 비중복 표본을 볼 수 있습니다.');return;}
   add(samples,'p',sampleText(s));
   renderOverlaps(indices);
   add(samples,'p','선택한 지수와 방향을 함께 비교합니다. 먼저 끝나는 구간부터 고릅니다. 앞 구간의 종료일이 다음 기준일이면 첫 방식에서만 함께 셉니다. 실제 사건 원인의 독립성은 미확인입니다.');
   for(const [title,key] of [['수익률 기준','disjointReturns'],['종가 기준','disjointPrices']]){
    const ids=s[key],excluded=s[key+'Excluded'];
    if(!ids.length)continue;
    const detail=add(samples,'details');
    detail.dataset.sampleRule=title;
    add(detail,'summary',title+' · 선택 '+ids.length+'건 · 제외 '+excluded.length+'건');
    const scope=add(add(detail,'label','조회 범위 '),'select');
    scope.style.minHeight='48px';
    scope.add(new Option('선택 표본','included'));
    if(excluded.length)scope.add(new Option('제외 근거','excluded'));
    const date=add(add(detail,'label',' 신호 종료일 '),'input');
    date.type='date';
    date.style.cssText='min-height:48px;max-width:100%;box-sizing:border-box';
    const reset=button(detail,'날짜 해제',()=>{date.value='';refresh();});
    const summary=add(detail,'div'),nav=add(detail,'div'),body=add(detail,'div');
    let offset=0,items=[];
    const limit=10;
    const first=button(nav,'처음',()=>show(0));
    const prev=button(nav,'이전 표본',()=>show(offset-limit));
    const next=button(nav,'다음 표본',()=>show(offset+limit));
    const last=button(nav,'마지막',()=>show(Math.floor((items.length-1)/limit)*limit));
    const describe=id=>label(lookup.get(id))+' · '+(review.owner(id)?'등록 사건 '+review.owner(id):'미분류');
    function show(start){
     offset=start;
     body.replaceChildren();
     summary.textContent=items.length?(start+1)+'~'+Math.min(start+limit,items.length)+' / '+items.length+'건':'해당 신호 없음';
     first.disabled=prev.disabled=start===0;
     next.disabled=last.disabled=start+limit>=items.length;
     for(const row of items.slice(start,start+limit)){
      if(typeof row==='string'){add(body,'p',describe(row));continue;}
      const entry=add(body,'p','제외 · '+describe(row.id));
      add(entry,'br');
      entry.append((row.reason==='shared-close'?'기준 종가만 공유':'수익률 구간 겹침')+' · 선택된 비교 구간 '+describe(row.blockedBy));
     }
    }
    function refresh(){
     const data=scope.value==='included'?ids:excluded;
     const end=date.value;
     items=end?data.filter(row=>lookup.get(typeof row==='string'?row:row.id).date===end):data;
     reset.disabled=!end;
     show(0);
    }
    scope.onchange=date.onchange=refresh;
    refresh();
   }
  }
  const selectors=[];
  function updateMix(refresh=true){
   const wasScoped=filter.value==='condition';
   const indices=[...chosenConditions];
   const x=indices.length?review.summarizeConditions(indices):null;
   renderSamples(indices);
   pickAll.disabled=indices.length===choices.length;
   resetMix.disabled=!x;
   findPending.disabled=!x?.pending;
   for(const [i,b] of selectors.entries()){
    const on=chosenConditions.has(i);
    b.setAttribute('aria-pressed',String(on));
    b.textContent=on?'선택됨 · 조건 '+(i+1):'조건 '+(i+1)+' 선택';
   }
   if(!x){
    if(filter.value==='condition')filter.value='all';
    pendingOption.remove();
    mixStatus.textContent='조건 선택 전';
   }else{
    if(!pendingOption.parentNode)filter.add(pendingOption);
    mixStatus.textContent='선택 조건 '+indices.length+'개 · 조건별 발생 합계 '+x.conditionHits+'건 · 중복 제외 신호 '+x.hits+'개 · 미분류 '+x.pending+'개';
    if(!x.distribution)mixStatus.textContent+=' · 계산 불가 조건 '+x.unavailable+'개 · 사건 수 보류';
    else{
     mixStatus.textContent+=' · 사용자 분류 기준 고유 사건 '+x.declaredEvents+'건 · 실제 독립성 미확인';
     x.distribution.forEach((n,i)=>{if(n)mixStatus.textContent+=' · '+(i+1)+'개 조건에 해당 '+n+'건';});
    }
   }
   if(refresh&&wasScoped){page=0;refreshList();}
  }
  let scopedIds=null;
  function refreshList(){
   const mode=filter.value;
   scopedIds=mode==='condition'?review.conditionMembers([...chosenConditions]):null;
   visible=scopedIds?review.items.filter(x=>scopedIds.has(x.id)&&!review.owner(x.id)):mode==='all'?review.items:review.items.filter(x=>mode==='selected'?selected.has(x.id):mode==='assigned'?!!review.owner(x.id):!review.owner(x.id));
   page=Math.max(0,Math.min(page,Math.ceil(visible.length/size)-1));
   renderList();
  }
  function renderList(){
   range.textContent='표시 대상 '+visible.length+'개'+(visible.length?' · '+(page*size+1)+'~'+Math.min(visible.length,(page+1)*size)+'번째':'')+' · 집계는 전체 구간 기준';
   list.replaceChildren();
   prev.disabled=page===0;next.disabled=(page+1)*size>=visible.length;
   nav.hidden=visible.length<=size;
   for(const x of visible.slice(page*size,(page+1)*size)){
    const owner=review.owner(x.id),line=add(list,'label');
    line.style.cssText='display:block;min-height:48px';
    const check=add(line,'input');check.type='checkbox';check.disabled=!!owner;check.checked=selected.has(x.id);
    check.onchange=()=>{if(check.checked)selected.add(x.id);else selected.delete(x.id);if(filter.value==='selected')refreshList();else update();};
    line.append(' '+label(x)+(owner?' · 사건 '+owner:''));
   }
   update();
  }
  const summary=x=>'미분류 '+x.pending+'개 · 사용자 분류 기준 사건 수 '+(x.declaredEvents===null?'보류':x.declaredEvents+'건');
  function render(){
   const r=review.report();
   totals.dataset.reviewPending=String(r.total.pending);
   totals.textContent='고유 구간 '+r.total.hits+'개 · 등록 '+r.groups.length+'건 · '+summary(r.total);
   compare();rows.replaceChildren();groups.replaceChildren();
   selectors.length=0;
   for(const [i,x] of r.rows.entries()){
    const text=x.kind?researchIndexLabel(x.ticker)+' '+conditionLabel(x)+' · '+side(x)+' · 신호 '+x.hits+'건 · '+summary(x):researchIndexLabel(x.ticker)+' '+researchObservationPeriod(x.window)+' '+(x.direction==='up'?'상승':'하락')+' '+x.threshold+'% 이상 · '+(x.observed?'충족 '+x.hits+' / 계산 가능 '+x.observed+' · '+summary(x):'계산 가능 구간 없음');
    const line=add(rows,'p',text+single[i]+' ');
    const control=button(line,'',()=>{
     if(!chosenConditions.delete(i))chosenConditions.add(i);
     updateMix();
    });
    control.dataset.reviewCondition=i;
    control.setAttribute('aria-label','조건 '+(i+1)+' · '+text+single[i]);
    selectors.push(control);
   }
   updateMix(false);
   registered=r.groups;
   renderGroups();
   refreshList();
  }
  function renderGroups(){
   groups.replaceChildren();
   groupPage=Math.max(0,Math.min(groupPage,Math.ceil(registered.length/size)-1));
   const start=groupPage*size;
   if(registered.length>size){
    add(groups,'p','등록 사건 '+(start+1)+'~'+Math.min(start+size,registered.length)+' / '+registered.length+'건');
    button(groups,'이전 사건 목록',()=>{groupPage--;renderGroups();}).disabled=!start;
    button(groups,'다음 사건 목록',()=>{groupPage++;renderGroups();}).disabled=start+size>=registered.length;
   }
   for(const g of registered.slice(start,start+size)){
    const d=add(groups,'details');
    add(d,'summary','사건 '+g.number+' · '+g.ids.length+'개 구간 · '+g.evidence);
    add(d,'p','사건 식별자 '+g.eventId).dataset.reviewEvent=g.eventId;
    const members=add(d,'div');
    let offset=0;
    function showMembers(){
     members.replaceChildren();
     for(const id of g.ids.slice(offset,offset+size))add(members,'p',label(lookup.get(id)));
     if(g.ids.length>size){
      add(members,'p',(offset+1)+'~'+Math.min(offset+size,g.ids.length)+' / '+g.ids.length+'개 구간');
      button(members,'사건 내 이전 구간',()=>{offset-=size;showMembers();}).disabled=!offset;
      button(members,'사건 내 다음 구간',()=>{offset+=size;showMembers();}).disabled=offset+size>=g.ids.length;
     }
    }
    d.ontoggle=()=>{if(d.open)showMembers();else members.replaceChildren();};
    button(d,'분류 취소',()=>{review.remove(g.number);status.textContent='미분류로 돌렸습니다.';render();});
   }
  }
  render();
 };
}

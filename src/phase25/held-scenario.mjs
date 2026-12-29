import {el,fold,fmt,plot,select} from './ui.mjs';
import {trackerDefinitions} from './tracker-model.mjs';

const names={liquidity:'유동성',rates:'금리·자산',risk:'신용·위험',valuation:'밸류에이션',inflation:'물가',chips:'반도체',flows:'수급',indices:'지수'};

// No private observations or inferred signs. The user chooses market impact,
// not the sign of the raw series. Each affected group has a fixed equal share
// of a 25% maximum haircut. Unset indicators have zero impact.
export function heldScenario(rows,assumptions,result){
 const known=new Map(trackerDefinitions.map(d=>[d.id,d.group]));
 const groups=new Map();
 const ids=new Set();
 for(const row of rows){
  if(!['양쪽 보류','공개 수치 미사용'].includes(row.usage)||ids.has(row.id)||!known.has(row.id))throw Error('보류 항목 확인 필요');
  ids.add(row.id);
  const group=known.get(row.id),set=groups.get(group)??[];
  set.push(row);groups.set(group,set);
 }
 for(const [id,value] of assumptions)if(!ids.has(id)||![1,-1].includes(value))throw Error('가정 범위 확인 필요');
 const path=result.adjusted.map(value=>{
  const delta=value-result.base;
  if(!delta||!groups.size)return value;
  let opposition=0;
  for(const group of groups.values())
   opposition+=group.filter(r=>assumptions.get(r.id)===-Math.sign(delta)).length/group.length;
  return result.base+delta*(1-opposition/groups.size/4);
 });
 return {groups,path};
}

// For each horizon the haircut is monotone in opposite votes. The two
// endpoint assignments therefore bound every completion of the unset IDs.
export function scenarioBounds(rows,choices,result){
 const {path,groups}=heldScenario(rows,choices,result);
 const fill=sign=>{
  const completed=new Map(choices);
  for(const {id} of rows)if(!completed.has(id))completed.set(id,sign);
  return heldScenario(rows,completed,result).path;
 };
 const up=fill(1),down=fill(-1);
 const ranges=path.map((value,i)=>({session:i+1,value,low:Math.min(up[i],down[i]),high:Math.max(up[i],down[i])}));
 const span=Math.abs(result.adjusted.at(-1)-result.base);
 const pending=[];
 for(const [group,list] of groups){
  const ids=list.filter(r=>!choices.has(r.id)).map(r=>r.id);
  if(ids.length)pending.push({group,ids,width:span*ids.length/(4*groups.size*list.length)});
 }
 return {ranges,pending:pending.sort((a,b)=>b.width-a.width)};
}

// The earlier macro edition may already represent three IDs. Exclude
// them from manual choices, even when their measured change is zero.
export function remainingHeld(session,applied=[]){
 const skip=new Set(applied.map(v=>v.id));
 if(skip.size!==applied.length||!session.length)throw Error('중복 가정 확인 필요');
 const common=session[0].entries.filter(e=>e.usage==='양쪽 보류'&&session.every(s=>
  s.entries.some(x=>x.id===e.id&&x.usage==='양쪽 보류')));
 if([...skip].some(id=>!common.some(v=>v.id===id)))throw Error('보류 범위 확인 필요');
 return common.filter(v=>!skip.has(v.id));
}
export function heldPanel(parent,session,results,applied=[],label){
 if(!session.length||!results.length)return;
 const rows=remainingHeld(session,applied);
 drawAssumptions(parent,rows,results,label??(applied.length?'구판 방향 유지':'개인 비교'));
}

export function publicAssumptions(parent,coverage,path,last,symbol,applied=[],label){
 if(!path.length||!coverage?.events?.other)return;
 const used=new Set(coverage.used.map(v=>v.id));
 for(const signal of applied)used.add(signal.id);
 const calendar=new Set(coverage.events.sessions.flatMap(d=>d.events.flatMap(e=>e.ids)));
 const alternatives=applied.length?[]:(coverage.sensitivity??[]).filter(c=>['estimates','proxies'].includes(c.key));
 const picker=alternatives.length?select(parent,'제안 v28 · 방향 가정의 기준 경로',{
  original:'공개 모델',proxies:'분기 EPS·HBM 혼합 ASP 제외',estimates:'현재 추정 신호 전체 제외'
 }):null;
 if(picker)el(parent,'small','제외한 신호는 미지정으로 돌려 가상 조건으로만 비교합니다. 기준을 바꾸면 선택이 초기화되고 축별 가정 비중도 다시 계산됩니다.');
 const view=el(parent,'div');
 function draw(){
  view.replaceChildren();
  const alt=alternatives.find(c=>c.key===picker?.value);
  const rows=trackerDefinitions.filter(d=>!used.has(d.id)||alt?.ids.includes(d.id)).map(d=>({
   id:d.id,label:'공개 가정 · '+d.label,usage:'공개 수치 미사용',
   classification:alt?.ids.includes(d.id)?'기준 경로에서 제외한 신호':calendar.has(d.id)?'발표일만 반영 · 수치 미사용':'수치 미사용'
  }));
  const adjusted=alt?.closes??path.map(v=>v.close);
  const baseline=alt?picker.selectedOptions[0].textContent:label??(applied.length?'구판 두 기간 일치 가정':'공개 모델');
  drawAssumptions(view,rows,[{symbol,base:last.close,date:last.date,adjusted}],baseline,true);
 }
 if(picker)picker.onchange=draw;
 draw();
}

function drawAssumptions(parent,rows,results,baseline,isPublic=false){
 if(!rows.length)return;
 const box=fold(parent,(isPublic?'제안 · 공개 모델 외 ':'제안 · 보류 ')+rows.length+'개 지표의 방향 가정');
 el(box,'p',baseline+' 경로에 가상 조건만 적용합니다. 보류 지표의 실제 수치는 사용하지 않으며 전망 발행·성과·저장에 반영하지 않습니다.');
 const chart=el(box,'div'),controls=el(box,'div');
 el(controls,'small','지표 값의 등락 대신 시장에 미칠 영향을 선택하세요. 반대 방향을 가정한 비율을 축별로 평균해 기준 경로의 변동폭을 최대 25% 줄입니다. 미지정 항목은 영향을 주지 않습니다.');
 const choices=new Map(),inputs=new Map();
 function setAll(list,value){
  for(const r of list){
   inputs.get(r.id).value=value;
   if(value==='none')choices.delete(r.id);
   else choices.set(r.id,value==='up'?1:-1);
  }
  draw();
 }
 const presets=(node,list,scope)=>{
  if(isPublic)scope='공개 가정 · '+scope;
  el(node,'button',scope+' 상승 요인 가정').onclick=()=>setAll(list,'up');
  el(node,'button',scope+' 하락 요인 가정').onclick=()=>setAll(list,'down');
 };
 presets(controls,rows,'전체');
 const {groups}=heldScenario(rows,choices,results[0]);
 function draw(){
  chart.replaceChildren();
  el(chart,'p','사용자 가정 '+choices.size+'개 · 관측 추가 0개');
  el(chart,'small','기준 경로 '+(47-rows.length)+'개 · 미지정 '+(rows.length-choices.size)+'개 · 사용자 가정은 관측값이 아닙니다.');
  if(choices.size<rows.length){
   const summary=fold(chart,'제안 · 미지정 조건에 따른 변동 범위');
   el(summary,'small','선택한 조건을 유지하고 나머지를 모두 상승 또는 모두 하락 요인으로 둔 경우입니다. 신뢰구간이 아니며 지표 수치는 추가하지 않습니다.');
   for(const r of results){
    const {ranges,pending}=scenarioBounds(rows,choices,r);
    el(summary,'p',r.symbol+' · '+r.date+' 기준 · '+baseline);
    for(const v of ranges.filter(v=>[1,5,10].includes(v.session)))
     el(summary,'small',v.session+'거래일 후 '+fmt(v.low)+' ~ '+fmt(v.high)+' · 현재 가정 '+fmt(v.value));
    for(const g of pending)el(summary,'p',(names[g.group]??g.group)+' · 미지정 '+g.ids.length+'개 · 마지막 거래일 범위 중 '+fmt(g.width)+'포인트');
   }
  }
  if(!choices.size)return;
  for(const r of results){
   const {path}=heldScenario(rows,choices,r);
   el(chart,'p',r.symbol+' · '+r.date+' 기준 · '+path.length+'거래일 추정 '+fmt(r.adjusted.at(-1))+' → '+fmt(path.at(-1)));
   plot(el(chart,'div'),{[baseline]:[r.base,...r.adjusted],'방향 가정':[r.base,...path]},[r.date,...path.map((_,i)=>'+'+(i+1))]);
  }
 }
 for(const [group,entries] of groups){
  const section=fold(controls,(isPublic?'공개 가정 · ':'')+(names[group]??group)+' · '+entries.length+'개');
  presets(section,entries,names[group]??group);
  for(const r of entries){
   el(section,'small',[r.label,r.source,r.date,r.classification].filter(Boolean).join(' · '));
   const picker=select(section,r.label,{none:'미지정',up:'상승 요인 가정',down:'하락 요인 가정'});
   inputs.set(r.id,picker);
   picker.onchange=()=>{
    if(picker.value==='none')choices.delete(r.id);
    else choices.set(r.id,picker.value==='up'?1:-1);
    draw();
   };
  }
 }
 el(controls,'button',isPublic?'공개 가정 초기화':'가정 초기화').onclick=()=>{
  setAll(rows,'none');
 };
 draw();
}

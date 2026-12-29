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
  if(row.usage!=='양쪽 보류'||ids.has(row.id)||!known.has(row.id))throw Error('보류 항목 확인 필요');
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

export function heldPanel(parent,session,results){
 if(!session.length||!results.length)return;
 const rows=session[0].entries.filter(e=>e.usage==='양쪽 보류'&&session.every(s=>
  s.entries.some(x=>x.id===e.id&&x.usage==='양쪽 보류')));
 if(!rows.length)return;
 const box=fold(parent,'제안 · 보류 '+rows.length+'개 지표의 방향 가정');
 el(box,'p','개인 비교 경로에 가상 조건만 적용합니다. 보류 지표의 실제 수치는 사용하지 않으며 전망 발행·성과·저장에 반영하지 않습니다.');
 const chart=el(box,'div'),controls=el(box,'div');
 el(controls,'small','지표 값의 등락 대신 시장에 미칠 영향을 선택하세요. 반대 방향을 가정한 비율을 축별로 평균해 개인 비교 변동폭을 최대 25% 줄입니다. 미지정 항목은 영향을 주지 않습니다.');
 const choices=new Map(),inputs=new Map();
 const {groups}=heldScenario(rows,choices,results[0]);
 function draw(){
  chart.replaceChildren();
  el(chart,'p','사용자 가정 '+choices.size+'개 · 관측 추가 0개');
  if(!choices.size)return;
  for(const r of results){
   const {path}=heldScenario(rows,choices,r);
   el(chart,'p',r.symbol+' · '+r.date+' 기준 · '+path.length+'거래일 추정 '+fmt(r.adjusted.at(-1))+' → '+fmt(path.at(-1)));
   plot(el(chart,'div'),{'개인 비교':[r.base,...r.adjusted],'방향 가정':[r.base,...path]},[r.date,...path.map((_,i)=>'+'+(i+1))]);
  }
 }
 for(const [group,entries] of groups){
  const section=fold(controls,(names[group]??group)+' · '+entries.length+'개');
  for(const r of entries){
   const picker=select(section,r.label,{none:'미지정',up:'상승 요인 가정',down:'하락 요인 가정'});
   inputs.set(r.id,picker);
   picker.onchange=()=>{
    if(picker.value==='none')choices.delete(r.id);
    else choices.set(r.id,picker.value==='up'?1:-1);
    draw();
   };
  }
 }
 el(controls,'button','가정 초기화').onclick=()=>{
  choices.clear();for(const picker of inputs.values())picker.value='none';draw();
 };
 draw();
}

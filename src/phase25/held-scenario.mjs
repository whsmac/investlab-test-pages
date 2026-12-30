import {valuationAlternatives} from './valuation-history.mjs';
import {weeklyScenarios} from './weekly-scenarios.mjs';
import {inflationScenarios} from './inflation-breadth.mjs';
import {sharedAssumptions} from './shared-assumptions.mjs';
import {timingChoices} from './release-delay.mjs';
import {sourceGap} from './source-gaps.mjs';
import {signalWeight} from './macro-sensitivity.mjs';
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
export function scenarioBounds(rows,choices,result,neutral=new Set()){
 for(const id of neutral)if(choices.has(id)||!rows.some(r=>r.id===id))throw Error('중립 지표 범위 확인 필요');
 const {path,groups}=heldScenario(rows,choices,result);
 const fill=sign=>{
  const completed=new Map(choices);
  for(const {id} of rows)if(!completed.has(id)&&!neutral.has(id))completed.set(id,sign);
  return heldScenario(rows,completed,result).path;
 };
 const up=fill(1),down=fill(-1);
 const ranges=path.map((value,i)=>({session:i+1,value,low:Math.min(up[i],down[i]),high:Math.max(up[i],down[i])}));
 const span=Math.abs(result.adjusted.at(-1)-result.base);
 const pending=[];
 for(const [group,list] of groups){
  const ids=list.filter(r=>!choices.has(r.id)&&!neutral.has(r.id)).map(r=>r.id);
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
// Combine all non-public IDs once against the original public path.
// A blank assumption retains its share in the denominator with no vote.
export function jointStudy(ledger,publicResult,personal,archive,choices){
 const check=ok=>{if(!ok)throw Error('47개 지표 비교 기준 확인 필요');};
 const {base,path,symbol,date}=publicResult;
 check(ledger.symbol===symbol&&ledger.date===date&&['v32','v43','v47','v52','v54','v59','v63','v67','v73','v79','v86','v132','v90','v99','v118'].includes(ledger.version)&&
  ledger.entries.length===47&&path.length===10&&[base,...path].every(x=>Number.isFinite(x)&&x>0));
 const byId=new Map(ledger.entries.map(e=>[e.id,e.usage]));
 check(byId.size===47&&personal.length===7&&archive.length<=3);
 const votes=new Map(),groups=new Map();
 function add(id,sign,weight,role){
  check(byId.get(id)===role&&!votes.has(id)&&[-1,0,1].includes(sign));
  votes.set(id,{sign,weight});
 }
 for(const r of personal){
  const weight=r.support??1;
  check(Number.isFinite(weight)&&weight>=0&&weight<=1);
  add(r.id,r.sign,weight,'개인 비교 전용');
 }
 for(const r of archive){
  check(['fed_assets','m2','us2y'].includes(r.id)&&r.retrieved<=date&&r.strength&&r.continuity);
  const weight=r.archiveWeight??signalWeight(r);
  check(Number.isFinite(weight)&&weight>=0&&weight<=1);
  add(r.id,r.sign,weight,'양쪽 보류');
 }
 for(const [id,sign] of choices){
  check(sign===1||sign===-1);
  add(id,sign,1,'양쪽 보류');
 }
 const pending=[];
 let count=0;
 for(const {id,group,label} of trackerDefinitions){
  const role=byId.get(id);
  if(role==='공개 모델')continue;
  check(role==='양쪽 보류'||role==='개인 비교 전용');
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(votes.get(id));
  if(!votes.has(id))pending.push({id,group,label});
  count++;
 }
 check(count===(['v90','v99','v118'].includes(ledger.version)?22:23)&&groups.size>0);
 const ranges=path.map((close,i)=>{
  const move=close-base;
  let against=0,unknown=0;
  for(const list of groups.values()){
   const share=1/(4*groups.size*list.length);
   for(const v of list){
    if(!v)unknown+=share;
    else if(v.sign*move<0)against+=share*v.weight;
   }
  }
  const value=base+move*(1-against),edge=base+move*(1-against-unknown);
  return {session:i+1,value,low:Math.min(value,edge),high:Math.max(value,edge)};
 });
 const unresolved=pending.map(row=>({...row,size:groups.get(row.group).length,widths:path.map(close=>
  Math.abs(close-base)/(4*groups.size*groups.get(row.group).length))
 })).sort((a,b)=>b.widths.at(-1)-a.widths.at(-1));
 const result={symbol,date,base,version:ledger.version,groups:groups.size,unset:count-votes.size,ranges,unresolved};
 const comparison=publicResult.gapStudy;
 if(comparison){
  const publicIds=trackerDefinitions.filter(d=>byId.get(d.id)==='공개 모델'&&sourceGap(d.id)).map(d=>d.id);
  const {ids,closes}=comparison;
  check(publicIds.length>0&&Array.isArray(ids)&&publicIds.length===ids.length&&
   publicIds.every(id=>ids.includes(id))&&Array.isArray(closes));
  const personalIds=personal.filter(s=>sourceGap(s.id)).map(s=>s.id);
  // Keep group denominators and explicit assumptions fixed in both runs.
  const neutral=personal.map(s=>personalIds.includes(s.id)?{...s,sign:0}:s);
  const alternative=jointStudy(ledger,{symbol,date,base,path:closes},neutral,archive,choices);
  result.withoutGaps={publicIds,personalIds,ranges:alternative.ranges};
 }
 return result;
}

// Four conditional paths, each with its own pending-assumption bounds.
// This is a sensitivity envelope, not a probability or a confidence level.
export function jointEnvelope(base,...studies){
 if(studies.length!==4||!Number.isFinite(base)||studies.some(rows=>rows?.length!==10))return null;
 return studies[0].map((_,i)=>{
  const rows=studies.map(series=>series[i]);
  if(rows.some(r=>r.session!==i+1||![r.low,r.value,r.high].every(Number.isFinite)||r.low>r.value||r.value>r.high))
   throw Error('비교 경로 불일치');
  const low=Math.min(...rows.map(r=>r.low)),high=Math.max(...rows.map(r=>r.high));
  const direction=low>base?'모두 상승':high<base?'모두 하락':low===high?'모두 보합':'방향 미확정';
  return {session:i+1,low,high,direction,combined:rows[3].value};
 });
}

// Keep the personal SOX slot in the denominator but remove its vote.
// The source-gap arm belongs only to the original public path.
export function jointSox(ledger,r,signals,applied,choices){
 if(!r.soxStudy||!['v90','v99','v118'].includes(ledger.version)||
    signals.filter(s=>s.id==='sox_forward_pe').length!==1)return null;
 const neutral=signals.map(s=>s.id==='sox_forward_pe'?{...s,sign:0}:s);
 const {symbol,date,base}=r;
 return r.soxStudy.paths.map(path=>jointStudy(ledger,{symbol,date,base,path},neutral,applied,choices).ranges);
}

export function heldPanel(parent,session,results,applied=[],label,risk,held=[],weekly){
 if(!session.length||!results.length)return;
 const rows=remainingHeld(session,applied);
 const joint=['v32','v43','v47','v52','v54','v59','v63','v67','v73','v79','v86','v132','v90','v99','v118'].includes(risk?.version)?choices=>risk.results.map(r=>{
  const ledger=session.find(s=>s.symbol===r.symbol);
  const result=jointStudy(ledger,r,risk.signals,applied,choices);
  result.macroEffects=applied.map(s=>{
   const neutral=applied.map(t=>t.id===s.id?{...t,sign:0}:t);
   const muted=jointStudy(ledger,r,risk.signals,neutral,choices);
   return {source:s.source,date:s.date,weight:s.archiveWeight??signalWeight(s),
    deltas:result.ranges.map((v,i)=>v.value-muted.ranges[i].value)};
  });
  result.split=jointSox(ledger,r,risk.signals,applied,choices);
  const support=risk.flowSupport;
  if(support){
   const signals=risk.signals.map(s=>({...s,support:support[s.id]??1}));
   const study=jointStudy(ledger,r,signals,applied,choices);
   result.confirmed={support,ranges:study.ranges};
   result.combined=study.withoutGaps?.ranges;
   result.envelope=jointEnvelope(r.base,result.ranges,result.withoutGaps?.ranges,study.ranges,study.withoutGaps?.ranges);
  }
  return result;
 }):null;
 if(joint&&['v118','v132'].includes(risk.version)){
  const scenarios=inflationScenarios(held,results[0].date);
  if(scenarios.length){
   const panel=fold(parent,'제안 v127 · 보관 물가 6개 방향을 적용한 통합 비교');
   el(panel,'small','개인 비교'+(applied.length?'와 '+label:'')+' 기준입니다. 계절조정 상승률이 높아지면 하락 요인, 낮아지면 상승 요인으로 가정합니다. 보합은 미지정입니다. 근원 PPI는 대안 정의입니다. 최초 발표판과 차이가 있을 수 있어 발행·저장·성과 계산에서 제외합니다.');
   const baseline=joint(new Map());
   for(const s of scenarios){
    el(panel,'p',s.period+' · '+s.sources.join(' / ')+' 보고 · '+(s.metric==='mom'?'전월비':'3개월 연율')+' 변화');
    el(panel,'small',['CPI','PPI','PCE'].map((name,i)=>name+' 전체 '+s.directions[2*i]+'·근원 '+s.directions[2*i+1]).join(' / '));
    const paired=joint(s.choices);
    for(const [i,r] of paired.entries()){
     el(panel,'p',r.symbol+' · 방향 가정 '+s.choices.size+'개 · 미지정 '+r.unset+'개 · 적용 전 → 후 추정');
     for(const k of [0,4,9])el(panel,'small','+'+(k+1)+'거래일 '+fmt(baseline[i].ranges[k].value)+' → '+fmt(r.ranges[k].value));
    }
    const shared=sharedAssumptions(paired);
    if(!shared)continue;
    const detail=fold(panel,'제안 v130 · '+(s.metric==='mom'?'전월비':'3개월 연율')+' 적용 후 남은 '+shared.unset+'개 · '+shared.combinations+'가지 공통 가정');
    el(detail,'small','미지정 지표마다 두 지수에 동일한 상승 또는 하락 요인을 가정합니다. 우위 횟수는 조합 수이며 확률이 아닙니다. 물가 가정은 그대로 둡니다.');
    for(const h of shared.studies[0].horizons){
     el(detail,'p','+'+h.session+'거래일 · 나스닥100 − S&P 500 수익률 차이 추정 '+h.low.toFixed(4)+' ~ '+h.high.toFixed(4)+'%p');
     el(detail,'small','나스닥100 우위 '+h.ndx+' · S&P 500 우위 '+h.spx+' · 동률 '+h.tie);
     for(const r of paired){
      const v=r.ranges[h.session-1];
      el(detail,'p',r.symbol+' 추정 범위 '+fmt(v.low)+' ~ '+fmt(v.high));
     }
    }
    const study=weeklyScenarios(weekly,paired);
    if(study){
     weeklyPanel(detail,study);
     personalPanel(detail,study,weekly,session,risk,applied,s.choices);
    }
    const impact=fold(detail,'제안 v131 · 지표별 10거래일 추정 범위 기여도');
    el(impact,'small','한 지표의 가정만 하락에서 상승으로 바꿀 때의 추정 지수 차이입니다. 각 지표의 차이를 더하면 전체 범위의 폭이 됩니다.');
    for(const r of paired[0].unresolved){
     const peer=paired[1].unresolved.find(x=>x.id===r.id);
     el(impact,'p',r.label+' · '+paired[0].symbol+' '+r.widths[9].toFixed(3)+'pt · '+paired[1].symbol+' '+peer.widths[9].toFixed(3)+'pt');
    }
   }
  }
 }
 drawAssumptions(parent,rows,results,label??(applied.length?'구판 방향 유지':'개인 비교'),false,joint);
}

export function publicAssumptions(parent,coverage,path,last,symbol,applied=[],label){
 if(!path.length||!coverage?.events?.other)return;
 const used=new Set(coverage.used.map(v=>v.id));
 for(const signal of applied)used.add(signal.id);
 const calendar=new Set(coverage.events.sessions.flatMap(d=>d.events.flatMap(e=>e.ids)));
 const alternatives=applied.length?[]:(coverage.sensitivity??[]).filter(c=>['estimates','proxies'].includes(c.key));
 const timing=applied.length?[]:timingChoices(coverage.timing);
 const split=!applied.length&&!used.has('sox_forward_pe')&&coverage.soxStudy;
 if(split)split.paths.forEach((closes,i)=>alternatives.push({key:i?'soxRisk':'soxValue',ids:[],closes,assigned:'sox_forward_pe'}));
 alternatives.push(...timing);
 const picker=alternatives.length?select(parent,'제안 v28 · 방향 가정의 기준 경로',{
  original:'공개 모델',proxies:'대안 추정 신호 제외',estimates:'현재 추정 신호 전체 제외',
  ...(split?{soxValue:'제안 v111 · SOX 저평가 가정',soxRisk:'제안 v111 · SOX 부담 가정'}:{}),
  ...(timing.length?{immediate:'제안 v40 · 공통 발표 대응일',delayed:'제안 v40 · 공통 발표 다음 거래일'}:{})
 }):null;
 if(picker)el(parent,'small','제외한 신호는 미지정으로 돌려 가상 조건으로만 비교합니다. 기준을 바꾸면 선택이 초기화되고 축별 가정 비중도 다시 계산됩니다.');
 const view=el(parent,'div');
 function draw(){
  view.replaceChildren();
  const alt=alternatives.find(c=>c.key===picker?.value);
  if(alt?.assigned){
   el(view,'small',split.evidence.source+' · '+split.evidence.text);
   el(view,'p','기준 경로에 SOX 방향 가정 1개 포함 · 별도 입력과 중복하지 않습니다. 기존 나스닥100 선행 배수 비중을 절반씩 나눕니다.');
  }
  const rows=trackerDefinitions.filter(d=>d.id!==alt?.assigned&&(!used.has(d.id)||alt?.ids.includes(d.id))).map(d=>({
   id:d.id,label:'공개 가정 · '+d.label,usage:'공개 수치 미사용',
   classification:alt?.ids.includes(d.id)?'기준 경로에서 제외한 신호':(alt?.calendar??calendar).has(d.id)?'발표일만 반영 · 수치 미사용':'수치 미사용'
  }));
  const adjusted=alt?.closes??path.map(v=>v.close);
  const baseline=alt?picker.selectedOptions[0].textContent:label??(applied.length?'구판 두 기간 일치 가정':'공개 모델');
  drawAssumptions(view,rows,[{symbol,base:last.close,date:last.date,adjusted}],baseline,true);
 }
 if(picker)picker.onchange=draw;
 draw();
}

function drawAssumptions(parent,rows,results,baseline,isPublic=false,joint=null){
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
 let comparison;
 function draw(){
  chart.replaceChildren();
  el(chart,'p','사용자 가정 '+choices.size+'개 · 관측 추가 0개');
  el(chart,'small','기준 경로 '+(47-rows.length)+'개 · 미지정 '+(rows.length-choices.size)+'개 · 사용자 가정은 관측값이 아닙니다.');
  if(joint){
   const group=fold(chart,'제안 v33 · 47개 지표 통합 가정 · 미지정 '+(rows.length-choices.size)+'개');
   group.open=comparison?.open??false;
   comparison=group;
   el(group,'small','공개 모델 외 나머지 지표를 축별로 묶습니다. 개인 비교'+(baseline==='개인 비교'?'':'와 선택한 구판('+baseline+')')+', 사용자 가정을 한 번만 적용해 변동폭을 최대 25% 줄입니다. 범위는 미지정 조건의 양 끝값입니다. 발행·저장하지 않습니다.');
   const projections=joint(choices);
   const shared=sharedAssumptions(projections);
   if(shared){
    const panel=fold(group,'제안 v121 · 두 지수 공통 가정 '+shared.combinations.toLocaleString('ko-KR')+'가지');
    el(panel,'small',shared.date+' 기준 · Yahoo Finance 보고 종가 대비 나스닥100 추정 수익률에서 S&P 500 추정 수익률을 뺀 값입니다. 보류 '+shared.unset+'개에 같은 상승·하락 가정을 두 지수에 함께 적용합니다.');
    el(panel,'small','각 조합은 한 번씩만 셉니다. 조합 수는 발생 확률이 아닙니다. 미지정 중립은 따로 표시합니다. 조회 전용 수치는 사용하지 않습니다.');
    for(const study of shared.studies){
     const view=fold(panel,study.name+' · 상대 수익률 비교');
     for(const h of study.horizons){
      el(view,'p','+'+h.session+'거래일 · 중립 '+h.neutral.toFixed(4)+'%p · 공통 가정 '+h.low.toFixed(4)+' ~ '+h.high.toFixed(4)+'%p');
      el(view,'small','나스닥100 우위 '+h.ndx+' · S&P 500 우위 '+h.spx+' · 동률 '+h.tie);
     }
    }
   }
   for(const r of projections){
    el(group,'p',r.symbol+' · '+r.version+' · '+r.date+' 기준 · '+r.groups+'개 축 · 미지정 '+r.unset+'개');
    for(const v of r.ranges.filter(v=>[1,5,10].includes(v.session)))
     el(group,'p','+'+v.session+'거래일 추정 '+fmt(v.value)+(r.unset?' · 범위 '+fmt(v.low)+' ~ '+fmt(v.high):''));
    if(r.envelope){
     const view=fold(group,'제안 v60 · '+r.symbol+' 네 가지 조건의 방향 비교');
     el(view,'small','기본, 출처 제약 신호 제외, 신용·자금 흐름 지속성 적용, 두 조정 동시 적용을 비교합니다. 미지정 가정까지 포함한 최솟값과 최댓값을 기준 종가와 비교합니다. 확률 구간이 아닙니다.');
     for(const v of r.envelope)
      el(view,'p','+'+v.session+'거래일 · '+v.direction+' · 동시 적용 추정 '+fmt(v.combined)+' · 전체 범위 '+fmt(v.low)+' ~ '+fmt(v.high));
    }
    if(r.macroEffects?.length){
     const panel=fold(group,'제안 v126 · '+r.symbol+' 보관 지표별 영향');
     el(panel,'small','선택한 가중치로 계산한 통합 추정치에서 해당 지표만 중립으로 둔 추정치를 뺀 값입니다. 다른 지표와 축별 분모는 유지합니다.');
     for(const s of r.macroEffects)
      el(panel,'p',s.source+' · '+s.date+' 보고 · 비중 '+(100*s.weight).toFixed(1)+'% · '+[0,4,9].map(i=>'+'+(i+1)+'일 '+s.deltas[i].toFixed(3)+'pt').join(' / '));
    }
    if(r.split){
     const panel=fold(group,'제안 v112 · '+r.symbol+' SOX 선행 배수 통합 가정');
     el(panel,'small','1.5 B500 · 12/28 Chip Dispatch의 WTS 보고/추정 · 6월 약 27배에서 12/4까지 12배 미만. 나스닥100 선행 배수 비중을 나눕니다. 개인 SOX 신호는 중립으로 두고 다른 가정은 유지합니다.');
     el(panel,'small','기존 통합 추정 → 저평가 가정 / 부담 가정 순입니다. 미지정 항목은 중립입니다.');
     for(const i of [0,4,9])el(panel,'p','+'+(i+1)+'거래일 '+fmt(r.ranges[i].value)+' → '+fmt(r.split[0][i].value)+' / '+fmt(r.split[1][i].value));
    }
    if(r.confirmed){
     const {support,ranges}=r.confirmed;
     const view=fold(group,'제안 v50 · '+r.symbol+' 신용·자금 흐름 지속성');
     el(view,'small','최근 신호 직전 17거래일 중 공통 '+support.pairs+'일 확인 · 같은 방향인 일수를 17로 나눕니다. 미확인일은 중립이며 기존 두 지표의 비중만 줄입니다.');
     el(view,'p','하이일드 '+fmt(support.hy_spread*100)+'% · BTC ETF '+fmt(support.btc_etf*100)+'% 반영');
     for(const i of [0,4,9]){
      const v=ranges[i];
      el(view,'p','+'+v.session+'거래일 통합 추정 '+fmt(r.ranges[i].value)+' → '+fmt(v.value)+(r.unset?' · 범위 '+fmt(v.low)+' ~ '+fmt(v.high):''));
     }
    }
    if(r.withoutGaps){
     const {publicIds,personalIds,ranges}=r.withoutGaps;
     const view=fold(group,'제안 v36 · '+r.symbol+' 출처 제약 신호 제외 비교');
     el(view,'small','1.5 B320 기준 · 공개 신호 제외 후 개인 신호를 중립 처리합니다. 축별 배분과 사용자 가정은 유지합니다.');
     for(const [title,ids] of [['공개',publicIds],['개인',personalIds]])
      el(view,'p',title+' '+ids.length+'개 · '+trackerDefinitions.filter(d=>ids.includes(d.id)).map(d=>d.label).join(', '));
     for(const i of [0,4,9]){
      const v=ranges[i];
      el(view,'p','+'+v.session+'거래일 추정 '+fmt(r.ranges[i].value)+' → '+fmt(v.value)+(r.unset?' · 범위 '+fmt(v.low)+' ~ '+fmt(v.high):''));
     }
    }
    if(r.unset){
     const view=fold(group,'제안 v37 · '+r.symbol+' 미지정 지표별 범위');
     el(view,'small','한 지표의 방향 가정에 따른 범위 폭 추정 · +1 / +5 / +10거래일 순 · 포인트 단위입니다. 관측값이나 적중률이 아닙니다.');
     for(const v of r.unresolved)
      el(view,'p',v.label+' · '+[0,4,9].map(i=>fmt(v.widths[i])).join(' / '));
    }
   }
  }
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

// Read the same published model for both symbols. Reuse scenarioBounds so
// group sizes and the maximum reduction match the existing manual controls.
export function publicPair(symbol,date,base,result){
 const {coverage,estimates,model}=result;
 if(!coverage?.events?.other||estimates.length!==10||!coverage.used.length)return null;
 const used=new Set(coverage.used.map(v=>v.id));
 const rows=trackerDefinitions.filter(d=>!used.has(d.id)).map(d=>({...d,usage:'공개 수치 미사용'}));
 if(rows.length+used.size!==47||used.size!==coverage.used.length)return null;
 const sizes=new Map();
 for(const row of rows)sizes.set(row.group,(sizes.get(row.group)??0)+1);
 const unresolved=rows.map(({id,group})=>({id,group,size:sizes.get(group)}));
 const project=adjusted=>scenarioBounds(rows,new Map(),{base,adjusted}).ranges;
 return {symbol,date,base,version:model,groups:sizes.size,unset:rows.length,unresolved,
  ranges:project(estimates.map(e=>e.close))};
}

export function publicPairText(shared){
 const lines=[shared.date+' 기준 · Yahoo Finance 보고 종가 · 수치 입력과 기존 모델 가정 '+(47-shared.unset)+'개, 나머지 '+shared.unset+'개에 상승·하락 가정 '+shared.combinations.toLocaleString('ko-KR')+'가지',
  '두 지수에 같은 가정을 적용합니다. 11의 공개 방향 가정과 같은 축별 배분으로 변동폭을 최대 25% 줄입니다. 아래는 나스닥100과 S&P 500의 추정 수익률 차이입니다. 조합 수는 확률이 아닙니다.',
  '두 지수의 전망 방향이 같으면 같은 비율로 변동폭을 줄이므로 우위가 유지됩니다. 미지정 중립은 상승·하락 조합 밖에 있을 수 있습니다.'];
 for(const h of shared.studies[0].horizons){
  lines.push('+'+h.session+'거래일 · 미지정 중립 '+h.neutral.toFixed(4)+'%p · 가정 범위 '+h.low.toFixed(4)+' ~ '+h.high.toFixed(4)+'%p');
  lines.push('나스닥100 우위 '+h.ndx.toLocaleString('ko-KR')+' · S&P 500 우위 '+h.spx.toLocaleString('ko-KR')+' · 동률 '+h.tie.toLocaleString('ko-KR'));
 }
 return lines;
}

function weeklyPanel(parent,study){
 const panel=fold(parent,'제안 v138 · 실제 주간 조합으로 남은 '+(7+study.extra.length)+'개 조건 비교');
 el(panel,'p',study.first+' ~ '+study.through+' · '+study.n+'주 · 1.5 보관 보고 자료로 계산한 본인용 가정');
 el(panel,'small','뉴욕연준 역레포·레포 낙찰액 감소와 SOFR 하락, 연준 국채 보유 증가, Coin Metrics BTC 상승을 상승 요인으로 가정합니다. 반대는 하락 요인, 보합은 중립입니다. 낙찰액은 시험을 포함한 대안 자료입니다. BTC는 UTC 기준이며 비상업 개인 연구에 한정합니다.');
 if(study.extra.length){
  el(panel,'small','제안 v141 · 별도 파일로 적용하지 않은 항목은 1.5 보고 자료의 방향만 비교합니다. 누락 주 '+study.excluded+'개 제외.');
  if(study.extra.includes('fed_assets'))el(panel,'small','연준 H.4.1 총자산 주간 증가를 상승 요인으로 가정합니다.');
  if(study.extra.includes('us2y'))el(panel,'small','미 재무부 2년물 주간 금리 하락을 상승 요인으로 가정합니다.');
  if(study.m2)el(panel,'small','연준 H.6 M2 '+study.m2.from+' → '+study.m2.to+' · '+['감소','보합','증가'][study.m2.sign+1]+' · 증가를 상승 요인으로 가정합니다. 이 월간 조건을 모든 조합에 고정하며 과거 각 주의 발표값으로 해석하지 않습니다.');
 }
 el(panel,'small','주간 조합을 관측 횟수만큼 반영합니다. 평균은 목표금리와 나스닥100 선행 P/E 두 조건을 중립으로 둡니다. 범위는 두 조건의 상승·하락 가정까지 포함합니다. 실제 전망이나 확률 구간으로 발행하지 않습니다.');
 for(const {symbol,horizons} of study.indices){
  el(panel,'p',symbol+' · 주간 조합별 추정 지수');
  for(const h of horizons){
   const all=h.sets[0];
   el(panel,'p','+'+h.session+'거래일 · 평균 '+fmt(all.mean)+' · 범위 '+fmt(all.low)+' ~ '+fmt(all.high));
  }
 }
 const quantiles=fold(panel,'제안 v144 · 주간 조합별 중앙값과 사분위수');
 el(quantiles,'small','목표금리와 나스닥100 선행 P/E는 중립입니다. 같은 조합이 관측된 주 수만큼 반영한 추정 지수의 25%, 50%, 75% 지점입니다. 예측 신뢰구간이 아닙니다.');
 for(const r of study.indices)for(const h of r.horizons){
  const v=h.sets[0];
  el(quantiles,'p',r.symbol+' +'+h.session+'거래일 · '+[v.q1,v.median,v.q3].map(fmt).join(' / '));
 }
 const spread=fold(panel,'제안 v145 · 두 지수의 동일 조건 수익률 차이');
 el(spread,'small','같은 주의 조합으로 나스닥100 추정 수익률에서 S&P 500 추정 수익률을 뺍니다. 목표금리와 나스닥100 선행 P/E의 영향은 두 지수에 같은 방향으로 적용합니다. 우위 횟수는 실제 승률이 아닙니다.');
 const sign=v=>['하락 요인','중립','상승 요인'][v+1];
 for(const h of study.spreads){
  const view=fold(spread,'+'+h.session+'거래일 · '+study.n+'주 기준');
  for(const row of h.variants){
   el(view,'p','금리 '+sign(row.rate)+' · 선행 배수 '+sign(row.multiple));
   el(view,'small','중앙값 '+row.median.toFixed(4)+'%p · 가운데 50% '+row.q1.toFixed(4)+' ~ '+row.q3.toFixed(4)+'%p');
   el(view,'small','우위 · 나스닥100 '+row.ndx+'주 · S&P 500 '+row.spx+'주 · 동률 '+row.tied+'주');
  }
 }
 const alternatives=valuationAlternatives(study,Date.now());
 if(alternatives.length){
  const box=fold(panel,'제안 v143 · 선행 P/E와 목표금리 조합별 비교');
  el(box,'small','1.5 B567 · Boyce & Associates 12/2 보고·추정. 10/6 나스닥100 21.9배, 11월 나스닥100 17.3배와 S&P 500 17.1배입니다. 11월 관측일은 미확인입니다. 두 가정을 따로 적용하며 S&P 500 신호를 추가하지 않습니다.');
  el(box,'small','각 주간 조합의 평균 추정 지수입니다. 목표금리 영향 중립 → 모델 변동 방향에 반대되는 조건 순입니다. 금리 결정을 예측하지 않습니다.');
  for(const variant of alternatives){
   el(box,'p',variant.name);
   for(const r of variant.indices)for(const h of r.horizons)
    el(box,'small',r.symbol+' +'+h.session+'거래일 · '+fmt(h.neutral)+' → '+fmt(h.adverse));
  }
 }
 const split=fold(panel,'제안 v139 · 목표금리 효력일 기록별 비교');
 el(split,'small','최근 28일 내 효력일 기록으로 주를 구분합니다. 부분 복원된 기록이므로 기록 없음은 동결을 뜻하지 않습니다. 목표금리 방향은 추론하지 않습니다.');
 for(const {symbol,horizons} of study.indices){
  for(const h of horizons){
   el(split,'p',symbol+' · +'+h.session+'거래일');
   for(const row of h.sets.slice(1))el(split,'small','기록 '+(row.flag?'있음':'없음')+' '+row.n+'주 · 평균 '+fmt(row.mean)+' · 범위 '+fmt(row.low)+' ~ '+fmt(row.high));
   el(split,'small','양방향 가정의 범위 폭 기여 · 목표금리 '+h.policy.toFixed(3)+'pt · 선행 P/E '+h.pe.toFixed(3)+'pt');
  }
 }
}

// Recompute with the same slots, week frequencies and denominator. No
// substitute quote is introduced, including for the undated B573 editions.
export function neutralWeekly(weekly,session,risk,applied,choices,ids){
 if(!ids.length||new Set(ids).size!==ids.length||
    !ids.every(id=>risk.signals.some(s=>s.id===id)))return null;
 const signals=risk.signals.map(s=>ids.includes(s.id)?{...s,sign:0}:s);
 const pair=risk.results.map(({symbol,date,base,path})=>{
  const ledger=session.find(s=>s.symbol===symbol);
  return jointStudy(ledger,{symbol,date,base,path},signals,applied,choices);
 });
 return weeklyScenarios(weekly,pair);
}

function personalPanel(parent,original,weekly,session,risk,applied,choices){
 const box=fold(parent,'제안 v148 · 개인 비교 신호별 영향');
 el(box,'small','선택한 신호만 중립으로 두고 같은 주와 같은 축별 비중을 적용합니다. 목표금리와 나스닥100 선행 배수는 중립입니다. B573 참고 배수는 기존 값을 대체하지 않습니다.');
 const names=Object.fromEntries(trackerDefinitions.map(r=>[r.id,r.label]));
 const modes=new Map([
  ['pair',{label:'S&P 500·SOX 선행 배수 함께',ids:['sp500_forward_pe','sox_forward_pe']}],
  ...risk.signals.map(s=>[s.id,{label:names[s.id],ids:[s.id]}])
 ]);
 const picker=select(box,'중립으로 둘 개인 신호',Object.fromEntries([...modes].map(([k,v])=>[k,v.label])));
 const out=el(box,'div');
 function draw(){
  out.replaceChildren();
  const {ids}=modes.get(picker.value);
  const muted=neutralWeekly(weekly,session,risk,applied,choices,ids);
  if(!muted||muted.n!==original.n)return el(out,'p','공통 주와 입력 구성 확인 필요');
  for(const s of risk.signals.filter(s=>ids.includes(s.id))){
   el(out,'p',names[s.id]+' · '+s.source+' · '+s.date+' · '+s.classification);
  }
  for(const r of original.indices){
   const other=muted.indices.find(t=>t.symbol===r.symbol);
   el(out,'p',r.symbol+' · 주간 평균 추정 지수 · 기존 → 중립');
   for(const [i,h] of r.horizons.entries()){
    const before=h.sets[0].mean,after=other.horizons[i].sets[0].mean;
    el(out,'small','+'+h.session+'거래일 · '+fmt(before)+' → '+fmt(after)+' · 차이 '+(after-before).toFixed(3)+'pt');
   }
  }
  const compare=fold(out,'제안 v149 · 중립 적용 전후 상대 우위');
  el(compare,'small','나스닥100 수익률이 S&P 500보다 큰 주의 수와 두 지수 수익률 차이의 중앙값입니다. 같은 '+original.n+'주를 사용했습니다.');
  for(const [i,h] of original.spreads.entries()){
   const before=h.variants[0],after=muted.spreads[i].variants[0];
   el(compare,'p','+'+h.session+'거래일 · '+before.ndx+'주 → '+after.ndx+'주 · '+before.median.toFixed(4)+' → '+after.median.toFixed(4)+'%p');
  }
 }
 picker.onchange=draw;
 box.ontoggle=()=>{if(box.open)draw();else out.replaceChildren();};
}

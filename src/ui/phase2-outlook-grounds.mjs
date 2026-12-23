import {researchIndexLabel} from './phase2-research-display.mjs';
import {reviewRegimeHistory} from '../analysis/phase2-regime-review.mjs';
import {adjacentOutlooks,endpointRatio} from '../analysis/phase2-outlook-intervals.mjs';
import {LONG_HORIZONS} from '../analysis/phase2-long-scenarios.mjs';

let selected=null,refresh=null;
export function selectOutlookSource(source){
 selected=source;
 refresh?.();
}

// A declared source name is not an independently verified publisher.
function recentEvidence(groups,previous){
 if(!previous)return null;
 const cutoff=Date.parse(previous.asOf);
 const result={since:previous.asOf,reused:0,alreadyAvailable:0,splitAvailability:0,
  eligible:0,sourceNames:0,grounds:0,conflict:null};
 const directions=new Set();
 for(const group of groups){
  let included=false;
  for(const release of group.releases){
   if(release.previousUse){result.reused++;continue;}
   const later=release.grounds.filter(g=>Date.parse(g.availableAt)>cutoff);
   if(!later.length){result.alreadyAvailable++;continue;}
   // Never select just the favorable part of a shared release.
   if(later.length!==release.grounds.length){result.splitAvailability++;continue;}
   result.eligible++;
   result.grounds+=later.length;
   included=true;
   for(const g of later)directions.add(g.direction);
  }
  if(included)result.sourceNames++;
 }
 if(result.eligible)result.conflict=directions.has('mixed')||
  (directions.has('improving')&&directions.has('worsening'));
 return result;
}

function auditReleases(review){
 const key=e=>JSON.stringify([e.source,Date.parse(e.publishedAt)]);
 const seen=new Map(),byGround=new Map();
 for(const r of review.records.slice(0,-1)){
  for(const e of r.evidence){
   const id=key(e);
   seen.set(id,r.asOf);
   if(!byGround.has(id))byGround.set(id,new Map());
   byGround.get(id).set(e.ground,{at:r.asOf,direction:e.direction,availableAt:e.availableAt});
  }
 }
 const sources=new Map();
 for(const {label,record:e} of review.evidence){
  if(!e)continue;
  if(!sources.has(e.source))sources.set(e.source,new Map());
  const releases=sources.get(e.source),id=key(e);
  if(!releases.has(id))releases.set(id,{
   publishedAt:e.publishedAt,previousUse:seen.get(id)??null,grounds:[]
  });
  const previous=byGround.get(id)?.get(e.ground)??null;
  const state=previous?(previous.direction===e.direction?'retained':'reinterpreted'):
   seen.has(id)?'added-ground':'first';
  const availabilityChanged=previous!==null&&Date.parse(previous.availableAt)!==Date.parse(e.availableAt);
  releases.get(id).grounds.push({label,direction:e.direction,availableAt:e.availableAt,
   state,previous,availabilityChanged});
 }
 const groups=Array.from(sources,([source,byTime])=>({source,
  releases:[...byTime.values()].sort((a,b)=>Date.parse(a.publishedAt)-Date.parse(b.publishedAt))
 }));
 return {groups,recent:recentEvidence(groups,review.previous),reused:groups.reduce((n,g)=>n+g.releases.filter(x=>x.previousUse!==null).length,0),
  independentSourcesVerified:false,observationDateVerified:false};
}

export function outlookGrounds({baseDate,ticker,months},source){
 if(!LONG_HORIZONS.includes(months))throw Error('전망기간 오류');
 const long=months>=24;
 // The date input has no time. Include only records available by the beginning of the Korean date.
 const asOf=new Date(baseDate+'T00:00:00+09:00').toISOString();
 const result={asOf,long,assessment:null};
 if(!source||source.ticker!==ticker)return result;
 const r=reviewRegimeHistory(source.records,{ticker,methodVersion:source.methodVersion,asOf});
 if(!r.latest)return result;
 const order=long?['earnings','economy','credit','liquidity','valuation','institution','technical','flows']:r.evidence.map(g=>g.id);
 result.assessment={at:r.latest.asOf,method:r.methodVersion,score:r.riskScore,change:r.riskChange,conflict:r.conflict,identity:r.evidenceIdentity,audit:auditReleases(r),
  evidence:order.map(id=>r.evidence.find(g=>g.id===id))};
 return result;
}

// Keep cumulative index assumptions distinct from realised or issued forecasts.
export function horizonGroundsSummary(scenario,notes,source){
 const {assessment,long}=outlookGrounds(scenario,source);
 const rows=scenario.rows.map(x=>x.indexReturnPct);
 const backed=assessment?.evidence.filter(g=>g.record).map(g=>g.label)??[];
 const evidenceLabels=assessment?.evidence.map(g=>({label:g.label,direction:g.record?.direction??null}))??[];
 const gap=Number.isFinite(rows[0])&&Number.isFinite(rows[2])?rows[0]-rows[2]:null;
 return {ticker:scenario.ticker,baseDate:scenario.baseDate,indexLevel:scenario.indexLevel,target:scenario.targetDate,targetDate:scenario.targetDate,months:scenario.months,long,rows,gap,notes:notes.map(x=>x.trim()),
  score:assessment?.score??null,at:assessment?.at??null,method:assessment?.method??null,
  audit:assessment?.audit??null,conflict:assessment?.conflict??false,backed,evidenceLabels,publicationCount:assessment?.identity.uniqueDeclaredPublicationCount??null,modelEligible:false};
}

export function mountOutlookGrounds(){
 const get=id=>document.getElementById(id);
 function add(root,tag,text=''){
  const el=document.createElement(tag);el.textContent=text;root.append(el);return el;
 }
 const detail=document.createElement('details');
 detail.id='lsGrounds';
 get('lsOutput').before(detail);
 const title=add(detail,'summary');
 const controls=add(detail,'div');controls.className='wave-controls';
 const notes=Array.from({length:3},()=>{
  const label=add(controls,'label'),caption=add(label,'span'),field=add(label,'textarea');
  field.maxLength=400;field.rows=2;
  field.addEventListener('input',()=>report.replaceChildren());
  return {caption,field};
 });
 const context=add(detail,'div');
 const report=add(detail,'div');report.id='lsGroundsReport';
 const directions={worsening:'악화',improving:'개선',unchanged:'보합',mixed:'상충'};
 function refreshContext(){
  context.replaceChildren();report.replaceChildren();
  const baseDate=get('lsDate').value,ticker=get('lsTicker').value,months=Number(get('lsHorizon').value);
  title.textContent=months>=24?'장기 산업구조·투자환경 가정':'중기 위험 근거·핵심 판단';
  const prompts=months>=24?['산업구조 변화 가정','장기 투자환경 가정','가정이 깨지는 조건']:['위험수준과 근거','핵심 판단','전망 재검토 조건'];
  notes.forEach((n,i)=>n.caption.textContent=prompts[i]);
  if(!baseDate||baseDate<'2000-01-01'){add(context,'p','분석 기준일을 선택하세요.');return;}
  const {assessment:a}=outlookGrounds({baseDate,ticker,months},selected);
  add(context,'p',researchIndexLabel(ticker)+' · '+baseDate+' 한국시간 0시까지의 입력 기록만 반영합니다. 메모는 작성자의 가정이며 당시 발행 자료로 인정하지 않습니다.');
  if(!a){add(context,'p','해당 시점의 국면 자료 미연결 · 위험수준 미확인');return;}
  add(context,'p','입력 판단 '+a.at+' · 방법 '+a.method+' · 위험점수 '+(a.score??'미확인')+' · 이전 대비 '+(a.change===null?'미확인':a.change.toFixed(2))+(a.conflict?' · 근거 상충':''));
  add(context,'p','입력 출처명 '+a.audit.groups.length+'개 · 발표 조합 '+a.identity.uniqueDeclaredPublicationCount+'개 · 이전 판단에서 재사용 '+a.audit.reused+'개 · 독립성 미확인');
  add(context,'p','발표와 이용 가능 시각은 입력값입니다. 지표 관측일은 이 기록에 없습니다.');
  for(const {label,record} of a.evidence){
   add(context,'p',label+' · '+(record?[directions[record.direction],record.source,'발표 '+record.publishedAt,'이용 가능 '+record.availableAt,record.note].join(' · '):'미확인'));
  }
 }
 const matrix=add(detail,'div');matrix.id='lsGroundsMatrix';
 const saved=new Map();
 function drawMatrix(){
  matrix.replaceChildren();
  if(!saved.size)return;
  add(matrix,'h4',get('lsTicker').value+' · '+get('lsDate').value+' 기준 기간별 판단 비교');
  add(matrix,'p','이 화면에서 계산한 누적 등락률 가정입니다. 위험점수는 기준일의 입력 판단이며 목표일 위험 예측이 아닙니다. 낙관과 비관의 차이는 %p로 표시합니다.');
  for(const long of [false,true]){
   const terms=LONG_HORIZONS.filter(m=>(m>=24)===long);
   if(!terms.some(m=>saved.has(m)))continue;
   add(matrix,'h5',long?'장기 산업구조와 투자환경':'중기 위험과 판단');
   const wrap=add(matrix,'div');wrap.className='wave-scroll';
   const table=add(wrap,'table'),head=add(add(table,'thead'),'tr');
   for(const v of ['기간','목표일','낙관 %','기준 %','비관 %','차이 %p','기준일 위험점수','연결 근거',...(long?['산업구조','장기 환경']:['위험 근거','핵심 판단']),'재검토 조건'])add(head,'th',v);
   const body=add(table,'tbody');
   for(const m of terms){
    const r=saved.get(m);
    if(!r)continue;
    const tr=add(body,'tr');tr.dataset.months=String(m);
    const score=(r.score??'미확인')+(r.conflict?' · 근거 상충':'');
    const numeric=x=>x===null?'미입력':x.toLocaleString('ko-KR',{maximumFractionDigits:3});
    for(const v of [m+'개월',r.targetDate,...r.rows.map(numeric),numeric(r.gap),score,
      r.at?[r.at,r.method,r.backed.join(' · ')||'세부 근거 없음'].join(' · '):'미연결',...r.notes.map(v=>v||'미입력')])add(tr,'td',v);
   }
  }
  // All horizons share the same ticker, date and selected input. List that evidence once.
  const first=saved.values().next().value;
  if(first.at){
   const audit=add(matrix,'details');
   audit.id='lsGroundsAudit';
   add(audit,'summary','공통 기준일 근거 · 입력 '+first.backed.length+'/8개 · 출처와 발표시각 조합 '+first.publicationCount+'개'+(first.conflict?' · 근거 상충':''));
   add(audit,'p','출처와 발표시각이 같은 근거는 한 조합으로 셉니다. 서로 다른 조합도 독립 자료임을 보장하지 않습니다.');
   add(audit,'p','입력 출처명 '+first.audit.groups.length+'개 · 이전 판단에서 재사용 '+first.audit.reused+'개. 출처명은 입력 표기 그대로 구분합니다. 첫 등장은 신규 발표를 뜻하지 않습니다.');
   const recent=first.audit.recent;
   if(!recent)add(audit,'p','직전 판단이 없어 새로 이용 가능해진 근거를 비교할 수 없습니다.');
   else {
    const conflictText=v=>v===null?'비교할 근거 없음':v?'상충으로 불확실':'상충 미관측';
    add(audit,'p','직전 판단 '+recent.since+' 이후 처음 이용 가능해진 입력 · 발표 조합 '+recent.eligible+'개 · 출처명 '+recent.sourceNames+'개 · 근거 '+recent.grounds+'/8개');
    add(audit,'p','전체 근거는 '+conflictText(first.backed.length?first.conflict:null)+' · 직전 판단 이후 근거는 '+conflictText(recent.conflict));
    add(audit,'p','제외한 발표 조합 · 재사용 '+recent.reused+'개 · 이전부터 이용 가능 '+recent.alreadyAvailable+'개 · 분야별 이용 가능 시각이 기준 양쪽에 걸침 '+recent.splitAvailability+'개');
    add(audit,'p','입력한 이용 가능 시각으로 구분했습니다. 상충이 관측되지 않아도 신뢰도가 높다는 뜻은 아닙니다.');
   }
   for(const group of first.audit.groups){
    const box=add(audit,'details');
    box.style.overflowWrap='anywhere';
    add(box,'summary',group.source+' · 발표 조합 '+group.releases.length+'개');
    for(const item of group.releases){
     const status=item.previousUse?'마지막 사용 판단 '+item.previousUse:'선택한 이력에서 첫 등장';
     add(box,'p','발표 '+item.publishedAt+' · '+status);
     for(const g of item.grounds){
      add(box,'p',g.label+' · '+directions[g.direction]+' · 이용 가능 '+g.availableAt);
      if(g.state==='added-ground')add(box,'p','이 발표를 해당 분야에 처음 사용했습니다.');
      if(g.previous){
       const change=g.state==='retained'?'해석 방향 유지':'해석 방향 변경';
       add(box,'p',change+' · 같은 분야의 이전 판단 '+g.previous.at+' · '+directions[g.previous.direction]+' → '+directions[g.direction]);
       if(g.availabilityChanged)add(box,'p','이용 가능 시각이 이전 입력과 다릅니다. 이전 값 '+g.previous.availableAt+' · 같은 발표로 집계합니다.');
      }
     }
    }
   }
   for(const direction of ['worsening','improving','mixed','unchanged',null]){
    const labels=first.evidenceLabels.filter(x=>x.direction===direction).map(x=>x.label);
    if(labels.length)add(audit,'p',(directions[direction]??'미확인')+' · '+labels.join(', '));
   }
  }
  const pairs=adjacentOutlooks(saved);
  if(!pairs.length)return;
  const section=add(matrix,'details');section.id='lsIndexIntervals';
  add(section,'summary','인접 목표일 사이의 지수 변화와 판단 근거');
  add(section,'p','같은 이름의 가정에서 두 목표일의 지수 수준을 비교합니다. 각각의 누적 등락률을 기준일 100으로 환산합니다. 연속 경로나 실현 수익률을 예측하지 않습니다.');
  for(const {from,to} of pairs){
   const block=add(section,'article');block.dataset.interval=from.months+'-'+to.months;
   add(block,'h5',from.targetDate+' → '+to.targetDate+' · '+from.months+'~'+to.months+'개월');
   for(const [i,label] of ['낙관','기준','비관'].entries()){
    const level=x=>x===null?null:100+x;
    const r=endpointRatio(level(from.rows[i]),level(to.rows[i]));
    add(block,'p',label+' · '+(r.pct===null?(r.status==='missing'?'가정 미입력':'앞 목표일 수준이 0이라 비교 불가'):r.pct.toLocaleString('ko-KR',{maximumFractionDigits:3})+'%'));
   }
   for(const x of [from,to]){
    add(block,'p',x.months+'개월 · '+(x.long?'산업구조':'위험 근거')+' · '+(x.notes[0]||'미입력')+' · '+(x.long?'투자환경':'핵심 판단')+' · '+(x.notes[1]||'미입력'));
    add(block,'p','재검토 조건 · '+(x.notes[2]||'미입력'));
   }
  }
 }
 function invalidateTerm(){
  report.replaceChildren();
  if(saved.delete(Number(get('lsHorizon').value)))drawMatrix();
 }
 function clearMatrix(){saved.clear();matrix.replaceChildren();}
 for(const n of notes)n.field.addEventListener('input',invalidateTerm);
 for(const key of ['optimistic','base','pessimistic']){
  for(const event of ['input','change'])get('ls-'+key+'-index').addEventListener(event,invalidateTerm);
 }
 for(const id of ['lsDate','lsTicker','lsLevel'])for(const event of ['input','change'])get(id).addEventListener(event,clearMatrix);
 get('lsClear').addEventListener('click',clearMatrix);
 refresh=()=>{clearMatrix();refreshContext();};
 function reset(){
  for(const n of notes)n.field.value='';
  refreshContext();
 }
 for(const id of ['lsTicker','lsDate','lsHorizon']){
  for(const event of ['input','change'])get(id).addEventListener(event,reset);
 }
 get('lsClear').addEventListener('click',reset);
 reset();
 return {
  clear:()=>report.replaceChildren(),
  show:r=>{
   saved.set(r.months,horizonGroundsSummary(r,notes.map(n=>n.field.value),selected));
   drawMatrix();
   report.replaceChildren();
   add(report,'h4',researchIndexLabel(r.ticker)+' · '+r.months+'개월 · '+r.targetDate+' 목표일 가정');
   for(const n of notes)add(report,'p',n.caption.textContent+' · '+(n.field.value.trim()||'미입력'));
   const names={optimistic:'낙관',base:'기준',pessimistic:'비관'};
   for(const row of r.rows)add(report,'p',names[row.scenario]+' · 지수 '+(row.indexReturnPct===null?'미입력':row.indexReturnPct+'%')+' · 위험자산 '+(row.assetReturnPct===null?'미입력':row.assetReturnPct+'%'));
   add(report,'p','입력 가정을 정리한 자료입니다. 위험점수로 수익률이나 발생 확률을 산출하지 않습니다.');
  }
 };
}

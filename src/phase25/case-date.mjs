import {caseGaps,gapRows,partialGap,missingMonthGaps} from './case-gaps.mjs';
// Historical read-only view. Reuse the v3 observation dates and the reference
// ledger. Never fill a missing observation from the current indicator card.
import {indexObservations,observationRows,caseUseGrid,caseUseRows,usePeriods,pairLabels} from './case-observations.mjs';
import {publicationFields,timingReason,pendingTiming,addTimingReview,timingReviewRows} from './timing-review.mjs';
import {el,select,fold} from './ui.mjs';
import {caseReports,caseTiming,mixedTiming,observationTiming,caseDifference,pairTiming,reviewColumns} from './case-reports.mjs';
import {referenceCase} from './case-coverage.mjs';
import {evidenceText,relatedEvidence,caseSupplements,heldEvidenceType,evidenceTiming,indexEvidence,indexedEvidenceRows,parallelEvidence,filterEvidence} from './case-supplements.mjs';
import {reportedClose,matchesInputSeries,inputPairSource} from './public-inputs.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {quoteBreak} from './public-breaks.mjs';

export const directionLabels={same:'같은 방향',opposite:'반대 방향',flat:'보합 포함',
 short:'관측 쌍 부족',stale:'허용 간격 초과',break:'출처·기준 또는 시계열 단절'};

export function directionReason(input,end,status){
 const h=input.shortHistory;
 if(status==='short'&&validDay(end)&&validDay(h?.first)&&Array.isArray(h.ends)&&h.ends.includes(end)){
  return end<h.first?'게시 이력 시작 전':'관측 1건 · 직전값 없음';
 }
 return directionLabels[status]??'관측값 확인 필요';
}

export function directReader(input,item){
 const series=new Map();
 if(item?.id===input.id&&!item.private&&item.unit===input.unit){
  for(const p of item.rows??[]){
   if(input.id==='usdkrw'&&p.source!=='Federal Reserve H.10 DEXKOUS')continue;
   series.set(p.date,series.has(p.date)?null:p);
  }
 }
 return ({end,from,to,status})=>{
  if(!from||!to||from>=to||to>end)return;
  const a=series.get(from),b=series.get(to);
  if(![a,b].every(p=>p&&Number.isFinite(p.value)&&reportedClose(p)&&matchesInputSeries(input.id,p))||quoteBreak(a,b))return;
  if([a,b].some(p=>(p.source||item.binding?.source)!==input.source))return;
  const sign=Math.sign(input.fields?.[0]-input.previousValue);
  if(!Number.isFinite(sign)||input.signs?.[0]!==sign)return;
  const vote=sign*Math.sign(b.value-a.value);
  const direction=vote>0?'same':vote<0?'opposite':'flat';
  if(status!==direction)return;
  return {from,to,fromValue:a.value,toValue:b.value,unit:input.unit,direction};
 };
}

const heldLabels={evidence:'별도 수치',documents:'문서 위치만',unmatched:'별도 근거 없음'};

// Index each stored series once per view, including multi-date exports.
function sessionReader(row,asOf,item){
 const {input,route:{id},reference,sessionEvidence:e,separateHistory:h}=row;
 if(input){
  const receipt=inputPairSource(input,asOf);
  const read=directReader(input,item);
  return ({end})=>{
   const event=input.caseDirections?.find(p=>p.end===end);
   const pair=event&&receipt&&read(event);
   const offset=input.sessionOffsets?.find(p=>p.end===end);
   return {...pair,unit:input.unit,source:input.source,file:receipt?.file,ticker:receipt?.ticker,kind:'보고',fromUrl:receipt?.url,toUrl:receipt?.url,
    role:pair?'v3 비교':'v3 제외',reason:pair?'':event&&!event.from?directionReason(input,end,event.status):'관측값 확인 필요',
    timing:pair?directionLabels[event.status]+(offset?' · 지수와 관측일 다름':''):'',direct:true};
  };
 }
 const reports=!e&&!h?caseReports({id,reference},asOf):null;
 return session=>{
  const {end}=session;
  const r=referenceCase(id,session,e,h,reports);
  const extra=caseSupplements(id,session,asOf);
  const points=relatedEvidence(r,extra,end);

  return {...r,role:r.reason?'참고 보류':r.status??'참고 대조',
   timing:r.reason?heldLabels[heldEvidenceType(points)]:caseTiming(id,r,end),points,extra};
 };
}

export function sessionRecord(row,session,asOf,item){
 return sessionReader(row,asOf,item)(session);
}

const fmt=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:6});
const value=v=>Number.isFinite(v)?fmt.format(v):v?fmt.format(v.lower)+'~'+fmt.format(v.upper):'';
const signed=v=>(v>0?'+':'')+value(v);
const timingNames={before:'종료일 전',same:'종료일 당일',after:'종료일 이후',unknown:'시점 미확인'};
function render(host,id,r,counts){
 host.replaceChildren();
 host.dataset.role=r.role;
 el(host,'strong',r.role);
 if(r.reason)el(host,'div',r.reason).className='route-hold';
 else{
  el(host,'div',[value(r.fromValue),value(r.toValue)].filter(Boolean).join(' → ')+' '+r.unit).className='case-numbers';
  const delta=caseDifference(id,r);
  if(delta)el(host,'div','증감 '+(delta.upper==null?signed(delta.value):'하한 '+signed(delta.value)+' · 상한 '+signed(delta.upper))+' '+delta.unit);
  el(host,'div',[r.from,r.to].filter(Boolean).join(' → '));
 }
 el(host,'div',r.timing);
 if(r.checks)el(host,'div',r.checks).className='case-support';
 if(!r.reason&&Object.values(counts).some(Boolean)){
  const summary=Object.entries(counts).filter(([,n])=>n).map(([key,n])=>timingNames[key]+' '+n+'건').join(' · ');
  el(host,'div','별도 수치(모델 제외) · '+summary).className='case-support';
 }
 if(r.reason&&r.points?.length){
  const samples=r.points.filter(p=>p.value!=null);
  const panel=el(host,'div');
  panel.className='case-support';
  // Never choose a winner between multiple reports or different bases.
  if(r.conflicts?.length){
   for(const p of samples.filter(p=>r.conflicts.some(c=>c.date===p.date))){
    el(panel,'span',p.date+' 종료 · '+p.published+' '+p.metric);
    el(panel,'b',(p.approximate?'약 ':'')+value(p.value)+' '+p.unit);
   }
   el(panel,'span','미국 주식형 펀드 순유입 · 모델 제외');
  }else if(r.alternateSession){
   const a=r.alternateSession;
   const change=caseDifference(id,a);
   el(panel,'span','별도 기간 · '+a.from+' → '+a.to);
   el(panel,'b',value(a.fromValue)+' → '+value(a.toValue)+' '+a.unit);
   if(change)el(panel,'span','기간 증감 '+signed(change.value)+' '+change.unit);
   el(panel,'span',a.note);
  }else if(samples.length===1){
   const [p]=samples;
   el(panel,'span',p.metric+' · 모델 제외');
   el(panel,'b',[value(p.value),p.unit].filter(Boolean).join(' '));
   el(panel,'span',[p.date,p.kind,p.timing].filter(Boolean).join(' · '));
  }else if(samples.length){
   el(panel,'span','수치 '+samples.length+'건 · 모델 제외');
   el(panel,'span',Object.entries(counts).filter(([,n])=>n).map(([k,n])=>timingNames[k]+' '+n+'건').join(' · '));
   if(counts.same)el(panel,'span','당일 마감 전 공개 여부 미확인');
  }else el(panel,'span','문서 '+r.points.length+'건 · 수치 미확인');
 }
 if(!r.reason)el(host,'div',[r.kind,r.source].filter(Boolean).join(' · '));
}

export function publicCsv(data,numeric=false){
 const escape=v=>{
  if(numeric&&Number.isFinite(v))return String(v);
  const s=String(v??'');
  return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
 };
 return '\uFEFF'+data.map(row=>row.map(escape).join(',')).join('\r\n')+'\r\n';
}

// Export only the visible public observations. Separate evidence cannot
// substitute for an unavailable pair, even when it contains a numeric value.
function comparisonRows(symbol,asOf,session,entries){
 const data=[['지수','전망 기준일','사례 시작일','사례 종료일','지표 ID','지표','활용','관측 A','값 A','관측 B','값 B','단위',
  '보고·추정','출처','원문 A','발표·보도일 A','원문 B','발표·보도일 B','상한 원문','보류 사유','당시 공개 구분','대조 결과',
  '증감 또는 하한 증감','상한 증감','증감 단위','인용판 A','인용판 B','종목 코드','별도 참고 근거(계산 제외)','출처 확인일','확인 대상','자료 제약','확인 경로','거래일별 대조 기록(수치 아님)','관측 A 공개 시점','관측 B 공개 시점',
  ...Object.values(timingNames).map(label=>'별도 수치 · '+label+'(건)'),'문서 위치만(건)','판본 설명 A','판본 설명 B','확인된 최초 발표일 A','확인된 최초 발표일 B',
  '별도 기간 시작','별도 기간 종료','별도 보고값 A','별도 보고값 B','별도 기간 증감(모델 제외)','별도 증감 단위','별도 원문 A','별도 원문 B','별도 기간 제약']];
 const raw=v=>Number.isFinite(v)?v:v==null?'':v.lower+'~'+v.upper;
 for(const {id,label,record:r} of entries){
  const delta=caseDifference(id,r);
  const counts=evidenceTiming(r.points,session.end);
  const evidence=evidenceText(r.points);
  const alt=r.alternateSession,change=alt&&caseDifference(id,alt);
  data.push([symbol,asOf,session.start,session.end,id,label,r.role,
   r.from,r.reason?'':raw(r.fromValue),r.to,r.reason?'':raw(r.toValue),r.unit,r.kind,r.source,
   r.fromUrl,validDay(r.fromEdition)?r.fromEdition:null,r.toUrl,validDay(r.toEdition)?r.toEdition:null,r.upperUrl,r.reason,
   caseTiming(id,r.direct?{...r,status:r.role}:r,session.end),r.timing,delta?.value,delta?.upper,delta?.unit,
   r.fromVintage,r.toVintage,r.ticker,evidence,...(r.reason?reviewColumns(id):['','','','']),r.checks,
   ...['from','to'].map(side=>observationTiming(id,r,session.end,side)?.label),
   ...Object.keys(timingNames).map(k=>counts[k]),r.points?.filter(p=>p.value===null).length??0,
   validDay(r.fromEdition)?null:r.fromEdition,validDay(r.toEdition)?null:r.toEdition,r.fromFirst,r.toFirst,
   alt?.from,alt?.to,alt?.fromValue,alt?.toValue,change?.value,change?.unit,alt?.fromUrl,alt?.toUrl,alt?.note]);
 }
 return data;
}

export function selectedCaseCsv(symbol,asOf,session,entries){
 return publicCsv(comparisonRows(symbol,asOf,session,entries),true);
}

// Freeze the visible indicator IDs, not the selected day's values or roles.
export function historyCsv(symbol,asOf,sessions,readers){
 const data=[];
 for(const session of sessions){
  const entries=readers.map(({id,label,read})=>({id,label,record:read(session)}));
  const rows=comparisonRows(symbol,asOf,session,entries);
  data.push(...(data.length?rows.slice(1):rows));
 }
 return publicCsv(data,true);
}

export function historyIndex(symbol,asOf,sessions,readers){
 const unique=new Map();
 for(const session of sessions)for(const reader of readers){
  for(const point of reader.read(session).points??[]){
   indexEvidence(unique,symbol,asOf,session.end,reader,point);
  }
 }
 return unique;
}

export function historyEvidence(symbol,asOf,sessions,readers){
 return indexedEvidenceRows(historyIndex(symbol,asOf,sessions,readers),[symbol]);
}

// Keep every citation's own end date. The current date filter only determines
// which indicators are visible, never when a report was available.
function evidenceBrowser(parent,openCase,review=false,exportPair){
 const chooser=select(parent,'근거 지표',{});
 const parallel=review?null:select(parent,'같은 기준일 대조',{});
 const summary=el(parent,'div');
 summary.className='case-parallel-summary';
 const savePair=exportPair?el(parent,'button','선택 대조 CSV'):null;
 if(savePair)savePair.type='button';
 const list=el(parent,'ul');
 list.className='case-evidence case-library';
 function update(index){
  const groups=new Map();
  for(const entry of index.values()){
   if(!groups.has(entry.id))groups.set(entry.id,[]);
   groups.get(entry.id).push(entry);
  }
  const pairs=review?new Map():parallelEvidence(index);
  if(parallel){
   const selected=parallel.value;
   parallel.replaceChildren();
   parallel.parentElement.hidden=!pairs.size;
   el(parallel,'option','지표별 보기').value='';
   for(const [key,{items,conflict}] of [...pairs].sort(([,a],[,b])=>b.items[0].point.date.localeCompare(a.items[0].point.date))){
    const first=items[0];
    el(parallel,'option',first.point.date+' · '+first.label+(conflict?' · 불일치':'')).value=key;
   }
   if(pairs.has(selected))parallel.value=selected;
  }
  const previous=chooser.value;
  chooser.replaceChildren();
  chooser.parentElement.hidden=!groups.size;
  for(const [id,items] of groups){
   el(chooser,'option',items[0].label+' · '+items.length+'건').value=id;
  }
  if(groups.has(previous))chooser.value=previous;
  chooser.onchange=()=>{
   list.replaceChildren();
   list.scrollTop=0;
   const group=pairs.get(parallel?.value);
   chooser.parentElement.hidden=!!group||!groups.size;
   const fund=group?.items[0].id==='institutional_buying';
   summary.textContent=group?(fund?'미국 주식형 펀드 순유입 · 기관 실거래와 구분 · ':'')+group.label+' · '+group.items.length+'건 · 모델 제외':'';
   if(savePair){
    savePair.hidden=!group;
    savePair.onclick=group?()=>exportPair(group.items):null;
   }
   summary.classList.toggle('route-hold',!!group?.conflict);
   const items=group?.items??groups.get(chooser.value)??[];
   for(const {point:p,uses,id} of items.sort((a,b)=>b.point.date.localeCompare(a.point.date))){
    const cell=el(list,'li');
    if(p.metric)el(cell,'span',p.metric);
    const scopes=new Set([...uses.values()].map(u=>u.scope).filter(Boolean));
    el(cell,'b',p.value==null?'문서 위치만 확인':(p.approximate?'약 ':'')+value(p.value)+' '+p.unit);
    el(cell,'span',p.date+' 기준 · '+p.kind);
    if(group&&p.published)el(cell,'span',(validDay(p.published)?'발표·보도일 ':'판본 ')+p.published);
    if(group&&p.comparison)el(cell,'strong',p.comparison).className='case-numbers';
    if(review)for(const scope of scopes)el(cell,'span',scope).className='route-hold';
    if(!group&&[...uses.values()].some(use=>use.conflict)){
     cell.classList.add('case-unconfirmed');
     el(cell,'span',p.published+' 보도 · 수치 불일치로 증감 제외').className='route-hold';
    }
    for(const use of uses.values()){
     const jump=el(cell,'button',use.end+' 사례 · '+use.timing);
     jump.type='button';
     jump.onclick=()=>openCase(id,use.end,jump);
    }
    const source=fold(cell,'출처·발표일');
    if(review)for(const use of uses.values())if(use.hold)el(source,'div',use.end+' 비교 보류 사유 · '+use.hold);
    if(p.url?.startsWith('https://')){
     const link=el(source,'a',p.source+' ↗');
     link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';
    }else el(source,'span',p.source);
    if(!group||!p.published)el(source,'div',p.published?(validDay(p.published)?'발표·보도 ':'판본 ')+p.published:'발표일 미확인');
    if(p.upperUrl?.startsWith('https://')){
     const upper=el(source,'a','상한 원문 ↗');
     upper.href=p.upperUrl;upper.target='_blank';upper.rel='noopener noreferrer';
    }
    if(p.vintage)el(source,'div','인용판 '+p.vintage);
    if(p.note)el(source,'div',p.note);
    if(p.first)el(source,'div','최초 발표 '+p.first);
    if(!review)for(const scope of scopes)el(source,'div',scope);
   }
  };
  if(parallel)parallel.onchange=chooser.onchange;
  chooser.onchange();
 }
 return update;
}

// One row per related observation, separate from the primary comparison.
export function evidenceCsv(symbol,asOf,session,entries){
 const data=[['지수','전망 기준일','사례 시작일','사례 종료일','지표 ID','지표','기본 비교','보류 사유','별도 근거','관측 기준','값 또는 하한','상한','단위','보고·추정','출처','원문','발표·보도일','인용판','공개 시점','비교 범위','모델 반영']];
 for(const {id,label,record} of entries){
  for(const p of record.points??[]){
   const numeric=Number.isFinite(p.value);
   data.push([symbol,asOf,session.start,session.end,id,label,record.role,record.reason,p.metric,p.date,
    numeric?p.value:p.value?.lower,p.value?.upper,p.unit,p.kind,p.source,p.url,p.published,p.vintage,p.timing,p.scope,'제외']);
  }
 }
 return publicCsv(data,true);
}

// Count primary comparisons only. Extra reports never fill a missing pair.
export function caseTotals(records){
 const totals={direct:0,pair:0,single:0,held:0};
 for(const record of records){
  if(record.reason)totals.held++;
  else if(record.direct)totals.direct++;
  else if(record.status==='참고 단일값')totals.single++;
  else totals.pair++;
 }
 return totals;
}

// Use the original share of each complete case, never a renormalized
// subset. Reference coverage describes the archive, not a model weight.
export function observationShares(reader,sessions){
 if(!sessions.length||new Set(sessions.map(s=>s.end)).size!==sessions.length)return;
 const totals={paired:0,single:0,held:0,before:0,after:0,unknown:0,offset:0};
 const beforeEnds=[];
 let direct;
 for(const s of sessions){
  const pct=s.share?.percent;
  if(!validDay(s.end)||!Number.isFinite(pct)||pct<=0)return;
  const r=reader.read(s);
  direct??=!!r.direct;
  if(direct!==!!r.direct)return;
  if(r.reason){totals.held+=pct;continue;}
  if(r.status==='참고 단일값'){totals.single+=pct;continue;}
  if(!r.from||!r.to||r.fromValue==null||r.toValue==null)return;
  totals.paired+=pct;
  if(direct){
   if(s.prior&&(s.prior!==r.from||s.end!==r.to))totals.offset+=pct;
  }else{
   const key=pairTiming(reader.id,r,s.end)??'unknown';
   totals[key]+=pct;
   if(key==='before')beforeEnds.push(s.end);
  }
 }
 for(const key in totals)if(Math.abs(totals[key]-100)<1e-10)totals[key]=100;
 const {paired,single,held,before,after,unknown,offset}=totals;
 if(Math.abs(paired+single+held-100)>1e-7)return;
 return {paired,single,held,...(direct?{offset}:{before,after,unknown,beforeEnds})};
}

const barGroups={
 all:{direct:'v3 비교',pair:'참고 대조',single:'단일값',held:'제외·보류'},
 timing:{before:'종료일 전 공개',after:'종료일 이후 포함',unknown:'시점 미확인'},
 support:heldLabels,
 direction:{same:'같은 방향',opposite:'반대 방향',flat:'보합 포함',excluded:'v3 비교 제외'}
};

export function dateBreakdown(readers,session){
 const timing={before:0,after:0,unknown:0},support={evidence:0,documents:0,unmatched:0};
 const direction={same:0,opposite:0,flat:0,excluded:0};
 const offsets=[],excluded=[];
 let mixed=0;
 const records=readers.map(({id,read})=>{
  const r=read(session);
  if(r.direct){
   const key=!r.reason&&['same','opposite','flat'].includes(r.direction)?r.direction:'excluded';
   direction[key]++;
   if(key==='excluded')excluded.push(id+' · '+(r.reason||'방향 미확인'));
   else if(session.prior&&(r.from!==session.prior||r.to!==session.end))
    offsets.push(id+' · '+r.from+' → '+r.to);
  }
  if(r.role==='참고 대조'){
   timing[pairTiming(id,r,session.end)??'unknown']++;
   if(mixedTiming(id,r,session.end))mixed++;
  }else if(r.role==='참고 보류')support[heldEvidenceType(r.points)]++;
  return r;
 });
 return {all:caseTotals(records),timing,support,mixed,direction,offsets,excluded};
}

// Partition the existing v3 cases, preserving each share's original
// denominator even when the chart displays a single subset.
export function directionCoverage(data){
 const groups=new Map();
 for(const row of data){
  const {same,opposite,flat,excluded}=row.direction;
  const used=same+opposite+flat;
  const total=used+excluded;
  const key=used+'-'+total+'-'+(row.offsets.length?'offset':'aligned');
  if(!groups.has(key))groups.set(key,{key,label:used+' / '+total+'개 비교'+
   (used?row.offsets.length?' · 관측일 차이':' · 관측일 일치':''),rows:[]});
  groups.get(key).rows.push(row);
 }
 const weighted=data.every(r=>Number.isFinite(r.session.share?.percent));
 return [...groups.values()].sort((a,b)=>b.rows.length-a.rows.length).map(g=>({
  ...g,percent:weighted?g.rows.reduce((sum,r)=>sum+r.session.share.percent,0):null
 }));
}

// Each case uses a pair once. A late second report must not hide a
// same-day first report. Keep the pair classification separate from each side.
export function publicationPairs(readers,sessions){
 const pairs=[];
 for(const session of sessions)for(const {id,label,read} of readers){
  const r=read(session);
  if(r.direct||r.role!=='참고 대조')continue;
  const key=pairTiming(id,r,session.end);
  if(!key)continue;
  const sides=['from','to'].map(side=>{
   const timing=observationTiming(id,r,session.end,side);
   const fields=publicationFields(r,side);
   const reason=['unknown','same'].includes(timing.key)?timingReason(id,timing):undefined;
   const date=r[side],amount=r[side+'Value'];
   const text=[date,value(amount),r.unit].filter(Boolean).join(' ');
   const caption=reason&&timing.key==='unknown'?reason:timing.label;
   return {...timing,...fields,reason,caption,date,amount,text,url:r[side+'Url']};
  });
  pairs.push({id,label,session,r,key,sides});
 }
 return pairs;
}

function publicationPanel(parent,readers,sessions,openCase,symbol,asOf){
 const panel=fold(parent,'참고 대조 · 두 관측값의 공개일 보기');
 panel.className='pair-release';
 panel.ontoggle=()=>{
  if(!panel.open)return;
  panel.ontoggle=null;
  const pairs=publicationPairs(readers,sessions.values());
  const groups=[
   ['same','종료일 당일 포함',p=>p.sides.some(s=>s.key==='same')],
   ['unknown','공개일 미확인 포함',p=>p.sides.some(s=>s.key==='unknown')],
   ['mixed','두 값의 공개 시점 구분 다름',p=>p.sides[0].key!==p.sides[1].key],
   ['prior','모두 종료일 전',p=>p.key==='before'],
   ['after','종료일 이후 포함',p=>p.key==='after'],
   ['all','전체',()=>true]
  ].map(([key,title,test])=>[key,title,pairs.filter(test)]).filter(([, ,items])=>items.length);
  if(!groups.length){el(panel,'p','두 값 대조 사례 없음');return;}
  el(panel,'p','사례별 관측 쌍 기준 · 구분 간 중복 가능 · 당일 보도는 장 마감 전 공개 여부 미확인 · 모델 제외');
  const filter=select(panel,'공개 시점',Object.fromEntries(groups.map(([key,title,items])=>[key,title+' '+items.length+'건'])));
  const series=select(panel,'지표',{all:'전체'});
  const save=el(panel,'button','선택한 관측 쌍 CSV');
  save.type='button';
  const list=el(panel,'div');
  list.className='pair-release-list';
  const matching=()=>groups.find(([key])=>key===filter.value)[2];
  const current=()=>matching().filter(p=>series.value==='all'||p.id===series.value);
  filter.onchange=()=>{
   const counts=new Map();
   for(const {id} of matching())counts.set(id,(counts.get(id)??0)+1);
   const previous=series.value;
   series.replaceChildren();
   el(series,'option','전체 '+matching().length+'건').value='all';
   for(const {id,label} of readers)if(counts.has(id))el(series,'option',label+' '+counts.get(id)+'건').value=id;
   series.value=counts.has(previous)?previous:'all';
   series.onchange();
  };
  series.onchange=()=>{
   save.textContent='선택한 관측 쌍 '+current().length+'건 CSV';
   list.replaceChildren();
   for(const {id,label,session,sides,r} of current()){
    const b=el(list,'button');
    b.type='button';
    el(b,'strong',label+' · '+session.end+' 종료');
    for(const s of sides){
     const side=el(b,'span');
     el(side,'b',s.text);
     el(side,'span',s.caption);
     side.dataset.time=s.key;
    }
    el(b,'span',[r.kind,r.source].filter(Boolean).join(' · '));
    b.onclick=()=>openCase(id,session.end,b);
   }
   list.scrollTop=0;
  };
  save.onclick=()=>{
   const header=['지수','전망 기준일','사례 시작일','사례 종료일','지표 ID','지표','보고·추정','출처','두 값 기준',
    ...['A','B'].flatMap(k=>['관측 기준','값','공개 시점','발표·보도일','인용판','원문'].map(s=>k+' '+s)),'상한 원문','단위',
    ...['A','B'].flatMap(k=>['판본 설명','확인된 최초 발표일','확인 필요 사유'].map(s=>k+' '+s))];
   const rows=current().map(({id,label,session,r,key,sides})=>[symbol,asOf,session.start,session.end,id,label,r.kind,r.source,barGroups.timing[key],
    ...sides.flatMap(s=>[s.date,typeof s.amount==='number'?s.amount:value(s.amount),s.label,s.published,s.vintage,s.url]),r.upperUrl,r.unit,
    ...sides.flatMap(s=>[s.note,s.first,s.reason])]);
   saveCsv(publicCsv([header,...rows],true),'InvestLab-'+symbol+'-'+asOf+'-pairs-'+filter.value+(series.value==='all'?'':'-'+series.value)+'.csv');
  };
  filter.onchange();
 };
 return panel;
}

function dateBars(parent,sessions,readers,picker,showAll,symbol,asOf,openCase){
 const panel=fold(parent,readers.length+'개 지표 · 사례별 대조 현황');
 panel.className='case-bars';
 const tools=el(panel,'div');
 tools.className='case-bar-tools';
 const mode=select(tools,'비교 기준',{all:'전체 지표',timing:'참고 대조 · 공개 시점',support:'참고 보류 · 별도 근거',direction:'v3 직접 입력 · 현재와 과거 방향'});
 const save=el(tools,'button','날짜별 요약 CSV');
 save.type='button';
 const review=el(tools,'button');
 review.type='button';
 let pending;
 review.onclick=()=>saveCsv(publicCsv(timingReviewRows(pending),true),'InvestLab-'+symbol+'-timing-'+asOf+'.csv');
 const pairs=publicationPanel(panel,readers,sessions,openCase,symbol,asOf);
 const lookup=fold(panel,'공개 시점 확인 · 지표별 사유와 원문');
 lookup.className='case-library-wrap timing-review';
 let built=false;
 lookup.ontoggle=()=>{
  if(!lookup.open||!pending||built)return;
  evidenceBrowser(lookup,openCase,true)(pending);
  built=true;
 };
 const context=el(panel,'p');
 context.hidden=true;
 const names=new Map(readers.map(r=>[r.id,r.label]));
 const coverage=el(panel,'div');
 coverage.className='direction-coverage';
 let selected='',visible,groups;
 const legend=el(panel,'div');
 legend.className='case-bar-key';
 const list=el(panel,'div');
 list.className='case-bar-list';
 const buttons=new Map();
 let data;
 function highlight(){
  for(const [end,b] of buttons)b.setAttribute('aria-pressed',String(end===picker.value));
 }
 function draw(){
  if(!panel.open)return;
  data??=[...sessions.values()].map(session=>({...dateBreakdown(readers,session),session}));
  const group=mode.value,labels=barGroups[group];
  groups??=directionCoverage(data);
  coverage.hidden=group!=='direction';
  if(coverage.hidden)selected='';
  visible=groups.find(g=>g.key===selected)?.rows??data;
  save.textContent=selected?'선택 사례 '+visible.length+'건 CSV':'날짜별 요약 CSV';
  if(!coverage.hidden&&!coverage.childElementCount){
   for(const g of groups){
    const b=el(coverage,'button');
    b.type='button';
    b.dataset.group=g.key;
    el(b,'span',g.label);
    el(b,'strong',g.rows.length+'건'+(g.percent===null?'':' · '+g.percent.toFixed(2)+'%'));
    b.onclick=()=>{selected=selected===g.key?'':g.key;draw();};
   }
  }
  for(const b of coverage.children)b.setAttribute('aria-pressed',String(selected===b.dataset.group));
  const role={all:'전체',timing:'참고 대조',support:'참고 보류',direction:'v3 전체'}[group];
  context.hidden=group!=='direction';
  if(!context.hidden){
   const total=data.reduce((a,{direction:d})=>a+d.same+d.opposite+d.flat,0);
   const held=data.reduce((a,{direction:d})=>a+d.excluded,0);
   const shifted=data.filter(r=>r.offsets.length).length;
   context.textContent='전체 사례 · 종가 방향 대조 '+total+' / '+(total+held)+'건 · 제외 '+held+'건은 중립 처리 · 관측일 차이 '+shifted+'개 사례'+
    (data.every(r=>r.session.share)?' · 비중은 v3 사례 가중치이며 적중 확률이 아닙니다.':'')+' 묶음을 다시 누르면 전체로 돌아갑니다. 막대를 누르면 직접 입력을 확인할 수 있습니다.';
  }
  pairs.hidden=review.hidden=group!=='timing';
  if(!review.hidden&&!pending){
   pending=new Map();
   for(const session of sessions.values())for(const reader of readers){
    addTimingReview(pending,symbol,asOf,session.end,reader,reader.read(session));
   }
   review.disabled=!pending.size;
   review.textContent='공개 확인 필요 · 단일값 포함 '+pending.size+'건 CSV';
  }
  lookup.hidden=review.hidden||!pending?.size;
  legend.replaceChildren();
  list.replaceChildren();
  buttons.clear();
  list.style.setProperty('--columns',Object.keys(labels).length);
  for(const [key,label] of Object.entries(labels))el(legend,'span',label).dataset.part=key;
  const count=row=>Object.values(row[group]).reduce((a,b)=>a+b,0);
  const max=Math.max(1,...data.map(count));
  for(const row of visible){
   const end=row.session.end,totals=row[group];
   const button=el(list,'button');
   button.type='button';
   buttons.set(end,button);
   el(button,'time',end).dateTime=end;
   const track=el(button,'span');
   track.className='case-bar-track';
   for(const [key,n] of Object.entries(totals)){
    if(n){
     const segment=el(track,'i');
     segment.dataset.part=key;
     segment.style.flexBasis=(100*n/max)+'%';
    }
    el(button,'b',String(n)).dataset.part=key;
   }
   let detail='';
   if(group==='direction'){
    const share=row.session.share;
    detail=[share&&'비중 '+share.percent.toFixed(2)+'%',row.offsets.length?'관측일 차이 '+row.offsets.length+'개':''].filter(Boolean).join(' · ');
    if(detail)el(button,'span',detail).className='case-share';
    if(row.offsets.length){
     const shifted=row.offsets.map(text=>text.replace(/^([^ ]+)/,id=>names.get(id)??id));
     const dates='지수 '+row.session.prior+' → '+end+' / '+shifted.join(' / ');
     el(button,'span',dates).className='case-share';
     detail+=' · '+dates;
    }
    button.title=[...row.offsets,...row.excluded].join(' / ');
   }
   button.disabled=!count(row);
   button.setAttribute('aria-label',end+' · '+Object.entries(totals).map(([k,n])=>labels[k]+' '+n+'개').join(' · ')+' · '+role+' 보기'+(detail?' · '+detail:''));
   button.onclick=()=>{panel.open=false;showAll(end,role);};
  }
  highlight();
  const active=buttons.get(picker.value);
  if(active)list.scrollTop=active.offsetTop-(list.clientHeight-active.offsetHeight)/2;
 }
 panel.ontoggle=mode.onchange=draw;
 save.onclick=()=>{
  const columns=['all','timing','support'];
  const rows=[['지수','기준일','사례 시작일','사례 종료일',...columns.flatMap(k=>Object.values(barGroups[k])),'참고 대조 중 공개 시점 구분 다름',...Object.values(barGroups.direction),
   'v3 사례 가중치','v3 사례 비중(%)','지수 직전 거래일','지수와 관측일이 다른 입력','중립 처리 사유','직접 입력 비교 구분','전체 대비 해당 묶음 비중(%)']];
  for(const row of visible){
   const bucket=groups.find(g=>g.rows.includes(row));
   rows.push([symbol,asOf,row.session.start,row.session.end,
   ...columns.flatMap(group=>Object.keys(barGroups[group]).map(k=>row[group][k])),row.mixed,...Object.values(row.direction),
   row.session.share?.weight,row.session.share?.percent,row.session.prior,row.offsets.join(' / '),row.excluded.join(' / '),bucket.label,bucket.percent]);
  }
  saveCsv(publicCsv(rows,true),'InvestLab-'+symbol+'-dates-'+asOf+(selected?'-'+selected:'')+'.csv');
 };
 return highlight;
}

function saveCsv(csv,name){
 if(!csv)return;
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 a.download=name;
 a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}

function missingObservation(parent,reader,sessions,targets,openCase){
 const {id,label}=reader;
 const partial=targets[0]?.kind;
 const [checked,source,note,urls]=partial?['','',targets[0].note,'']:reviewColumns(id);
 const documents=new Map();
 let reason;
 if(!partial)for(const session of sessions.values()){
  const record=reader.read(session);
  reason??=record.reason;
  for(const p of record.points??[]){
   if(p.value===null&&p.url?.startsWith('https://'))documents.set(p.url,p);
  }
 }
 const box=el(parent,'div');
 el(box,'strong',label);
 el(box,'p',note||reason||'해당 사례의 수치 미확인');
 if(targets.length){
  const list=fold(box,'미확인 근거 '+targets.length+'건 · 사례 보기');
  list.className='gap-list';
  list.ontoggle=()=>{
   if(!list.open||list.querySelector('ul'))return;
   const counts=new Map();
   for(const t of targets)counts.set(t.status,(counts.get(t.status)??0)+1);
   const filter=counts.size>1?select(list,'사유',{all:'전체',...Object.fromEntries(
    [...counts].map(([k,n])=>[k,k+' ('+n+')']))}):null;
   const ul=el(list,'ul');
   if(filter)filter.onchange=()=>{
    targets.forEach((t,i)=>ul.children[i].hidden=filter.value!=='all'&&filter.value!==t.status);
    ul.scrollTop=0;
   };
   for(const t of targets){
    const li=el(ul,'li');
    el(li,'b',t.date);
    el(li,'p',t.status);
    if(t.kind){
     const text=t.source+' · '+t.kind;
     if(t.url?.startsWith('https://')){
      const a=el(li,'a',text+' ↗');
      a.href=t.url;a.target='_blank';a.rel='noopener noreferrer';
     }else el(li,'span',text);
    }
    for(const {end,position} of t.uses){
     const go=el(li,'button',end+' 사례 · '+position);
     go.type='button';
     go.onclick=()=>openCase(id,end,go);
    }
   }
  };
 }
 if(!documents.size&&!source)return;
 const detail=fold(box,documents.size?'공개 문서 위치 '+documents.size+'건 · 수치 미확인':'대조 기록·출처');
 const link=(url,text)=>{
  const a=el(detail,'a',text+' ↗');
  a.href=url;a.target='_blank';a.rel='noopener noreferrer';
 };
 if(source)el(detail,'p',source+' · '+checked+' 확인');
 for(const url of urls.split(' '))if(url.startsWith('https://'))link(url,new URL(url).hostname);
 for(const [url,p] of documents)link(url,p.date+' · '+p.source+' · '+p.metric);
}

function observationBrowser(parent,openCase,symbol,asOf){
 const detail=fold(parent,'지표별 관측값과 사용 사례');
 detail.className='observation-browser';
 const controls=el(detail,'section');
 const mode=select(controls,'범위',{all:'전체',repeat:'여러 사례에서 사용',both:'관측표·별도 근거 공통'});
 const picker=select(controls,'지표',{});
 const save=el(controls,'button','선택 지표 CSV');
 save.type='button';
 const list=el(detail,'ul');
 list.className='case-evidence case-library';
 let index;
 function draw(){
  if(!detail.open||!index)return;
  const groups=new Map();
  for(const [key,row] of index){
   if(mode.value==='repeat'&&row.cases.size<2)continue;
   if(mode.value==='both'&&(!row.uses.size||!row.related.size))continue;
   const [id]=row.fields;
   if(!groups.has(id))groups.set(id,new Map());
   groups.get(id).set(key,row);
  }
  const previous=picker.value;
  picker.replaceChildren();
  for(const [id,group] of groups){
   const label=group.values().next().value.fields[1];
   el(picker,'option',label+' · '+group.size+'건').value=id;
  }
  if(groups.has(previous))picker.value=previous;
  picker.disabled=save.disabled=!groups.size;
  if(!groups.size)el(picker,'option','해당 관측값 없음');
  picker.onchange=()=>{
   list.replaceChildren();
   list.scrollTop=0;
   const id=picker.value,group=groups.get(id);
   if(!group)return;
   save.onclick=()=>saveCsv(publicCsv(observationRows(group),true),
    'InvestLab-'+symbol+'-'+id+'-'+mode.value+'-'+asOf+'.csv');
   for(const row of [...group.values()].sort((a,b)=>b.fields[2].localeCompare(a.fields[2]))){
    const [,,date,amount,unit,kind,source,origin,upper,published,vintage,first]=row.fields;
    const cell=el(list,'li');
    if(row.metrics.size)el(cell,'span',[...row.metrics].join(' / '));
    el(cell,'b',(typeof amount==='number'?value(amount):amount)+' '+unit);
    el(cell,'span',date+' 기준 · '+kind);
    for(const {end,roles,timings} of [...row.cases.values()].sort((a,b)=>b.end.localeCompare(a.end))){
     const timing=[...timings].join(' / ')||'공개 시점 미확인';
     const jump=el(cell,'button',end+' · '+timing);
     jump.title=[...roles].join(' / ');
     jump.type='button';
     jump.onclick=()=>openCase(id,end,jump);
    }
    const info=fold(cell,'출처·발표일');
    if(origin.startsWith('https://')){
     const link=el(info,'a',source+' ↗');
     link.href=origin;link.target='_blank';link.rel='noopener noreferrer';
    }else el(info,'div',source+' · '+origin);
    if(upper?.startsWith('https://')){
     const link=el(info,'a','상한 원문 ↗');
     link.href=upper;link.target='_blank';link.rel='noopener noreferrer';
    }
    el(info,'div',published?(validDay(published)?'발표·보도일 '+published:'발간 월 '+published+' · 일자 미확인'):'발표일 미확인');
    if(vintage)el(info,'div','인용판 '+vintage);
    if(first)el(info,'div','최초 발표 '+first);
    for(const usage of row.uses)el(info,'div',usage);
    for(const note of row.related)el(info,'div',note);
   }
  };
  picker.onchange();
 }
 detail.ontoggle=mode.onchange=draw;
 return rows=>{
  index=rows;
  detail.hidden=!rows.size;
  draw();
 };
}

function caseUsePanel(parent,symbol,asOf,sessions,openCase){
 const detail=fold(parent,'지표별 사례 분포 · 수치 확인 경로');
 detail.className='case-use';
 const mode=select(detail,'집계 기준',{cases:'사례 수 · 수치 확인 경로',timing:'관측 수치 · 사례별 공개 시점',pairs:'비교에 쓰인 두 값 · 공개 시점'});
 const scope=el(detail,'label');
 const early=el(scope,'input');
 early.type='checkbox';
 scope.append(' 두 값 모두 종료일 전 공개된 참고 사례만');
 const save=el(detail,'button','사례 분포 CSV');
 save.type='button';

 const legend=el(detail,'p');
 const list=el(detail,'section');
 let pending,grid;
 function draw(){
  if(!detail.open)return;
  if(pending){
   grid=caseUseGrid(pending.unique,symbol,asOf,sessions,pending.readers);
   pending=null;
  }
  if(!grid)return;
  const timing=mode.value==='timing';
  const pairs=mode.value==='pairs';
  const labels=pairs?Object.values(pairLabels):timing?Object.values(usePeriods):['관측표','별도 근거만','수치 미확인'];
  scope.hidden=!pairs;
  const focused=pairs&&early.checked;
  const visible=focused?grid.map(cells=>cells.filter(c=>c.pairLabel===pairLabels.before)).filter(cells=>cells.length):grid;
  list.classList.toggle('by-period',timing||pairs);
  list.scrollTop=0;
  list.replaceChildren();
  save.disabled=!visible.length;
  save.textContent=focused?'종료일 전 공개 CSV':'사례 분포 CSV';
  save.onclick=()=>saveCsv(publicCsv(caseUseRows(visible,symbol,asOf),true),
   'InvestLab-'+symbol+(focused?'-before-close-':'-case-use-')+asOf+'.csv');
  const totals=labels.map(()=>0);
  for(const cells of visible){
   if(!cells.length)continue;
   const {id,label}=cells[0].reader;
   const entries=timing?cells.flatMap(c=>c.evidence.map(({fields,use})=>({
    session:c.session,status:usePeriods[use.period??'unknown'],fields
   }))):cells;
   const groups=labels.map(status=>entries.filter(c=>(pairs?c.pairLabel:c.status)===status));
   const row=el(list,'article');
   el(row,'strong',label);
   const bar=el(row,'div');
   bar.className='use-track';
   const actions=el(row,'section');
   const leads=focused?[]:cells.filter(c=>c.lead);
   if(leads.length){
    const info=fold(row,'선행 구간 증감 · '+leads.length+'건 (모델 제외)');
    info.className='case-leads';
    const items=el(info,'section');
    items.className='use-links';
    for(const {session,lead} of leads){
     const go=el(items,'button',session.end+' 사례 · '+lead.text);
     go.type='button';
     go.onclick=()=>openCase(id,session.end,go);
    }
    if(id==='sofr'){
     const a=el(info,'a','뉴욕 연은 공표 기준 ↗');
     a.href=leads[0].lead.url;a.rel='noopener noreferrer';a.target='_blank';
    }
   }
   const links=el(row,'section');
   links.className='use-links';
   for(const [i,group] of groups.entries()){
    if(focused&&!group.length)continue;
    totals[i]+=group.length;
    el(bar,'i').style.width=(100*group.length/Math.max(1,entries.length))+'%';
    const button=el(actions,'button',labels[i]+' '+group.length);
    button.type='button';
    button.disabled=!group.length;
    button.setAttribute('aria-expanded','false');
    button.onclick=()=>{
     const expand=button.getAttribute('aria-expanded')==='false';
     for(const b of actions.children)b.setAttribute('aria-expanded','false');
     links.replaceChildren();
     links.scrollTop=0;
     if(!expand)return;
     button.setAttribute('aria-expanded','true');
     for(const c of group){
      const end=c.session.end;
      const caption=pairs?c.pairDetail:timing?c.fields[2]+' 기준 · '+c.fields[3]+' '+c.fields[4]+' · '+c.fields[5]:
       c.count?c.count+'건 · '+c.role:c.reason||c.role;
      const go=el(links,'button',end+' 사례 · '+caption);
      go.type='button';
      go.onclick=()=>openCase(id,end,go);
     }
    };
    if(focused)button.click();
   }
  }
  legend.textContent=focused?'종료일 전 공개 · '+visible.length+'개 지표 · '+totals[0]+'건 · 모델 제외':labels.map((label,i)=>label+' '+totals[i]).join(' / ')+
   (pairs?' · 실제 비교 구간 기준입니다. 선행 구간과 별도 근거는 제외합니다.':timing?' · 같은 수치는 사례별로 한 번씩 집계합니다. 공개 시점은 모델 반영 여부와 별개입니다.':' · 지표별 사례 수 기준 (사후 자료 포함)');
 }
 detail.ontoggle=mode.onchange=early.onchange=draw;
 return (unique,readers)=>{pending={unique,readers};draw();};
}

function observationReview(parent,symbol,asOf,sessions,selected,openCase,rows){
 const windows=new Map(rows.find(r=>r.route.id==='btc_etf')?.separateHistory?.windows?.map(w=>[w.end,w]));
 const panel=fold(parent,'전체 사례 · 중복 제외 관측값');
 panel.className='case-observations';
 const summary=el(panel,'output');
 const download=el(panel,'button','관측값 CSV');
 download.type='button';
 const distribution=caseUsePanel(panel,symbol,asOf,sessions,openCase);
 const browse=observationBrowser(panel,openCase,symbol,asOf);
 const gaps=el(panel,'button','미확인 근거 CSV');
 gaps.type='button';
 const missing=el(panel,'div');
 let previous;
 function update(){
  if(!panel.open||parent.hidden)return;
  const readers=selected();
  const key=JSON.stringify(readers.map(r=>r.id));
  if(previous===key)return;
  const unique=new Map(),partial=new Map(),absent=new Map();
  for(const reader of readers){
   partial.set(reader,new Map());
   absent.set(reader,new Map());
  }
  for(const session of sessions.values())for(const reader of readers){
   const record=reader.read(session);
   partialGap(partial.get(reader),session,record);
   missingMonthGaps(absent.get(reader),session,record);
   indexObservations(unique,symbol,asOf,session.end,reader,record,record.extra,record.points);
  }
  const ids=new Set();
  let shared=0;
  for(const row of unique.values()){
   ids.add(row.fields[0]);
   if(row.uses.size&&row.related.size)shared++;
  }
  summary.textContent='과거 수치 확인 '+ids.size+' / '+readers.length+'개 · '+unique.size+'건 (관측표·별도 근거 공통 '+shared+'건은 한 번만 집계)';
  distribution(unique,readers);
  browse(unique);
  missing.replaceChildren();
  const groups=new Map();
  for(const reader of readers)if(!ids.has(reader.id)){
   const targets=caseGaps(reader,sessions.values(),windows);
   if(targets.length)groups.set(reader,targets);
   missingObservation(missing,reader,sessions,targets,openCase);
  }
  let partialList;
  for(const [reader,index] of partial)if(index.size&&ids.has(reader.id)){
   partialList??=fold(missing,'한쪽 값만 확인된 비교 · 미확인 날짜와 출처');
   const targets=[...index.values()].sort((a,b)=>b.date.localeCompare(a.date));
   groups.set(reader,targets);
   missingObservation(partialList,reader,sessions,targets,openCase);
  }
  let absentList;
  for(const [reader,index] of absent)if(index.size){
   absentList??=fold(missing,'두 값 모두 없는 월별 비교 · 미확인 날짜와 출처');
   const targets=[...index.values()].sort((a,b)=>b.date.localeCompare(a.date));
   groups.set(reader,[...(groups.get(reader)??[]),...targets]);
   missingObservation(absentList,reader,sessions,targets,openCase);
  }
  gaps.hidden=!groups.size;
  const exportRows=gapRows(symbol,asOf,groups);
  gaps.textContent='미확인 근거 CSV · '+(exportRows.length-1)+'건';
  gaps.onclick=()=>saveCsv(publicCsv(exportRows),'InvestLab-'+symbol+'-gaps-'+asOf+'.csv');
  download.disabled=!unique.size;
  download.onclick=()=>saveCsv(publicCsv(observationRows(unique),true),
   'InvestLab-'+symbol+'-observations-'+asOf+'-'+ids.size+'.csv');
  previous=key;
 }
 panel.ontoggle=update;
 return update;
}

export function dateReview(parent,rows,cases,asOf,market,state,refresh,symbol,openCase,showAll){
 const sessions=new Map([...cases].sort((a,b)=>b.end.localeCompare(a.end)).map(s=>[s.end,s]));
 const wrap=el(parent,'div');
 wrap.className='case-date';
 const picker=select(wrap,'사례 종료일',Object.fromEntries([...sessions].map(([end,s])=>[end,s.start+' → '+end])));
 const roles=['전체','v3 전체','v3 비교','v3 제외','참고 대조','참고 단일값','참고 보류'];
 const heldRoles=Object.keys(heldLabels);
 const categories=Object.fromEntries(Object.keys(timingNames).map(k=>['support-'+k,k]));
 roles.push('공개 확인 필요',...heldRoles,...Object.keys(categories));
 const role=select(wrap,'대조 결과',Object.fromEntries(roles.map(k=>[k,heldLabels[k]??k])));
 role.value=roles.includes(state.caseRole)?state.caseRole:'전체';
 const periods={all:'전체',before:'종료일 전 공개',after:'종료일 이후 포함',unknown:'시점 미확인',mixed:'두 값 공개 시점 구분이 다름'};
 const matchesTiming=(entry,key)=>key==='all'||(key==='mixed'?entry.mixed:entry.publication===key);
 const timing=select(wrap,'참고 두 값 공개 시점',periods);
 if(Object.hasOwn(periods,state.caseTiming))timing.value=state.caseTiming;
 timing.onchange=()=>{
  state.caseTiming=timing.value;
  if(timing.value!=='all'&&role.value!=='참고 대조')role.value=state.caseRole='전체';
  refresh();
 };
 role.onchange=()=>{
  state.caseRole=role.value;
  if(role.value!=='참고 대조')timing.value=state.caseTiming='all';
  refresh();
 };
 const status=el(wrap,'output');
 const save=el(wrap,'button');
 save.type='button';
 const supplemental=el(wrap,'button');
 supplemental.type='button';
 const bulk=el(wrap,'button');
 bulk.type='button';
 bulk.className='case-history-save';
 const more=fold(wrap,'전체 사례의 별도 근거');
 more.className='case-library-wrap';
 const result=el(more,'output');
 const evidenceSave=el(more,'button','전체 근거 CSV');
 evidenceSave.type='button';
 evidenceSave.disabled=true;
 const labels={all:'전체',before:'종료일 전 공개 · 보도 불일치 제외',same:'종료일 당일 · 마감 전 여부 미확인',
  after:'종료일 이후 공개',unknown:'공개 시점 미확인',conflict:'보도 불일치',documents:'문서 위치만'};
 const period=select(more,'사례별 공개 구분',labels);
 period.className='case-evidence-period';
 const renderEvidence=evidenceBrowser(more,openCase,false,items=>{
  const {id,point}=items[0];
  saveCsv(publicCsv(indexedEvidenceRows(new Map(items.entries()),[symbol]),true),
   'InvestLab-'+symbol+'-'+id+'-'+point.date+'-as-of-'+asOf+'.csv');
 });
 let index,selection,allEvidence;
 function showEvidence(){
  if(!more.open||wrap.hidden)return;
  const selected=selectedReaders(visibleEntries());
  const key=JSON.stringify(selected.map(r=>r.id));
  if(key===selection)return;
  allEvidence=historyIndex(symbol,asOf,sessions.values(),selected);
  selection=key;
  const totals=new Map();
  for(const row of allEvidence.values()){
   for(const category of new Set([...row.uses.values()].map(u=>u.category))){
    totals.set(category,(totals.get(category)??0)+1);
   }
  }
  for(const option of period.options){
   const n=option.value==='all'?allEvidence.size:totals.get(option.value)??0;
   option.textContent=labels[option.value]+' · '+n+'건';
  }
  period.onchange();
 }
 period.onchange=()=>{
  if(!allEvidence)return;
  index=filterEvidence(allEvidence,period.value);
  renderEvidence(index);
  evidenceSave.textContent=period.value==='all'?'전체 근거 CSV':'공개 구분 CSV';
  const n=index.size;
  const docs=[...index.values()].filter(row=>row.point.value==null).length;
  result.textContent=n?'중복 제외 · 수치 '+(n-docs)+'건 · 문서 위치 '+docs+'건 · 모델 제외':'현재 선택에 맞는 근거 없음';
  evidenceSave.disabled=!n;
 };
 more.ontoggle=showEvidence;
 // Bars, cards and exports share a snapshot only within this index and cutoff.
 const readers=rows.map(row=>{
  const {id,label}=row.route;
  const read=sessionReader(row,asOf,market?.items?.get(id));
  const cache=new Map();
  return {id,label,read(session){
   if(!cache.has(session.end))cache.set(session.end,read(session));
   return cache.get(session.end);
  }};
 });
 const highlight=dateBars(wrap,sessions,readers,picker,showAll,symbol,asOf,openCase);
 const entries=[];
 const visibleEntries=()=>entries.filter((_,i)=>!panels[i].parentElement.hidden);
 const updateObservations=observationReview(wrap,symbol,asOf,sessions,()=>selectedReaders(visibleEntries()),openCase,rows);
 const updateCount=count=>{
  updateObservations();
  bulk.disabled=save.disabled=!count;
  showEvidence();
  bulk.textContent='표시 지표 '+count+'개 × 전체 '+sessions.size+'개 사례 CSV';
  save.textContent='선택 사례 CSV · '+count+'개';
  const n=visibleEntries().reduce((sum,e)=>sum+(e.record.points?.length??0),0);
  supplemental.hidden=!n;
  supplemental.textContent='별도 근거 CSV · '+n+'건';
 };
 function download(build,name){
  const visible=visibleEntries();
  if(!visible.length||wrap.hidden)return;
  saveCsv(build(symbol,asOf,sessions.get(rendered),visible),'InvestLab-'+symbol+'-'+name+'-'+rendered+'-'+visible.length+'.csv');
 }
 function selectedReaders(visible){
  const ids=new Set(visible.map(e=>e.id));
  return readers.filter(r=>ids.has(r.id));
 }
 evidenceSave.onclick=()=>download(()=>publicCsv(indexedEvidenceRows(index,[symbol]),true),'evidence-history-'+period.value+'-'+sessions.size+'-selected-on');
 bulk.onclick=()=>download((_symbol,_asOf,_session,visible)=>{
  return historyCsv(symbol,asOf,sessions.values(),selectedReaders(visible));
 },'history-'+sessions.size+'-selected-on');
 save.onclick=()=>download(selectedCaseCsv,'case');
 supplemental.onclick=()=>download(evidenceCsv,'evidence');
 if(sessions.has(state.caseEnd))picker.value=state.caseEnd;
 const panels=[];
 let rendered;
 function sync(){
  wrap.hidden=state.caseMode!=='date';
  parent.classList.toggle('by-case-date',!wrap.hidden);
  if(wrap.hidden){
   role.value=state.caseRole='전체';
   timing.value=state.caseTiming='all';
   return;
  }
  parent.classList.toggle('review-timing',role.value==='공개 확인 필요');
  state.caseEnd=picker.value;
  if(rendered===state.caseEnd)return;
  const session=sessions.get(picker.value);
  highlight();
  for(const [i,row] of rows.entries()){
   const id=row.route.id;
   const record=readers[i].read(session);
   entries[i]={id,label:row.route.label,record,publication:record.direct?undefined:pairTiming(id,record,session.end)};
   entries[i].pending=pendingTiming(id,record,session.end);
   entries[i].mixed=mixedTiming(id,record,session.end);
   if(record.role==='참고 보류')entries[i].support=heldEvidenceType(record.points);
   const card=parent.querySelector('.route-overview').children[i];
   const host=panels[i]??=el(card,'div');
   host.className='case-day-card';
   entries[i].counts=evidenceTiming(record.points,session.end);
   render(host,id,record,entries[i].counts);
   if(entries[i].mixed){
    const labels={before:'종료일 전',same:'당일 마감 전 여부 미확인',after:'종료일 이후',unknown:'공개일 미확인'};
    el(host,'span',entries[i].mixed.map((t,i)=>(i?'B ':'A ')+labels[t.key]).join(' · ')).className='route-hold';
   }else if(entries[i].pending.length){
    const prefix=entries[i].pending.map(p=>p.role).join('·');
    el(host,'span',prefix+' 공개 시점 확인 필요').className='route-hold case-pending';
   }
  }
  for(const option of role.options){
   const key=option.value;
   if(key==='공개 확인 필요')option.textContent=key+' · 단일값 포함 '+entries.filter(e=>e.pending.length).length+'개';
   if(Object.hasOwn(categories,key)){
    const period=categories[key];
    option.textContent='별도 수치 포함 · '+timingNames[period]+' '+entries.filter(e=>e.counts[period]).length+'개';
   }
   if(heldRoles.includes(key))option.textContent='보류 · '+heldLabels[key]+' '+entries.filter(e=>e.support===key).length+'개';
  }
  for(const option of timing.options){
   const key=option.value;
   if(key!=='all')option.textContent=periods[key]+' · '+entries.filter(e=>matchesTiming(e,key)).length+'개';
  }
  const {direct,pair:refs,single,held}=caseTotals(entries.map(e=>e.record));
  status.textContent='전체 '+rows.length+'개 · v3 비교 '+direct+' · 참고 대조 '+refs+' · 단일값 '+single+' · 제외·보류 '+held;
  rendered=picker.value;
 }
 picker.onchange=()=>{sync();refresh();};
 function selectDate(end,filter='전체'){
  if(!sessions.has(end))return false;
  picker.value=end;
  role.value=state.caseRole=filter;
  timing.value=state.caseTiming='all';
  return true;
 }
 const shares=new Map();
 function coverage(i){
  if(!shares.has(i))shares.set(i,observationShares(readers[i],[...sessions.values()]));
  return shares.get(i);
 }
 return {sync,updateCount,selectDate,coverage,referenceOnly:()=>timing.value!=='all'||role.value==='공개 확인 필요'||role.value.startsWith('참고')||heldRoles.includes(role.value)||Object.hasOwn(categories,role.value),
  directOnly:()=>role.value.startsWith('v3'),include:i=>(role.value==='전체'||(role.value==='v3 전체'&&entries[i].record.direct)||(role.value==='공개 확인 필요'&&entries[i].pending.length>0)||entries[i].record.role===role.value||entries[i].support===role.value||entries[i].counts[categories[role.value]]>0)&&
  matchesTiming(entries[i],timing.value),text:i=>[panels[i].textContent,entries[i].record.source,
   ...(entries[i].record.points??[]).flatMap(p=>[p.metric,p.source,p.date,p.kind])].join(' ')};
}

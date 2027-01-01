import {el,fold,select} from './ui.mjs';
import {caseSupplements,relatedEvidence,heldEvidenceType} from './case-supplements.mjs';
import {referenceCase} from './case-coverage.mjs';
import {caseReports,caseTiming,mixedTiming,observationTiming,pairTiming,caseDifference,reviewColumns} from './case-reports.mjs';

const number=new Intl.NumberFormat('ko-KR',{maximumSignificantDigits:10});
function valueText(value){
 if(Number.isFinite(value))return number.format(value);
 if(Number.isFinite(value?.lower)&&Number.isFinite(value?.upper))return number.format(value.lower)+'~'+number.format(value.upper);
 return '미확인';
}

function showRelated(parent,points){
 if(!points.length)return;
 const drawer=fold(parent,'별도 근거 '+points.length+'건 · 모델 제외');
 const list=el(drawer,'ul');
 list.className='case-evidence';
 for(const p of points){
  const item=el(list,'li');
  if(p.unconfirmed||p.conflict)item.className='case-unconfirmed';
  el(item,'span',p.metric);
  el(item,'b',p.value===null?'문서 위치만 확인':[(p.approximate?'약 ':'')+valueText(p.value),p.unit].filter(Boolean).join(' '));
  el(item,'small',[p.date+' 기준',p.kind].filter(Boolean).join(' · '));
  el(item,'small',[p.timing,p.scope].filter(Boolean).join(' · '));
  const source=el(item,'div');
  const origin=p.source||'원문';
  if(p.url?.startsWith('https://')){
   const link=el(source,'a',origin+' ↗');
   link.href=p.url;link.target='_blank';link.rel='noopener noreferrer';
  }else el(source,'span',origin);
  el(source,'small',p.vintage?'인용판 '+p.vintage:p.published?'발표·보도 또는 판본 '+p.published:'발표일 미확인');
 }
}

// Entries are newest first. Preserve an explicit date even if it has no data.
export function matchingCase(entries,mode,end,id){
 if(mode==='date')return entries.find(v=>v.session.end===end);
 if(mode==='noValue')return entries.find(v=>v.group==='documents')??entries.find(v=>v.key==='held');
 if(mode==='mixed')return entries.find(v=>v.mixed);
 if(mode==='citation')return entries.find(v=>v.points.some(p=>p.unconfirmed));
 if(mode==='late')return entries.find(v=>caseTiming(id,v.record,v.session.end).startsWith('종료일 이후'));
 if(['paired','complete','partial'].includes(mode))return entries.find(v=>v.key==='pairs');
 if(mode==='singleOnly')return entries.find(v=>v.key==='singles');
 return entries.find(v=>v.group===(mode==='supportOnly'?'evidence':mode));
}

// Match the public case ledger. A partial observation must never become a pair.
export function referenceCasePanel(parent,row,cases,asOf,viewDate){
 const {caseCounts:counts,route:{id},reference,sessionEvidence:e,separateHistory:h}=row;
 if(!counts||!cases?.length)return;
 const groups=[['pairs','두 값 대조'],['singles','단일값'],['held','비교 보류']];
 const box=fold(parent,'과거 '+cases.length+'개 사례 · 사후 참고(모델 제외)');
 box.className='reference-cases';
 let choose;
 box.ontoggle=()=>{
  if(!box.open)return;
  box.ontoggle=null;
  const read=!e&&!h?caseReports({id,reference},asOf):null;
  const entries=[...cases].sort((a,b)=>b.end.localeCompare(a.end)).map(session=>{
   const record=referenceCase(id,session,e,h,read);
   const points=relatedEvidence(record,caseSupplements(id,session,asOf),session.end);
   const group=record.reason?heldEvidenceType(points):pairTiming(id,record,session.end);
   return {session,record,points,group,mixed:mixedTiming(id,record,session.end),key:record.reason?'held':record.status==='참고 단일값'?'singles':'pairs'};
  });
  const tabs=el(box,'div');
  tabs.className='case-filters';
  const legend={before:'종료일 전 공개',after:'종료일 이후 포함',unknown:'공개 시점 미확인'};
  const holds={evidence:'별도 수치',documents:'문서 위치만',unmatched:'별도 근거 없음'};
  const timingBar=el(box,'div');
  timingBar.className='case-publication';
  const reasons=el(box,'div');
  reasons.className='case-publication case-reasons';
  const picker=select(box,'사례 종료일',{});
  if(viewDate){
   const all=el(box,'button','이 날짜의 전체 지표 보기');
   all.type='button';
   all.className='case-open-date';
   all.onclick=()=>viewDate(picker.value);
  }
  const detail=el(box,'div');
  detail.setAttribute('aria-live','polite');
  let showCitations=false,selectedEnd;
  function draw(){
   detail.replaceChildren();
   const {session,record:r,points,group,mixed}=entries.find(v=>v.session.end===picker.value);
   for(const button of timingBar.children)button.setAttribute('aria-pressed',String(button.dataset.timing==='mixed'?!!mixed:button.dataset.timing===group));
   for(const button of reasons.children)button.setAttribute('aria-pressed',String(button.dataset.reason===r.reason));
   if(r.reason)el(detail,'p',(points.length?'기본 비교 보류 · ':'')+r.reason);
   else{
    const values=el(detail,'dl');
    values.className='route-directions';
    for(const side of ['from','to']){
     if(!r[side])continue;
     const cell=el(values,'div');
     el(cell,'dt',r[side]);
     el(cell,'dd',[valueText(r[side+'Value']),r.unit].filter(Boolean).join(' '));
     const timing=observationTiming(id,r,session.end,side);
     if(timing&&timing.label!=='공개 시점 미확인'){
      el(cell,'span',timing.label).className='case-release '+timing.key;
     }
    }
    const delta=caseDifference(id,r);
    if(delta){
     const cell=el(values,'div');
     const signed=v=>(v>0?'+':'')+number.format(v);
     el(cell,'dt','증감');
     el(cell,'dd',(delta.upper==null?signed(delta.value):
      '하한 '+signed(delta.value)+' · 상한 '+signed(delta.upper))+' '+delta.unit);
    }
    el(detail,'p',caseTiming(id,r,session.end));
   }
   if(r.kind&&!r.reason)el(detail,'small',r.kind);
   showRelated(detail,points);
   if((showCitations&&points.some(p=>p.unconfirmed))||(r.reason&&points.length&&selectedEnd===session.end))detail.querySelector('.case-evidence').parentElement.open=true;
   const audit=r.reason?reviewColumns(id):[];
   if(!r.source&&!r.fromUrl&&!r.toUrl&&!r.note&&!audit[0])return;
   const sources=fold(detail,'출처·발표일 및 보고/추정');
   if(r.reason&&!points.length&&selectedEnd===session.end)sources.open=true;
   if(r.source)el(sources,'p',[r.source,r.kind].filter(Boolean).join(' · '));
   if(r.note)el(sources,'small',r.note);
   if(audit[0]){
    const [checked,source,summary,urls]=audit;
    el(sources,'p',[checked+' 대조 기록',source,summary].join(' · '));
    for(const url of new Set(urls.split(/\s+/).filter(x=>x.startsWith('https://')))){
     const link=el(el(sources,'p'),'a',new URL(url).hostname+' ↗');
     link.href=url;link.target='_blank';link.rel='noopener noreferrer';
    }
   }
   for(const [key,title] of [['from','관측 A'],['to','관측 B'],['upper','상한']]){
    const url=r[key+'Url'],edition=r[key+'Edition'];
    const vintage=r[key+'Vintage'],first=r[key+'First'];
    if(!url&&!edition&&!vintage&&!first)continue;
    const line=el(sources,'p',[r[key]||title,first&&'최초 발표 '+first,vintage&&'인용판 '+vintage,edition&&edition!==first&&edition!==vintage&&'발표·보도 또는 판본 '+edition].filter(Boolean).join(' · '));
    if(url?.startsWith('https://')){
     const link=el(line,'a',' 원문 ↗');
     link.href=url;link.target='_blank';link.rel='noopener noreferrer';
    }
   }
  }
  function selectCurrent(){
   selectedEnd=picker.value;
   draw();
  }
  picker.onchange=selectCurrent;
  for(const [key,label] of groups){
   const button=el(tabs,'button',label+' '+counts[key]);
   button.type='button';button.disabled=!counts[key];button.dataset.key=key;
   button.onclick=()=>{
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b===button));
    timingBar.replaceChildren();
    reasons.replaceChildren();
    if(key==='held'&&id==='btc_etf'){
     for(const reason of new Set(entries.map(v=>v.record.reason).filter(Boolean))){
      const subset=entries.filter(v=>v.record.reason===reason);
      const jump=el(reasons,'button',reason+' '+subset.length+'건');
      jump.type='button';
      jump.dataset.reason=reason;
      jump.onclick=()=>{
       const i=subset.findIndex(v=>v.session.end===picker.value);
       picker.value=subset[(i+1)%subset.length].session.end;
       selectCurrent();
      };
     }
    }
    reasons.hidden=!reasons.childElementCount;
    timingBar.hidden=key==='singles';
    const labels=key==='held'?holds:counts.mixed?{...legend,mixed:'시점 구분 다름'}:legend;
    if(!timingBar.hidden)for(const [timing,label] of Object.entries(labels)){
     const dates=entries.filter(v=>timing==='mixed'?v.mixed:v.group===timing);
     const n=dates.length;
     const jump=el(timingBar,'button',label+' '+n);
     jump.type='button';jump.disabled=!n;
     jump.dataset.timing=timing;
     jump.onclick=()=>{
      const i=dates.findIndex(v=>v.session.end===picker.value);
      picker.value=dates[(i+1)%dates.length].session.end;
      selectCurrent();
     };
    }
    picker.replaceChildren();
    for(const {session,points,group} of entries.filter(v=>v.key===key)){
     el(picker,'option',session.end+(group?' · '+labels[group]:'')+(points.length?' · '+points.length+'건':'')).value=session.end;
    }
    draw();
   };
  }
  choose=(mode,end)=>{
   const item=matchingCase(entries,mode,end,id);
   if(!item)return;
   selectedEnd=item.session.end;
   showCitations=mode==='citation';
   tabs.querySelector('[data-key="'+item.key+'"]').click();
   picker.value=item.session.end;
   draw();
   return box;
  };
  tabs.querySelector('button:enabled')?.click();
 };
 // Keep the chart first. Only a targeted historical filter preselects a case.
 return (mode,end)=>{
  if(!['paired','singleOnly','supportOnly','noValue','complete','partial','date','mixed','citation','evidence','documents','unmatched','late','before','unknown'].includes(mode))return;
  box.open=true;
  box.ontoggle?.();
  return choose?.(mode,end);
 };
}

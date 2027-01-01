import {el,fold,select} from './ui.mjs';
import {referenceCase} from './case-coverage.mjs';
import {caseReports,caseTiming} from './case-reports.mjs';

const number=new Intl.NumberFormat('ko-KR',{maximumSignificantDigits:10});
function valueText(value){
 if(Number.isFinite(value))return number.format(value);
 if(Number.isFinite(value?.lower)&&Number.isFinite(value?.upper))return number.format(value.lower)+'~'+number.format(value.upper);
 return '미확인';
}

// Match the public case ledger. A partial observation must never become a pair.
export function referenceCasePanel(parent,row,cases,asOf){
 const {caseCounts:counts,route:{id},reference,sessionEvidence:e,separateHistory:h}=row;
 if(!counts||!cases?.length)return;
 const groups=[['pairs','두 값 대조'],['singles','단일값'],['held','비교 보류']];
 const box=fold(parent,'과거 '+cases.length+'개 사례 · 사후 참고(모델 제외)');
 box.className='reference-cases';
 box.ontoggle=()=>{
  if(!box.open)return;
  box.ontoggle=null;
  const read=!e&&!h?caseReports({id,reference},asOf):null;
  const entries=[...cases].sort((a,b)=>b.end.localeCompare(a.end)).map(session=>{
   const record=referenceCase(id,session,e,h,read);
   return {session,record,key:record.reason?'held':record.status==='참고 단일값'?'singles':'pairs'};
  });
  const tabs=el(box,'div');
  tabs.className='case-filters';
  const picker=select(box,'사례 종료일',{});
  const detail=el(box,'div');
  detail.setAttribute('aria-live','polite');
  function draw(){
   detail.replaceChildren();
   const {session,record:r}=entries.find(v=>v.session.end===picker.value);
   if(r.reason)el(detail,'p',r.reason);
   else{
    const values=el(detail,'dl');
    values.className='route-directions';
    for(const side of ['from','to']){
     if(!r[side])continue;
     const cell=el(values,'div');
     el(cell,'dt',r[side]);
     el(cell,'dd',[valueText(r[side+'Value']),r.unit].filter(Boolean).join(' '));
    }
    el(detail,'p',caseTiming(id,r,session.end));
   }
   if(r.kind&&!r.reason)el(detail,'small',r.kind);
   if(!r.source&&!r.fromUrl&&!r.toUrl&&!r.note)return;
   const sources=fold(detail,'출처·발표일 및 보고/추정');
   if(r.source)el(sources,'p',[r.source,r.kind].filter(Boolean).join(' · '));
   if(r.note)el(sources,'small',r.note);
   for(const [key,title] of [['from','관측 A'],['to','관측 B'],['upper','상한']]){
    const url=r[key+'Url'],edition=r[key+'Edition'];
    if(!url&&!edition)continue;
    const line=el(sources,'p',[r[key]||title,edition&&'발표·보도 또는 판본 '+edition].filter(Boolean).join(' · '));
    if(url?.startsWith('https://')){
     const link=el(line,'a',' 원문 ↗');
     link.href=url;link.target='_blank';link.rel='noopener noreferrer';
    }
   }
  }
  picker.onchange=draw;
  for(const [key,label] of groups){
   const button=el(tabs,'button',label+' '+counts[key]);
   button.type='button';button.disabled=!counts[key];button.dataset.key=key;
   button.onclick=()=>{
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b===button));
    picker.replaceChildren();
    for(const {session} of entries.filter(v=>v.key===key))el(picker,'option',session.end).value=session.end;
    draw();
   };
  }
  tabs.querySelector('button:enabled')?.click();
 };
}

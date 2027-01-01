// Historical read-only view. Reuse the v3 observation dates and the reference
// ledger. Never fill a missing observation from the current indicator card.
import {el,select} from './ui.mjs';
import {caseReports,caseTiming,caseDifference} from './case-reports.mjs';
import {referenceCase} from './case-coverage.mjs';
import {relatedEvidence,caseSupplements,heldEvidenceType} from './case-supplements.mjs';
import {reportedClose,matchesInputSeries,inputPairSource} from './public-inputs.mjs';
import {quoteBreak} from './public-breaks.mjs';

export const directionLabels={same:'같은 방향',opposite:'반대 방향',flat:'보합 포함',
 short:'관측 쌍 부족',stale:'허용 간격 초과',break:'출처·기준 또는 시계열 단절'};

export function directReader(input,item){
 const series=new Map();
 if(item?.id===input.id&&!item.private&&item.unit===input.unit){
  for(const p of item.rows??[]){
   if(input.id==='usdkrw'&&p.source!=='Federal Reserve H.10 DEXKOUS')continue;
   series.set(p.date,series.has(p.date)?null:p);
  }
 }
 return ({end,from,to})=>{
  if(!from||!to||from>=to||to>end)return;
  const a=series.get(from),b=series.get(to);
  if(![a,b].every(p=>p&&Number.isFinite(p.value)&&reportedClose(p)&&matchesInputSeries(input.id,p))||quoteBreak(a,b))return;
  return {from,to,fromValue:a.value,toValue:b.value,unit:input.unit};
 };
}

export function sessionRecord(row,session,asOf,item){
 const {input,route:{id},reference,sessionEvidence:e,separateHistory:h}=row;
 const {end}=session;
 if(input){
  const event=input.caseDirections?.find(p=>p.end===end);
  const receipt=inputPairSource(input,asOf);
  const pair=event&&receipt&&directReader(input,item)(event);
  const offset=input.sessionOffsets?.find(p=>p.end===end);
  return {...pair,source:input.source,kind:'보고',fromUrl:receipt?.url,toUrl:receipt?.url,
   role:pair?'v3 비교':'v3 제외',reason:pair?'':event&&!event.from?directionLabels[event.status]:'관측값 확인 필요',
   timing:pair?directionLabels[event.status]+(offset?' · 지수와 관측일 다름':''):'',direct:true};
 }
 const r=referenceCase(id,session,e,h,!e&&!h?caseReports({id,reference},asOf):null);
 const points=relatedEvidence(r,caseSupplements(id,session,asOf),end);
 const held={evidence:'별도 수치',documents:'문서 위치만',unmatched:'별도 근거 없음'};
 return {...r,role:r.reason?'참고 보류':r.status??'참고 대조',
  timing:r.reason?held[heldEvidenceType(points)]:caseTiming(id,r,end),points};
}

const fmt=new Intl.NumberFormat('ko-KR',{maximumFractionDigits:6});
const value=v=>Number.isFinite(v)?fmt.format(v):v?fmt.format(v.lower)+'~'+fmt.format(v.upper):'';
const signed=v=>(v>0?'+':'')+value(v);
function render(host,id,r){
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
 if(!r.reason)el(host,'div',[r.kind,r.source].filter(Boolean).join(' · '));
}

export function dateReview(parent,rows,cases,asOf,market,state,refresh){
 const sessions=new Map([...cases].sort((a,b)=>b.end.localeCompare(a.end)).map(s=>[s.end,s]));
 const wrap=el(parent,'div');
 wrap.className='case-date';
 const picker=select(wrap,'사례 종료일',Object.fromEntries([...sessions].map(([end,s])=>[end,s.start+' → '+end])));
 const roles=['전체','v3 비교','v3 제외','참고 대조','참고 단일값','참고 보류'];
 const role=select(wrap,'대조 결과',Object.fromEntries(roles.map(k=>[k,k])));
 role.value=roles.includes(state.caseRole)?state.caseRole:'전체';
 role.onchange=()=>{state.caseRole=role.value;refresh();};
 const status=el(wrap,'output');
 if(sessions.has(state.caseEnd))picker.value=state.caseEnd;
 const panels=[];
 let rendered;
 function sync(){
  wrap.hidden=state.caseMode!=='date';
  parent.classList.toggle('by-case-date',!wrap.hidden);
  if(wrap.hidden){
   role.value=state.caseRole='전체';
   return;
  }
  state.caseEnd=picker.value;
  if(rendered===state.caseEnd)return;
  const session=sessions.get(picker.value);
  let direct=0,refs=0,single=0,held=0;
  for(const [i,row] of rows.entries()){
   const id=row.route.id;
   const record=sessionRecord(row,session,asOf,market?.items?.get(id));
   if(record.reason)held++;
   else if(record.direct)direct++;
   else if(record.status==='참고 단일값')single++;
   else refs++;
   const card=parent.querySelector('.route-overview').children[i];
   const host=panels[i]??=el(card,'div');
   host.className='case-day-card';
   render(host,id,record);
  }
  status.textContent='전체 '+rows.length+'개 · v3 비교 '+direct+' · 참고 대조 '+refs+' · 단일값 '+single+' · 제외·보류 '+held;
  rendered=picker.value;
 }
 picker.onchange=()=>{sync();refresh();};
 return {sync,include:i=>role.value==='전체'||panels[i]?.dataset.role===role.value,text:i=>panels[i]?.textContent??''};
}

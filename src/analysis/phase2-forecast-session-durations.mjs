// 18 / 24-7: separate duration definitions and inspect existing matched pairs without changing metrics.
import {parseResearchInstant,researchPeriodLabel} from './phase2-common-contracts.mjs';
import {readLocalSessionPacket,LOCAL_SESSION_CHECKPOINTS} from './phase2-forecast-local-sessions.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&s>='2000-01-01'&&s<='2099-12-31'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const lower=(arr,x)=>{let l=0,h=arr.length;while(l<h){const m=(l+h)>>1;if(arr[m]<x)l=m+1;else h=m;}return l;};
const upper=(arr,x)=>{let l=0,h=arr.length;while(l<h){const m=(l+h)>>1;if(arr[m]<=x)l=m+1;else h=m;}return l;};
export function reviewDeclaredSessionDurations(packet,{ticker,base,target,targets=[],displayFrom,displayTo,evaluationFrom,evaluationTo,pairs=null,asOf,consent=false}={}){
 const p=readLocalSessionPacket(packet,{consent,asOf}),t=parseResearchInstant(asOf);
 req((ticker==='NDX'&&p.exchange==='NASDAQ')||(ticker==='SPX'&&p.exchange==='NYSE'),'지수와 거래소 대조 대상 불일치');
 req(day(base)&&day(target)&&base<target,'예측 기준일·목표일 확인');
 const cutoff=new Date(Date.parse(new Date(t).toISOString().slice(0,10))-86400000).toISOString().slice(0,10);
 const sessions=new Set(p.sessions),conflicts=LOCAL_SESSION_CHECKPOINTS.filter(c=>c.exchange===p.exchange&&c.date>=p.from&&c.date<=p.through&&c.date<=cutoff&&sessions.has(c.date)!==(c.expected==='session'));
 function classify(from,to,type){
  const startExcluded=type==='horizon';
  const result={from,to,type,calendarDays:null,declaredSessions:null,periodLabel:null,status:'invalid-range'};
  if(!day(from)||!day(to)||from>to||(startExcluded&&from===to))return result;
  result.calendarDays=(Date.parse(to)-Date.parse(from))/86400000+(startExcluded?0:1);
  if(conflicts.length){result.status='checkpoint-conflict';return result;}
  if(from<p.from||to>p.through){result.status='coverage-incomplete';return result;}
  if(startExcluded&&(!sessions.has(from)||!sessions.has(to))){result.status='endpoint-not-session';return result;}
  result.declaredSessions=upper(p.sessions,to)-(startExcluded?upper(p.sessions,from):lower(p.sessions,from));
  // 18 defines only the exact 5/10/20/60/120/240 session labels, not 2/3-year conversion.
  result.periodLabel=startExcluded?researchPeriodLabel(result.declaredSessions):null;
  result.status=to>cutoff?'declared-schedule':'declared-completed';
  return result;
 }
 const horizon=classify(base,target,'horizon'),display=classify(displayFrom,displayTo,'display'),evaluation=classify(evaluationFrom,evaluationTo,'evaluation');
 let common=null;
 if(pairs!==null){
  req(Array.isArray(pairs)&&pairs.length<=2000,'동일표본 수량 확인');
  const seen=new Set(),items=[];
  for(const x of pairs){
   req(x&&day(x.baseDate)&&day(x.targetDate)&&x.baseDate<x.targetDate&&!seen.has(x.baseDate+'|'+x.targetDate),'동일표본 날짜 또는 중복 확인');
   seen.add(x.baseDate+'|'+x.targetDate);
   const d=classify(x.baseDate,x.targetDate,'horizon');let comparison='withheld';
   if(evaluation.status!=='invalid-range'&&x.targetDate>=evaluationFrom&&x.targetDate<=evaluationTo&&horizon.status==='declared-completed'&&d.status==='declared-completed'&&d.calendarDays===horizon.calendarDays)comparison=d.declaredSessions===horizon.declaredSessions?'same':'different';
   items.push({...d,comparison});
  }
  common={total:items.length,same:items.filter(x=>x.comparison==='same').length,different:items.filter(x=>x.comparison==='different').length,withheld:items.filter(x=>x.comparison==='withheld').length,items};
 }
 // Only navigate to horizons present in the loaded forecast. Never round to a nearby date.
 const choices=[];
 for(const to of [...new Set(targets)].sort()){
  const d=classify(base,to,'horizon');
  if(d.declaredSessions===null)continue;
  const years=Number(to.slice(0,4))-Number(base.slice(0,4));
  const anniversary=[2,3].includes(years)&&to.slice(4)===base.slice(4);
  if(d.periodLabel||anniversary)choices.push({...d,anniversaryYears:anniversary?years:null});
 }
 return {horizon,display,evaluation,choices,common,conflicts,cutoff,calendarVerified:false,metricSelectionChanged:false,modelEligible:false};
}

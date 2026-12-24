import {premiseWording,readTargetDisplayPacket,afterInstitutionTarget} from './phase2-institution-outlook.mjs';
import {summarizeInstitutionGroups} from './phase2-institution-group-summary.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';

const fields=['groupId','institution','ticker','target','precision','scenario','unit','publishedAt',
 'value','targetLow','targetHigh','baseDate','baseValue','sourceUrl','sourceTitle','scenarioCondition'];
const normalize=(r,k)=>k==='publishedAt'?instant(r[k]):r[k]??null;
const key=g=>JSON.stringify([g.ticker,g.unit,g.target,g.precision,g.scenario,g.baseDate,g.baseValue]);

// Keep history changes separate from changes to the latest comparable sample.
export function compareInstitutionPackets(previous,current,options){
 const {ticker,target,unit,since,scenario}=options;
 const snapshot=raw=>{
  const {display,scorable}=readTargetDisplayPacket(raw,options);
  const visible=display.filter(r=>r.ticker===ticker&&r.unit===unit&&(!scenario||r.scenario===scenario)&&(!target||target===r.target)&&
   !afterInstitutionTarget(r)&&(since==null||instant(r.publishedAt)>=instant(since)));
  const groups=summarizeInstitutionGroups(scorable,options);
  const ranges=new Map();
  for(const r of display){
   if(r.value!==null||afterInstitutionTarget(r)||r.ticker!==ticker||r.unit!==unit||
      (scenario&&scenario!==r.scenario)||(target&&target!==r.target))continue;
   const id=JSON.stringify([key({...r,baseDate:null,baseValue:null}),r.groupId]);
   if(!ranges.has(id))ranges.set(id,[]);
   if(since==null||instant(r.publishedAt)>=instant(since))ranges.get(id).push(r.id);
  }
  return {ranges,rows:new Map(visible.map(r=>[r.id,r])),groups:new Map(groups.map(g=>[key(g),g]))};
 };
 const before=snapshot(previous),after=snapshot(current);
 const changes=[];
 let unchanged=0;
 for(const id of [...new Set([...before.rows.keys(),...after.rows.keys()])].sort()){
  const a=before.rows.get(id),b=after.rows.get(id);
  const changed=a&&b?fields.filter(k=>normalize(a,k)!==normalize(b,k)):[];
  if(a&&b&&!changed.length){unchanged++;continue;}
  changes.push({id,state:!a?'added':!b?'missing':'changed',changed,previous:a,current:b});
 }
 function explain(snapshot,scope,id){
  const range=snapshot.ranges.get(JSON.stringify([key({...scope,baseDate:null,baseValue:null}),id]));
  if(range)return {groupId:id,reason:'range-history',ids:range.slice().sort()};
  const excluded=scope.exclusionDetails?.find(x=>x.groupId===id);
  if(!excluded)return {groupId:id,reason:'not-in-scope',ids:[]};
  return {groupId:id,reason:excluded.reason,ids:excluded.statementIds.filter(k=>snapshot.rows.has(k))};
 }
 const samples=[],replacements=[],matched=[];
 for(const k of [...new Set([...before.groups.keys(),...after.groups.keys()])].sort()){
  const a=before.groups.get(k),b=after.groups.get(k);
  const ids=g=>new Set(g?.comparedStatements.map(s=>s.groupId));
  const old=ids(a),now=ids(b);
  const lost=[...old].filter(id=>!now.has(id)).sort();
  const gained=[...now].filter(id=>!old.has(id)).sort();
  const {target,scenario,baseDate,baseValue}=b??a;
  // Matching counts can conceal a return to an older release or a desk change.
  const prior=new Map(a?.comparedStatements.map(s=>[s.groupId,s]));
  if(a&&b&&old.size&&now.size)matched.push(matchedScope(a,b,prior,before.rows,after.rows));
  for(const next of b?.comparedStatements??[]){
   const prev=prior.get(next.groupId);
   if(!prev)continue;
   const delta=instant(next.publishedAt)-instant(prev.publishedAt);
   if(prev.statementId===next.statementId&&delta===0&&prev.institution===next.institution&&prev.value===next.value)continue;
   const reason=prev.institution!==next.institution?'desk':delta<0?'older':delta>0?'newer':'same-time';
   replacements.push({target,scenario,baseDate,baseValue,groupId:next.groupId,reason,prev,next});
  }
  if(!lost.length&&!gained.length)continue;
  samples.push({target,scenario,baseDate,baseValue,previous:old.size,current:now.size,lost,gained,
   lostReasons:lost.map(id=>explain(after,b??a,id)),
   gainedReasons:gained.map(id=>explain(before,a??b,id))});
 }
 return {changes,unchanged,samples,replacements,matched,sourceVerified:false,modelEligible:false};
}

// Compare file contents, not a time series of verified revisions.
function matchedScope(a,b,prior,oldRows,newRows){
 const members=[],excluded=[];
 for(const next of b.comparedStatements){
  const prev=prior.get(next.groupId);
  if(!prev)continue;
  const order=instant(next.publishedAt)-instant(prev.publishedAt);
  const reasons=[];
  if(prev.institution!==next.institution)reasons.push('desk');
  if(order<0)reasons.push('older');
  if(order===0&&(prev.statementId!==next.statementId||prev.value!==next.value))reasons.push('same-time');
  if(order!==0&&prev.statementId===next.statementId)reasons.push('redated');
  const old=oldRows.get(prev.statementId),now=newRows.get(next.statementId);
  const wording=premiseWording([old,now]);
  const evidence={wording,previousText:old.scenarioCondition??null,currentText:now.scenarioCondition??null,
   titleChanged:old.sourceTitle!==now.sourceTitle,urlChanged:old.sourceUrl!==now.sourceUrl};
  if(reasons.length)excluded.push({prev,next,reasons,evidence});
  else members.push({prev,next,evidence});
 }
 for(const rows of [members,excluded])rows.sort((x,y)=>x.next.groupId.localeCompare(y.next.groupId));
 function middle(side,sample=members){
  if(sample.length<2)return null;
  const values=sample.map(x=>x[side].value).sort((x,y)=>x-y),i=Math.floor(values.length/2);
  return values.length%2?values[i]:values[i-1]/2+values[i]/2;
 }
 const exact=members.filter(x=>x.evidence.wording==='same');
 const wording={same:exact.length,different:members.filter(x=>x.evidence.wording==='different').length,
  missing:members.filter(x=>x.evidence.wording==='missing').length,
  previous:middle('prev',exact),current:middle('next',exact)};
 const {target,precision,scenario,baseDate,baseValue}=b;
 return {target,precision,scenario,baseDate,baseValue,members,excluded,wording,
  fullPrevious:a.median,fullCurrent:b.median,previous:middle('prev'),current:middle('next')};
}

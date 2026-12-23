import {readTargetDisplayPacket,afterInstitutionTarget} from './phase2-institution-outlook.mjs';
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
  return {rows:new Map(visible.map(r=>[r.id,r])),groups:new Map(groups.map(g=>[key(g),g]))};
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
 const samples=[],replacements=[];
 for(const k of [...new Set([...before.groups.keys(),...after.groups.keys()])].sort()){
  const a=before.groups.get(k),b=after.groups.get(k);
  const ids=g=>new Set(g?.comparedStatements.map(s=>s.groupId));
  const old=ids(a),now=ids(b);
  const lost=[...old].filter(id=>!now.has(id)).sort();
  const gained=[...now].filter(id=>!old.has(id)).sort();
  const {target,scenario,baseDate,baseValue}=b??a;
  // Matching counts can conceal a return to an older release or a desk change.
  const prior=new Map(a?.comparedStatements.map(s=>[s.groupId,s]));
  for(const next of b?.comparedStatements??[]){
   const prev=prior.get(next.groupId);
   if(!prev)continue;
   const delta=instant(next.publishedAt)-instant(prev.publishedAt);
   if(prev.statementId===next.statementId&&delta===0&&prev.institution===next.institution&&prev.value===next.value)continue;
   const reason=prev.institution!==next.institution?'desk':delta<0?'older':delta>0?'newer':'same-time';
   replacements.push({target,scenario,baseDate,baseValue,groupId:next.groupId,reason,prev,next});
  }
  if(!lost.length&&!gained.length)continue;
  samples.push({target,scenario,baseDate,baseValue,previous:old.size,current:now.size,lost,gained});
 }
 return {changes,unchanged,samples,replacements,sourceVerified:false,modelEligible:false};
}

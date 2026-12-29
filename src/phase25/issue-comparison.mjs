import {trackerDefinitions} from './tracker-model.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {evaluate} from './records.mjs';

const known=new Set(trackerDefinitions.map(d=>d.id));
const period=s=>typeof s==='string'&&(/^\d{4}-\d{2}$/.test(s)?validDay(s+'-01'):validDay(s));

// Compare only metadata frozen on the device. Never reconstruct an earlier
// forecast from today's indicator archive or infer a missing edition.
export function issueRoles(record){
 const {inputs,evidence,events}=record;
 if(record.inputSchema!==1||!Array.isArray(inputs)||!inputs.length||!Array.isArray(evidence)||inputs.length!==evidence.length||
    new Set(inputs).size!==inputs.length||inputs.some(id=>!known.has(id)))return null;
 const byId=new Map(evidence.map(e=>[e?.id,e]));
 const dates=new Map();
 if(events&&!Array.isArray(events.sessions))return null;
 for(const d of events?.sessions??[]){
  if(!validDay(d?.date)||d.date>record.date||!Array.isArray(d.events))return null;
  for(const e of d.events){
   if(!Array.isArray(e?.ids)||!validDay(e.date)||e.date>d.date||typeof e.source!=='string'||!e.source)return null;
   for(const id of e.ids){
    if(!known.has(id))return null;
    const list=dates.get(id)??[];
    list.push([e.source,e.date,e.period??null,d.date]);
    dates.set(id,list);
   }
  }
 }
 const roles=[];
 for(const {id,label} of trackerDefinitions){
  const e=byId.get(id),calendar=dates.get(id)??[];
  if(inputs.includes(id)&&(!e||!period(e.date)||typeof e.source!=='string'||!e.source||typeof e.estimated!=='boolean'))return null;
  const policy=id==='fed_target_range'?events?.policy:null;
  const role=policy?'효력일':e?.mix?'혼합 ASP 가정':e?.valuationProxy?'선행 배수 가정':e?'수치 입력':calendar.length?'발표일':'미사용';
  const source=e?[e.source,e.previousDate,e.date,e.estimated?'추정':'보고'].filter(Boolean).join(' · '):
   policy?[policy.source,policy.effective,'효력'].join(' · '):calendar.map(([s,d])=>s+' '+d+' 발표').join(', ');
  const key=JSON.stringify([role,source,e?.description,e?.reportEstimate,e?.scenario,e?.partial,e?.sign,e?.strength,e?.firstOnly,
   calendar.sort(),policy?.announced,policy?.effective]);
  roles.push({id,label,role,source,key});
 }
 return roles;
}

export function inputChanges(left,right){
 const a=issueRoles(left),b=issueRoles(right);
 if(!a||!b)return null;
 return a.flatMap((v,i)=>v.key===b[i].key?[]:[{id:v.id,label:v.label,before:v,after:b[i]}]);
}

export function pairedIssues(selected,other,history){
 if(selected.symbol!==other.symbol||selected.date!==other.date||selected.model===other.model||
    selected.values[0]!==other.values[0]||selected.values.length!==other.values.length)return null;
 const changes=inputChanges(other,selected);
 if(!changes)return null;
 const left=evaluate(selected,history),right=new Map(evaluate(other,history).map(v=>[v.i,v]));
 const scores=left.flatMap(v=>{
  const p=right.get(v.i);
  return p?.date===v.date?[{i:v.i,date:v.date,actual:v.close,delta:Math.abs(v.error)-Math.abs(p.error)}]:[];
 });
 return {changes,scores};
}

// Restrict the existing paired bins to unambiguous issue pairs before
// applying market trend and outcome filters. Never combine issue revisions.
export function matchedInputs(archive,symbol,model,peer,number){
 if(!peer||peer===model||![0,1].includes(number))return [];
 const days=new Map();
 for(const r of archive){
  if(r.symbol!==symbol||![model,peer].includes(r.model))continue;
  const pair=days.get(r.date)??[];
  pair.push(r);days.set(r.date,pair);
 }
 return [...days.values()].flatMap(pair=>{
  if(pair.length!==2)return [];
  const [a,b]=pair;
  if(a.model===b.model||a.values[0]!==b.values[0]||a.values.length!==b.values.length||
     a.publicationDay!==b.publicationDay||a.reviewed!==b.reviewed||a.rolling!==b.rolling)return [];
  return inputChanges(a,b)?.length===number?pair:[];
 });
}

// Only score horizons where the two frozen paths differ by precisely the
// recorded year multiplier. Never reconstruct predictions from later data.
export function stabilityImpact(selected,other,pair,models){
 if(!pair||pair.changes.length)return null;
 const [stable,base]=selected.stability?[selected,other]:[other,selected];
 if(!((stable.model===models.yearReview&&base.model===models.confirmedMoves)||
      (stable.model===models.yearFollow&&base.model===models.rollingDecline))||
    stable.publicationDay!==base.publicationDay||stable.rolling!==base.rolling||
    stable.symbol!==base.symbol||stable.date!==base.date||stable.values[0]!==base.values[0]||
    stable.values.length!==11||base.values.length!==11||!stable.stability)return null;
 const changed=new Set();
 for(const {session:i,factor} of stable.stability.sessions){
  const expected=base.values[0]+(base.values[i]-base.values[0])*factor;
  if(Math.abs(stable.values[i]-expected)>1e-8)return null;
  if(Math.abs(base.values[i]-stable.values[i])>1e-8)changed.add(i);
 }
 const scores=pair.scores.filter(v=>changed.has(v.i)).map(v=>stable===selected?v.delta:-v.delta);
 return {changed:changed.size,n:scores.length,better:scores.filter(d=>d<0).length,
  mean:scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:null};
}

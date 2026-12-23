// D10 local evidence crosschecks. Supplied declarations are not source verification.
import {readInstitutionPacket} from './phase2-institution-outlook.mjs';
import {buildInstitutionHistory,reviewInstitutionEventTiming} from './phase2-institution-history.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {TRANSITION_KINDS} from './phase2-policy-transition.mjs';
import {readEventRiskPacket} from './phase2-event-risk-study.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const str=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=1000;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,160}$/.test(s);
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&instant(s+'T00:00:00Z')!==null;
const https=s=>{try{const u=new URL(s);return str(s)&&u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const optsOK=o=>o?.consent===true&&instant(o.asOf)!==null;
export const PREMISE_FORMAT='INVESTLAB_INSTITUTION_PREMISES_LOCAL_V1';
const topics=['rates','inflation','growth','earnings','credit','liquidity','valuation','other'];
function premiseOutcome(a,b,connected){
 if(b.record.unit!=='index_points'||b.record.precision!=='day')return {status:'scope'};
 if(!connected)return {status:'unlinked'};
 if(b.outcomeStatus!=='local-comparison-only')return {status:b.outcomeStatus};
 if(a.outcomeStatus!=='local-comparison-only'||a.actualValue!==b.actualValue)return {status:'unconfirmed'};
 const before=Math.abs(a.error),after=Math.abs(b.error);
 if(!Number.isFinite(before)||!Number.isFinite(after))return {status:'unconfirmed'};
 return {status:'paired',close:b.actualValue,before,after,reduction:before-after};
}
// One path per homogeneous history. Never join across conflicting revisions.
function premiseTrail(group,lookup,connected){
 if(group.precision!=='day'||group.unit!=='index_points')return null;
 const entries=group.entries.filter(e=>new Date(instant(e.record.publishedAt)).toISOString().slice(0,10)<group.target);
 if(new Set(entries.map(e=>instant(e.record.publishedAt))).size<3)return null;
 const first=entries[0],last=entries.at(-1);
 const scope={institution:group.institution,groupId:group.groupId,ticker:first.record.ticker,target:group.target,scenario:group.scenario};
 if(entries.some(e=>e.ambiguous))return {...scope,status:'conflict'};
 const changes=topics.map(topic=>{
  const evidence=entries.map(e=>lookup(e.record,topic).evidence);
  if(evidence.some(e=>!e))return {topic,state:'unknown'};
  const revisions=[];
  for(let i=1;i<evidence.length;i++){
   if(evidence[i].premise!==evidence[i-1].premise)revisions.push(entries[i].record.id);
  }
  const state=!revisions.length?'same':evidence[0].premise===evidence.at(-1).premise?'restored':'different';
  return {topic,state,revisions};
 });
 return {...scope,status:'observed',ids:entries.map(e=>e.record.id),changes,outcome:premiseOutcome(first,last,connected)};
}
// Review cues only. Absence in the supplied notes cannot establish omission in an original.
function reviewPremiseError(pair,links){
 const {before,after,outcome,topicAudit,premises}=pair;
 const paired=outcome.status==='paired';
 return {
  signed:paired?[before.value-outcome.close,after.value-outcome.close]:null,
  moves:links??null,
  changed:topicAudit.filter(t=>t.state==='changed').map(t=>t.topic),
  newEvidence:topicAudit.filter(t=>t.beforeStatus==='missing'&&t.afterStatus==='declared').map(t=>t.topic),
  statedReasons:premises.filter(t=>t.after?.revisionReason).map(t=>({topic:t.topic,text:t.after.revisionReason})),
  causeVerified:false
 };
}
export function reviewInstitutionPremises(p,records,opts){
 req(optsOK(opts)&&exact(p,['format','notes'])&&p.format===PREMISE_FORMAT&&Array.isArray(p.notes)&&p.notes.length<=1000,'전망 전제 입력 오류');
 const now=instant(opts.asOf),rows=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true}).filter(r=>instant(r.publishedAt)<=now);
 const notes=new Map();
 const fields=['statementId','topic','premise','revisionReason','sourceUrl','availableAt'];
 for(const n of p.notes){
  const cited=exact(n,[...fields,'riskMentioned','citation'])&&exact(n.citation,['reportId','version','originId'])&&
   token(n.citation.reportId)&&token(n.citation.version)&&token(n.citation.originId);
  const riskDeclared=(cited||exact(n,[...fields,'riskMentioned']))&&typeof n.riskMentioned==='boolean';
  req((exact(n,fields)||riskDeclared)&&str(n.statementId)&&topics.includes(n.topic)&&str(n.premise)&&(n.revisionReason===null||str(n.revisionReason))&&https(n.sourceUrl)&&instant(n.availableAt)!==null,'전제 근거 오류');const k=JSON.stringify([n.statementId,n.topic]);req(!notes.has(k),'동일 발표/주제 중복');notes.set(k,n);}
 // Do not disclose future evidence even through missing/late counts.
 for(const [key,n] of notes)if(instant(n.availableAt)>now)notes.delete(key);
 const result=[],commonCandidates=[],trails=[];
 const citations=reviewCitations(rows,notes);
 const lookup=(r,topic)=>{
  const n=notes.get(JSON.stringify([r.id,topic]));
  const status=!n?'missing':n.sourceUrl!==r.sourceUrl?'source-mismatch':instant(n.availableAt)>instant(r.publishedAt)?'late':'declared';
  return {status,evidence:status==='declared'?{...n}:null};
 };
 for(const ticker of ['NDX','SPX'])for(const unit of ['index_points','return_pct','qualitative']){
  const connected=unit==='index_points'&&opts.market?.ticker===ticker&&opts.market?.consent===true&&Array.isArray(opts.market.rows)&&opts.market.rows.length>0;
  const h=buildInstitutionHistory(rows,{asOf:opts.asOf,ticker,unit,observations:connected?opts.market.rows:[],calendar:opts.calendar});
  const moves=new Map();
  if(connected){
   const timing=reviewInstitutionEventTiming(h,opts.market.rows,{asOf:opts.asOf,threshold:3});
   for(const group of timing.groups)for(const item of group.rows)moves.set(item.recordId,item.links);
  }
  for(const g of h.histories){
   const trail=premiseTrail(g,lookup,connected);
   if(trail)trails.push(trail);
   for(let i=1;i<g.entries.length;i++){
   const a=g.entries[i-1],b=g.entries[i];if(a.ambiguous||b.ambiguous){commonCandidates.push({before:a.record,after:b.record,change:null});continue;}
   const topicsCompared=topics.map(topic=>{
    const before=lookup(a.record,topic),after=lookup(b.record,topic);
    return {topic,before:before.evidence,after:after.evidence,beforeStatus:before.status,afterStatus:after.status,
     state:!before.evidence||!after.evidence?'unknown':before.evidence.premise===after.evidence.premise?'same':'changed'};
   });
   const premises=topicsCompared.filter(x=>x.before||x.after);
   const topicAudit=topicsCompared.map(({topic,beforeStatus,afterStatus,state})=>({topic,beforeStatus,afterStatus,state}));
   const timing=topicsCompared.map(t=>{
    const window=!t.after?(t.afterStatus==='late'?'after-revision':'unknown'):
     instant(t.after.availableAt)<=instant(a.record.publishedAt)?'by-previous':'between';
    const prior=notes.get(JSON.stringify([a.record.id,t.topic]));
    const delayedPrevious=t.beforeStatus==='late'&&instant(prior.availableAt)<=instant(b.record.publishedAt);
    return {topic:t.topic,window,delayedPrevious,reasonDeclared:!!t.after?.revisionReason,changed:t.state==='changed'};
   });
   const pair={before:a.record,after:b.record,change:b.change,premises,topicAudit,timing,outcome:premiseOutcome(a,b,connected),
    coverage:{compared:topicAudit.filter(x=>x.state!=='unknown').length,changed:topicAudit.filter(x=>x.state==='changed').length,unknown:topicAudit.filter(x=>x.state==='unknown').length}};
   pair.diagnosis=reviewPremiseError(pair,moves.get(b.record.id));
   result.push(pair);commonCandidates.push(pair);
  }}
 }
 return {citations,rows:result,trails,commonTopicWindows:commonTopicWindows(commonCandidates),unlinkedNotes:[...notes.values()].filter(n=>!rows.some(r=>r.id===n.statementId)).length,sourceVerified:false,causalityVerified:false,modelEligible:false};
}
// Calendar-month co-occurrence of declared premise changes, not a simultaneous
// risk signal. A group with several pairs in the same bucket is kept out, not
// counted twice or represented by a chosen division/revision.
// An edition can cover several targets or topics, and several editions can
// cite the same original. Keep all references but count that original once.
function reviewCitations(rows,notes){
 const byId=new Map(rows.map(r=>[r.id,r])),editions=new Map(),origins=new Map(),statements=new Map();
 let unlinked=0,mentions=0;
 for(const n of notes.values()){
  const r=byId.get(n.statementId);
  if(!r||r.sourceUrl!==n.sourceUrl||instant(n.availableAt)>instant(r.publishedAt))continue;
  const c=n.citation;
  if(!c){if(n.riskMentioned===true){mentions++;unlinked++;}continue;}
  const key=JSON.stringify([c.reportId,c.version]);
  req(!statements.has(r.id)||statements.get(r.id)===key,'같은 발표의 보고서 또는 판본 불일치');
  statements.set(r.id,key);
  const edition=editions.get(key)??{reportId:c.reportId,version:c.version,ids:new Set(),refs:[]};
  edition.ids.add(r.id);
  const ref={id:r.id,group:r.groupId,division:r.institution,topic:n.topic,origin:c.originId,mentioned:n.riskMentioned};
  edition.refs.push(ref);editions.set(key,edition);
  if(!n.riskMentioned)continue;
  mentions++;
  const linked=origins.get(c.originId)??[];
  linked.push({...ref,reportId:c.reportId,version:c.version});origins.set(c.originId,linked);
 }
 const reports=new Map();
 for(const edition of editions.values()){
  const versions=reports.get(edition.reportId)??[];
  versions.push({...edition,ids:[...edition.ids]});reports.set(edition.reportId,versions);
 }
 return {mentions,unlinked,distinctOrigins:origins.size,repeatReferences:mentions-unlinked-origins.size,
  reports:[...reports].map(([id,versions])=>({id,versions})),
  origins:[...origins].map(([id,refs])=>({id,refs}))};
}

function commonTopicWindows(rows){
 const buckets=new Map();
 for(const x of rows){
  const r=x.after;
  if(r.unit==='qualitative')continue;
  const month=new Date(instant(r.publishedAt)).toISOString().slice(0,7);
  const key=JSON.stringify([month,r.ticker,r.target,r.precision,r.scenario,r.unit,r.unit==='return_pct'?r.baseDate:null,r.unit==='return_pct'?r.baseValue:null]);
  const g=buckets.get(key)??new Map(),a=g.get(r.groupId)??[];a.push(x);g.set(r.groupId,a);buckets.set(key,g);
 }
 return [...buckets].map(([key,groups])=>{
  const [month,ticker,target,precision,scenario,unit,baseDate,baseValue]=JSON.parse(key),selected=[],excluded=[];
  for(const [groupId,a] of groups){
   if(a.length!==1||!Number.isFinite(a[0].change)){excluded.push({groupId,reason:a.length!==1?'multiple-pairs':'numeric-change-unconfirmed',statementIds:[...new Set(a.map(x=>x.after.id))].sort()});continue;}
   selected.push(a[0]);
  }
  const topicsSummary=topics.map(topic=>{
   const members=selected.map(x=>({groupId:x.after.groupId,statementId:x.after.id,previousId:x.before.id,state:x.topicAudit.find(t=>t.topic===topic).state,down:x.change<0}));
   const checked=selected.flatMap(x=>{
    const evidence=x.premises.find(t=>t.topic===topic)?.after;
    return typeof evidence?.riskMentioned==='boolean'?[{id:x.after.id,group:x.after.groupId,mentioned:evidence.riskMentioned,down:x.change<0}]:[];
   });
   const mentions=checked.filter(x=>x.mentioned);
   const risk={checked:checked.length,mentioned:mentions.length,unknown:selected.length-checked.length,
    down:mentions.filter(x=>x.down).length,ids:mentions.map(x=>x.id)};
   return {topic,risk,compared:members.filter(x=>x.state!=='unknown').length,changed:members.filter(x=>x.state==='changed').length,unknown:members.filter(x=>x.state==='unknown').length,downAndChanged:members.filter(x=>x.down&&x.state==='changed').length,downCompared:members.filter(x=>x.down&&x.state!=='unknown').length,members};
  });
  let negative=null;
  if(unit==='return_pct'&&selected.length){
   const before=selected.filter(x=>x.before.value<0).length,after=selected.filter(x=>x.after.value<0).length;
   negative={before,after,n:selected.length,changePP:100*(after-before)/selected.length,
    growthPct:before?100*(after-before)/before:null,
    entrants:selected.filter(x=>x.before.value>=0&&x.after.value<0).map(x=>x.after.id),
    exits:selected.filter(x=>x.before.value<0&&x.after.value>=0).map(x=>x.after.id)};
  }
  const revisions=selected.map(x=>({
   group:x.after.groupId,institution:x.after.institution,previous:x.before.id,id:x.after.id,
   previousAt:x.before.publishedAt,publishedAt:x.after.publishedAt,
   before:x.before.value,after:x.after.value,change:x.change,
   reasons:x.premises.flatMap(p=>{
    const old=p.before?.revisionReason??null,current=p.after?.revisionReason??null;
    return old||current?[{topic:p.topic,old,current}]:[];
   })
  }));
  return {revisions,negative,month,ticker,target,precision,scenario,unit,baseDate,baseValue,receivedGroups:groups.size,comparableGroups:selected.length,downGroups:selected.filter(x=>x.change<0).length,excluded,topics:topicsSummary};
 }).sort((a,b)=>a.month.localeCompare(b.month)||a.target.localeCompare(b.target)||a.scenario.localeCompare(b.scenario));
}
export const RELEASE_FORMAT='INVESTLAB_RELEASE_COMPARE_LOCAL_V1';
const metrics=['PPI','retail-sales','productivity','unit-labor-cost','CPI','PCE','employment','default-rate','FOMC'];
export function reviewRelease(p,opts){
 req(optsOK(opts)&&exact(p,['format','plan','consensus','releases','reactions','forecastChanges'])&&p.format===RELEASE_FORMAT,'발표 연구 형식 오류');
 const now=instant(opts.asOf),a=p.plan;
 req(exact(a,['id','metric','seriesId','period','unit','registeredAt','scheduledAt','expected','operator','threshold','hypothesis','sourceUrl'])&&token(a.id)&&metrics.includes(a.metric)&&token(a.seriesId)&&str(a.period)&&str(a.unit)&&instant(a.registeredAt)!==null&&instant(a.scheduledAt)!==null&&instant(a.registeredAt)<instant(a.scheduledAt)&&instant(a.registeredAt)<=now&&(a.expected===null||Number.isFinite(a.expected))&&['gte','lte'].includes(a.operator)&&Number.isFinite(a.threshold)&&str(a.hypothesis)&&https(a.sourceUrl),'발표 전 연구계획 오류');
 const identity=x=>x.seriesId===a.seriesId&&x.period===a.period&&x.unit===a.unit;
 const versions=p.releases;
 req(Array.isArray(versions)&&versions.length<=50,'발표 빈티지 오류');
 let last=-Infinity;
 for(const [i,v] of versions.entries()){req(exact(v,['seriesId','period','unit','version','kind','value','publishedAt','availableAt','sourceUrl'])&&identity(v)&&v.version===i+1&&v.kind===(i?'revision':'initial')&&Number.isFinite(v.value)&&instant(v.publishedAt)!==null&&instant(v.availableAt)!==null&&instant(v.publishedAt)>last&&instant(v.publishedAt)<=instant(v.availableAt)&&https(v.sourceUrl),'발표 빈티지 순서/단위 오류');last=instant(v.availableAt);}
 const first=versions[0],releaseTime=first?instant(first.publishedAt):null;
 req(!first||instant(a.registeredAt)<releaseTime,'실제 최초 발표 이전 계획 필요');
 const visible=versions.filter(v=>instant(v.availableAt)<=now);
 const initial=visible[0]??null;
 const c=p.consensus;
 req(c===null||exact(c,['seriesId','period','unit','value','availableAt','sourceUrl'])&&identity(c)&&Number.isFinite(c.value)&&instant(c.availableAt)!==null&&https(c.sourceUrl),'컨센서스 규격 오류');
 const consensus=c&&instant(c.availableAt)<Math.min(instant(a.scheduledAt),releaseTime??Infinity)&&instant(c.availableAt)<=now?c:null;
 const compare=v=>({version:v.version,kind:v.kind,value:v.value,publishedAt:v.publishedAt,availableAt:v.availableAt,sourceUrl:v.sourceUrl,vsExpected:a.expected===null?null:v.value-a.expected,vsConsensus:consensus?v.value-consensus.value:null,condition:a.operator==='gte'?v.value>=a.threshold:v.value<=a.threshold});
 req(Array.isArray(p.reactions)&&p.reactions.length<=20&&Array.isArray(p.forecastChanges)&&p.forecastChanges.length<=20,'후속 기록 범위 오류');
 for(const r of p.reactions)req(exact(r,['id','kind','unit','before','after','beforeAt','afterAt','availableAt','sourceUrl'])&&token(r.id)&&['NDX','SPX','yield2y','yield10y'].includes(r.kind)&&r.unit===(r.kind.startsWith('yield')?'percent':'index-points')&&Number.isFinite(r.before)&&Number.isFinite(r.after)&&(r.kind.startsWith('yield')||r.before>0&&r.after>0)&&instant(r.beforeAt)!==null&&instant(r.afterAt)!==null&&instant(r.availableAt)!==null&&instant(r.beforeAt)<instant(r.afterAt)&&instant(r.afterAt)<=instant(r.availableAt)&&https(r.sourceUrl),'시장 반응 형식 오류');
 for(const r of p.forecastChanges)req(exact(r,['id','recordedAt','reason','sourceUrl'])&&token(r.id)&&instant(r.recordedAt)!==null&&str(r.reason)&&https(r.sourceUrl),'전망 수정 형식 오류');
 req(new Set(p.reactions.map(r=>r.id)).size===p.reactions.length&&new Set(p.forecastChanges.map(r=>r.id)).size===p.forecastChanges.length,'후속 기록 중복');
 const reactions=initial?p.reactions.filter(r=>instant(r.beforeAt)<releaseTime&&instant(r.afterAt)>=releaseTime&&instant(r.availableAt)<=now).map(r=>({...r,delta:r.kind.startsWith('yield')?100*(r.after-r.before):100*(r.after/r.before-1),deltaUnit:r.kind.startsWith('yield')?'bp':'percent'})):[];
 const forecastChanges=initial?p.forecastChanges.filter(r=>instant(r.recordedAt)>=instant(initial.availableAt)&&instant(r.recordedAt)<=now):[];
 return {plan:{...a},consensus,initial:initial?compare(initial):null,revisions:visible.slice(1).map(compare),reactions,forecastChanges,sourceVerified:false,registeredTimeVerified:false,causalityVerified:false,modelEligible:false};
}
// Only earlier same-kind cases, outcomes known before selected announcement. No similarity score.
export function findEarlierPolicyCases(review,selectedId){
 const selected=review?.cases?.find(c=>c.id===selectedId);if(!selected||selected.status==='future-publication')return [];
 const cutoff=instant(selected.publishedAt),parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(cutoff)).map(p=>[p.type,p.value])),d=parts.year+'-'+parts.month+'-'+parts.day;
 return review.cases.filter(c=>c.id!==selectedId&&c.kind===selected.kind&&TRANSITION_KINDS.includes(c.kind)&&instant(c.publishedAt)<cutoff&&(!c.firstAffectedDate||c.firstAffectedDate<d)&&['observed','incomplete'].includes(c.status)).sort((a,b)=>instant(b.publishedAt)-instant(a.publishedAt)).slice(0,10).map(c=>({id:c.id,kind:c.kind,preCloseDate:c.preCloseDate,pre:c.pre??null,publishedAt:c.publishedAt,windows:c.windows.filter(w=>w.status==='observed'&&day(w.endDate)&&w.endDate<d),sourceUrl:c.sourceUrl}));
}
export const RISK_PATH_FORMAT='INVESTLAB_RISK_PATH_LOCAL_V1';
export const RISK_PATHS=Object.freeze([
 ['ai-capex','AI 투자·부채',['R04','R05','R07'],['I13','I16','I17','I21']],
 ['infrastructure','결제·인프라 장애',['R12','R13','R16'],['I32','I33','I34','I35','I40']],
 ['semiconductor','반도체 공급망',['R05','R15','R16'],['I16','I39','I40']],
 ['oil','원유 가격 충격',['R06','R15'],['I20','I37']],
 ['fed','연준 정책 오류',['R01','R02','R04'],['I02','I06','I07','I08','I13']],
 ['europe','유럽 재정·국채',['R10','R14'],['I28','I29','I36']],
 ['treasury','미국 국채 위험',['R02','R13','R14'],['I08','I09','I35','I36']],
 ['climate','기후·원자재',['R15','R16'],['I37','I38','I39','I40']]
]);
export function reviewRiskPaths(p,opts){
 req(optsOK(opts)&&exact(p,['format','cutoff','risk','paths'])&&p.format===RISK_PATH_FORMAT&&instant(p.cutoff)!==null&&instant(p.cutoff)<=instant(opts.asOf)&&Array.isArray(p.paths)&&p.paths.length<=8,'위험 경로 형식 오류');
 const risk=readEventRiskPacket(p.risk,{consent:true}),s=buildRiskTimeline(risk.records,{bindings:risk.bindings,checkpoints:[{label:'cutoff',asOf:p.cutoff}]}).snapshots[0];
 const use=new Map(),seen=new Set();
 const paths=p.paths.map(x=>{const k=RISK_PATHS.find(v=>v[0]===x.id);req(k&&!seen.has(x.id)&&exact(x,['id','hypothesis','transmission','mitigation','positive','conditions'])&&['hypothesis','transmission','mitigation','positive'].every(v=>str(x[v]))&&Array.isArray(x.conditions)&&x.conditions.length>=1&&x.conditions.length<=4*k[3].length,'경로 가설 오류');seen.add(x.id);
  req(new Set(x.conditions.map(v=>JSON.stringify([v.indicatorId,v.role]))).size===x.conditions.length,'경로 지표·역할 중복');
  const conditions=x.conditions.map(v=>{req(exact(v,['indicatorId','direction','role'])&&k[3].includes(v.indicatorId)&&['increasing','decreasing','unchanged'].includes(v.direction)&&['leading','transmission','mitigation','counter'].includes(v.role),'지표 및 역할 오류');const a=s.indicators.find(i=>i.id===v.indicatorId),known=a.status==='available-for-review'&&a.rawDirection!==null;const key=known?JSON.stringify([a.sourceId,a.latest.evidenceRef,a.latest.observationDate,a.latest.versionId]):null;
   if(key){if(!use.has(key))use.set(key,new Set());use.get(key).add(x.id);}
   return {...v,label:CORE_INDICATORS.find(i=>i.id===v.indicatorId).label,state:known?(a.rawDirection===v.direction?'match':'different'):'unknown',evidence:known?a.latest:null,evidenceKey:key};});
  // One declared indicator may serve multiple roles, but is not independent evidence.
  const reusedIndicators=k[3].map(indicatorId=>({indicatorId,roles:conditions.filter(c=>c.indicatorId===indicatorId).map(c=>c.role)})).filter(x=>x.roles.length>1);
  const uniqueEvidenceCount=new Set(conditions.map(c=>c.evidenceKey).filter(key=>key!==null)).size;
  return {...x,label:k[1],domains:k[2],conditions,reusedIndicators,uniqueEvidenceCount};
 });
 return {cutoff:p.cutoff,paths,uniqueEvidenceCount:use.size,sharedEvidence:[...use.entries()].filter(([,v])=>v.size>1).map(([key,v])=>({key,paths:[...v]})),sourceVerified:false,causalityVerified:false,impact:null,modelEligible:false};
}

 // Explicit source-declared direction, never inferred from numeric targets or prose.
export const DIRECTION_FORMAT='INVESTLAB_INSTITUTION_DIRECTION_LOCAL_V1';
export function reviewInstitutionDirections(p,records,opts){
 req(optsOK(opts)&&exact(p,['format','notes'])&&p.format===DIRECTION_FORMAT&&Array.isArray(p.notes)&&p.notes.length<=1000,'방향·근거 입력 오류');
 const cutoff=instant(opts.asOf),rows=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true}),notes=new Map();
 for(const n of p.notes){
  const keys=['statementId','direction','directionQuote','basis','conditions','uncertainty','sourceUrl','availableAt'];
  const extended=exact(n,[...keys,'allocationOutlook','industryOutlook']);
  req((exact(n,keys)||extended&&['allocationOutlook','industryOutlook'].every(k=>n[k]===null||str(n[k])))&&str(n.statementId)&&[null,'up','neutral','down'].includes(n.direction)&&['directionQuote','basis','conditions','uncertainty'].every(k=>n[k]===null||str(n[k]))&&https(n.sourceUrl)&&instant(n.availableAt)!==null,'방향 근거 형식 오류');
  req(!notes.has(n.statementId),'동일 발표 방향 근거 중복');notes.set(n.statementId,n);
 }
 const visible=rows.filter(r=>instant(r.publishedAt)<=cutoff),counts={up:0,neutral:0,down:0,unclassified:0},result=[];
 for(const r of visible){
  const n=notes.get(r.id),reason=!n?'missing':n.sourceUrl!==r.sourceUrl?'source-mismatch':instant(n.availableAt)>instant(r.publishedAt)?'late':null;
  const evidence=reason?null:{...n},direction=evidence?.direction&&evidence.directionQuote?evidence.direction:'unclassified';
  counts[direction]++;result.push({record:r,direction,evidence,status:reason??(direction==='unclassified'?'not-explicit':'declared')});
 }
 result.sort((a,b)=>instant(b.record.publishedAt)-instant(a.record.publishedAt)||a.record.id.localeCompare(b.record.id));
 return {rows:result,counts,unlinkedNotes:[...notes.values()].filter(n=>!rows.some(r=>r.id===n.statementId)).length,futureStatements:rows.length-visible.length,sourceVerified:false,directionVerified:false,modelEligible:false};
}

 // Explicit source-published numerical ranges and dated points only; no interpolation or synthetic path.
export const PUBLISHED_PATH_FORMAT='INVESTLAB_INSTITUTION_PUBLISHED_PATH_LOCAL_V1';
export function reviewInstitutionPublishedPaths(p,records,opts){
 req(optsOK(opts)&&exact(p,['format','notes'])&&p.format===PUBLISHED_PATH_FORMAT&&Array.isArray(p.notes)&&p.notes.length<=1000,'발표 경로 입력 오류');
 const cutoff=instant(opts.asOf),rows=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true}),byId=new Map(rows.map(r=>[r.id,r])),seen=new Set(),result=[];
 const bound=v=>Number.isFinite(v)&&v>0;
 for(const n of p.notes){
  req(exact(n,['statementId','sourceUrl','availableAt','unit','sourceQuote','points','ranges'])&&str(n.statementId)&&https(n.sourceUrl)&&instant(n.availableAt)!==null&&n.unit==='index_points'&&str(n.sourceQuote)&&Array.isArray(n.points)&&n.points.length<=252&&Array.isArray(n.ranges)&&n.ranges.length<=252&&n.points.length+n.ranges.length>0,'발표 경로 형식 오류');
  req(!seen.has(n.statementId),'동일 발표 경로 중복');seen.add(n.statementId);
  const r=byId.get(n.statementId);let reason=!r?'unlinked':instant(r.publishedAt)>cutoff?'future-publication':r.unit!=='index_points'?'unit-mismatch':n.sourceUrl!==r.sourceUrl?'source-mismatch':instant(n.availableAt)>instant(r.publishedAt)?'late-evidence':null;
  const targetEnd=r?r.precision==='day'?r.target:r.precision==='month'?new Date(Date.UTC(Number(r.target.slice(0,4)),Number(r.target.slice(5,7)),0)).toISOString().slice(0,10):r.target+'-12-31':null;
  const publishedDay=r?new Date(instant(r.publishedAt)).toISOString().slice(0,10):null;
  let last='';
  for(const x of n.points){req(exact(x,['date','value'])&&day(x.date)&&x.date>last&&bound(x.value),'발표 경로 일자 또는 수치 오류');last=x.date;if(!reason&&(x.date<publishedDay||x.date>targetEnd))reason='outside-target';}
  last='';
  for(const x of n.ranges){req(exact(x,['start','end','low','high'])&&day(x.start)&&day(x.end)&&x.start<=x.end&&x.start>last&&bound(x.low)&&bound(x.high)&&x.low<=x.high,'발표 범위 일자 또는 수치 오류');last=x.start;if(!reason&&(x.start<publishedDay||x.end>targetEnd))reason='outside-target';}
  if(!reason&&r.precision==='day'&&n.points.some(x=>x.date===r.target&&x.value!==r.value))reason='target-value-mismatch';
  if(!reason&&r.precision==='day'&&n.ranges.some(x=>x.start<=r.target&&x.end>=r.target&&(r.value<x.low||r.value>x.high)))reason='target-value-mismatch';
  result.push({statementId:n.statementId,record:r&&instant(r.publishedAt)<=cutoff?r:null,status:reason??'declared-local',evidence:reason?null:{sourceUrl:n.sourceUrl,availableAt:n.availableAt,sourceQuote:n.sourceQuote,unit:n.unit,points:n.points.map(x=>({...x})),ranges:n.ranges.map(x=>({...x}))}});
 }
 return {rows:result,sourceVerified:false,modelEligible:false,generatedPath:null};
}

// Explicit first-public-availability declaration, distinct from publication and archive time.
export const AVAILABILITY_FORMAT='INVESTLAB_INSTITUTION_AVAILABILITY_LOCAL_V1';
export function reviewInstitutionAvailability(p,records,opts){
 req(optsOK(opts)&&exact(p,['format','notes'])&&p.format===AVAILABILITY_FORMAT&&Array.isArray(p.notes)&&p.notes.length<=1000,'자료 가용시각 형식 오류');
 const cutoff=instant(opts.asOf),rows=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true}),notes=new Map();
 for(const n of p.notes){req(exact(n,['statementId','sourceUrl','publishedAt','availableAt','evidenceRef'])&&str(n.statementId)&&https(n.sourceUrl)&&instant(n.publishedAt)!==null&&instant(n.availableAt)!==null&&str(n.evidenceRef),'가용시각 근거 오류');req(!notes.has(n.statementId),'동일 발표 가용시각 중복');notes.set(n.statementId,n);}
 const visible=rows.filter(r=>instant(r.publishedAt)<=cutoff),result=visible.map(record=>{
  const n=notes.get(record.id),status=!n?'missing':n.sourceUrl!==record.sourceUrl?'source-mismatch':instant(n.publishedAt)!==instant(record.publishedAt)?'publication-mismatch':instant(n.availableAt)<instant(record.publishedAt)?'before-publication':instant(n.availableAt)>cutoff?'after-cutoff':'declared-local';
  return {record,status,evidence:status==='declared-local'?{...n}:null,firstAvailabilityVerified:false,modelEligible:false};
 });
 return {rows:result,unlinkedNotes:[...notes.values()].filter(n=>!rows.some(r=>r.id===n.statementId)).length,futureStatements:rows.length-visible.length,sourceVerified:false,firstAvailabilityVerified:false,modelEligible:false};
}



// Explicit statements only. Never turn a lower target or a missing note into a warning.
export const DROP_FORMAT='INVESTLAB_INSTITUTION_DROP_LOCAL_V1';
export function reviewInstitutionWarnings(packet,records,opts){
 req(optsOK(opts)&&exact(packet,['format','ticker','threshold','statements'])&&packet.format===DROP_FORMAT&&
  ['NDX','SPX'].includes(packet.ticker)&&[3,5].includes(packet.threshold)&&Array.isArray(packet.statements)&&
  packet.statements.length>0&&packet.statements.length<=1000,'급락 경고 자료 형식 확인');
 const {market,asOf,calendar}=opts,{ticker,threshold}=packet;
 req(market?.consent===true&&market.ticker===ticker&&Array.isArray(market.rows)&&market.rows.length,'같은 지수의 종가 자료와 동의 필요');
 const history=buildInstitutionHistory(records,{asOf,ticker,unit:'index_points',observations:market.rows,calendar});
 const timing=reviewInstitutionEventTiming(history,market.rows,{asOf,threshold});
 const supplied=new Map(),seen=new Set();
 for(const s of packet.statements){
  req(exact(s,['id','sourceUrl','publishedAt','availableAt','warning','basis'])&&str(s.id)&&!seen.has(s.id)&&
   https(s.sourceUrl)&&instant(s.publishedAt)!==null&&instant(s.availableAt)!==null&&typeof s.warning==='boolean'&&str(s.basis),'경고 기록의 중복·시각·명시 근거 확인');
  seen.add(s.id);
  if(instant(s.availableAt)<=instant(asOf))supplied.set(s.id,s);
 }
 const byId=new Map(history.histories.flatMap(h=>h.entries.map(e=>[e.record.id,e.record])));
 const groups=timing.groups.map(g=>{
  const rows=g.rows.map(r=>{
   const s=supplied.get(r.recordId),original=byId.get(r.recordId);
   const down=r.links.find(x=>x.direction==='down');
   const status=!s?'unknown':s.sourceUrl!==original.sourceUrl||instant(s.publishedAt)!==instant(r.publishedAt)?'mismatch':
    instant(s.availableAt)>instant(r.publishedAt)?'late':
    down.overlap?'overlap':down.prior?'after-drop':r.window.pending?'pending':
    !r.window.nextIntervals?'no-followup':down.next?s.warning?'advance':'miss':'unobserved';
   const bound=s&&!['mismatch','late'].includes(status);
   return {id:r.recordId,role:r.role,publishedAt:r.publishedAt,target:r.target,status,
    warning:bound?s.warning:null,basis:bound?s.basis:null,prior:down.prior?.date??null,
    overlap:down.overlap?.date??null,next:down.next?.date??null,lead:status==='advance'?down.leadCalendarDays:null,
    intervals:r.window.nextIntervals};
  });
  const parts=['first-supplied','revision'].map(role=>{
   const subset=rows.filter(r=>r.role===role);
   const events=subset.filter(r=>r.status==='advance'||r.status==='miss');
   const hits=events.filter(r=>r.status==='advance').length;
   return {role,total:subset.length,hits,n:events.length,rate:events.length?hits/events.length:null,
    dates:new Set(events.map(r=>r.next)).size};
  });
  return {institution:g.institution,groupId:g.groupId,scenario:g.scenario,excluded:g.excluded,parts,rows};
 });
 return {ticker,threshold,groups,sourceVerified:false,modelEligible:false};
}

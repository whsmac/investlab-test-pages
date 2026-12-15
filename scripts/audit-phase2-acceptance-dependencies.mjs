// Development-only dependency routing; no approval inferred from a confirmed requirement.
const need=(ok,m)=>{if(!ok)throw Error(m)};
export function reviewAcceptanceDependencies(r,q,p){
 need(p?.format==='INVESTLAB_RESIDUAL_ACCEPTANCE_DEPENDENCIES_V1'&&p.sourceCommit==='7e721fb97b7e89b7f99f00d46fc688b0a9cd10e2'&&p.sourcePath==='docs/phase2/residual-work-routing-20261215.json'&&p.reviewDate==='2026-12-15','manifest identity');
 need(p.actualAcceptanceVerified===false&&p.executionAuthorized===false&&p.modelEligible===false&&q.actualAcceptanceVerified===false&&q.modelEligible===false&&r.accepted===0,'closed gates');
 const expected={total:587,partial:535,unconfirmed:51,superseded:1,accepted:0,operationalDeferred:57};
 need(Object.entries(expected).every(([k,v])=>r[k]===v&&p.canonical[k]===v),'canonical count');
 need(q.totalRequirements===587&&q.unconfirmed===51&&q.operationalDeferred===57&&q.items.every(x=>x.actualComplete===false&&x.executionAuthorized===false),'queue gate');
 const defs=[{"id":"source-evidence","route":"source-and-empirical","condition":"existing permitted source recovery, exact definition and vintage, rights, preregistered independent empirical evaluation","approval":"new collection only by separate bounded authorization","kind":"evidence"},{"id":"collection","route":"collection-approval-blocked","condition":"source-specific rights, collection scope, actual success/failure and manual fallback","approval":"separate collection execution approval; recurring excluded","kind":"execution"},{"id":"local-acceptance","route":"local-integration-review","condition":"current code checkpoint, actual source and acceptance evidence for each requirement","approval":"separate approval for actual processing, delivery or private access","kind":"evidence"},{"id":"model","route":"approval-blocked","group":"P5-model-gate","condition":"independent empirical validation, comparison with baseline, explicit model release gate","approval":"model application approval","kind":"execution"},{"id":"storage","route":"approval-blocked","group":"P6-storage-approval","condition":"schema and permissions review, backup/restore, isolation and device acceptance","approval":"actual DB/server changes approval","kind":"execution"},{"id":"portfolio","route":"approval-blocked","group":"P7-private-portfolio","condition":"authorized private read-only holdings and cash, isolated scenario validation","approval":"private portfolio access approval; no trade or ledger mutation","kind":"execution"},{"id":"device","route":"device-followup","condition":"17-26 native share menu later; 17-27 keyboard dictation Pilot, audio later; 17-32 real-time AI voice later","approval":"actual device testing and any new integration, permissions or cost separately approved","kind":"device"}];
 const by=new Map(r.items.map(x=>[x.id,x])),seen=new Set();
 need(by.size===51&&r.items.length===51&&q.items.length===51&&new Set(q.items.map(x=>x.id)).size===51&&q.items.every(x=>by.has(x.id)&&x.route===by.get(x.id).route),'queue identity');
 need(p.groups.length===defs.length&&Object.keys(p.counts).length===defs.length,'group count');
 const groups=defs.map((d,i)=>{
  const g=p.groups[i],ids=r.items.filter(x=>x.route===d.route&&(!d.group||x.group===d.group)).map(x=>x.id);
  need(Object.entries(d).every(([k,v])=>g[k]===v)&&JSON.stringify(g.ids)===JSON.stringify(ids)&&p.counts[d.id]===ids.length,'group definition');
  for(const id of ids){need(!seen.has(id),'overlap');seen.add(id);}
  return {...g,ids:[...ids],actualComplete:false,executionAuthorized:false};
 });
 need(seen.size===51,'coverage');
 const local=q.localIntegrationCheckpoint;need(local?.actualAcceptanceVerified===false&&local.executionAuthorized===false&&local.modelEligible===false&&local.requirements.length===5,'local checkpoint');
 const localRecheckIds=local.requirements.filter(x=>x.nextStep==='recheck-changed-local-files').map(x=>x.id);
 return {groups,counts:{...p.counts},localRecheckIds,allRequirements:587,unconfirmed:51,actualAcceptanceVerified:false,executionAuthorized:false,modelEligible:false,operationalDeferred:57,requests:0,databaseWrites:0};
}

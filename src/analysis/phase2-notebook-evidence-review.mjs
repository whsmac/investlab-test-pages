// Read-only local notebook review, using records already validated by reviewNotebook.
// A text/source declaration match is not evidence authentication or causal analysis.
const fields=['domainId','sourceUrl','sourceVersion','publishedAt','availableAt','claim','stance'];
const signature=e=>JSON.stringify(fields.map(k=>e[k]));
const sameClaim=(a,b)=>a.domainId===b.domainId&&a.claim===b.claim;
const opposite=(a,b)=>['supports','contradicts'].includes(a.stance)&&['supports','contradicts'].includes(b.stance)&&a.stance!==b.stance;
const sameSource=(a,b)=>a.sourceUrl===b.sourceUrl&&a.sourceVersion===b.sourceVersion;
export function notebookEvidenceReview(records,{consent=false}={}){
 const empty={rows:[],pendingCount:0,linkedCount:0,withoutBaseline:0,sourceVerified:false,automaticCausalAnalysis:false,modelEligible:false,sharedPublished:false};
 if(consent!==true)return empty;
 const rows=[];let pendingCount=0,linkedCount=0,withoutBaseline=0;
 for(const r of records){
  const links=r.versions.filter(v=>v.processRef),first=links[0],latest=links.at(-1);
  if(!latest){withoutBaseline++;continue;}
  const p=latest.processRef.packet;
  const declared=new Map();
  for(const v of r.versions){
   if(v.version<=first.version&&Date.parse(v.recordedAt)<=Date.parse(first.processRef.asOf))continue;
   for(const e of v.evidence){
    const key=signature(e);
    if(!declared.has(key))declared.set(key,{e,notebookVersion:v.version,recordedAt:v.recordedAt});
   }
  }
  for(const {e,notebookVersion,recordedAt} of declared.values()){
   const exact=p.evidence.filter(x=>signature(x)===signature(e));
   const claim=p.evidence.filter(x=>sameClaim(e,x));
   const matches=exact.length?exact:claim;
   const ids=new Set(matches.map(x=>x.id));
   const stages=Object.entries(p.stages).filter(([,s])=>s.evidenceIds.some(id=>ids.has(id))).map(([id])=>id);
   const status=exact.length?'linked-declaration':claim.some(x=>opposite(e,x)&&sameSource(e,x))?'source-stance-conflict':claim.some(x=>opposite(e,x))?'opposed-declaration':claim.length?'same-claim-context':p.evidence.some(x=>x.domainId===e.domainId)?'domain-only':'new-unlinked';
   if(exact.length)linkedCount++;else pendingCount++;
   rows.push({researchId:r.id,title:r.title,event:{...r.event},recordStatus:r.status,notebookVersion,recordedAt,baselineNotebookVersion:latest.version,processVersion:latest.processRef.version,processAsOf:latest.processRef.asOf,evidenceId:e.id,domainId:e.domainId,sourceUrl:e.sourceUrl,sourceVersion:e.sourceVersion,publishedAt:e.publishedAt,availableAt:e.availableAt,claim:e.claim,stance:e.stance,status,stages,sourceVerified:false});
  }
 }
 return {...empty,rows,pendingCount,linkedCount,withoutBaseline};
}

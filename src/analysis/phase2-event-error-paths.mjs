// Retrospective links from the current filtered view only. No causal scoring.
export function eventErrorPaths(event,errors){
 const groups=new Map();
 for(const r of errors){
  if(!r.related.some(x=>x.key===event.key))continue;
  const key=JSON.stringify([r.modelId,r.seriesId,r.version]);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(r);
 }
 const paths=[];
 for(const records of groups.values()){
  records.sort((a,b)=>a.date.localeCompare(b.date));
  const items=records.map(r=>({
   ...r,lagDays:(Date.parse(r.date)-Date.parse(event.date))/86400000,
   position:event.date<=r.previousDate?'prior':event.date===r.date?'same':'between',
   confirmation:event.confirmationDate>r.date?'later':event.confirmationDate===r.date?'same':'earlier',
   snapshot:event.sourceAsOf>r.date?'later':event.sourceAsOf===r.date?'same':'earlier'
  }));
  const first=items[0],largest=items.reduce((a,b)=>b.increasePctPoints>a.increasePctPoints+1e-9?b:a);
  paths.push({first,largest,items});
 }
 paths.sort((a,b)=>a.first.date.localeCompare(b.first.date)||a.first.seriesId.localeCompare(b.first.seriesId)||a.first.version-b.first.version);
 return {paths,total:paths.reduce((n,x)=>n+x.items.length,0),causalityVerified:false,availabilityVerified:false};
}

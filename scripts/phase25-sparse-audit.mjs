// Only coverage counts, never measure conditional returns by indicator.
export function sparseAudit(full,width,run,readers){
 return ['cdx_hy','srf'].map(id=>{
  const read=readers.get(id);
  let eligible=0,direct=0,closest,first,last;
  for(let i=width-1;i+20<full.length;i++){
   const origin=full[i].date,pair=read(origin);
   if(!pair)continue;
   if(pair.previousDate>=pair.date||pair.date>=origin||pair.published!==origin||!pair.estimated)
    throw Error('방향 시점 확인 '+origin);
   const v=run(full.slice(i+1-width,i+1),20);
   const used=v.inputs.find(x=>x.id===id),x=used??v.held.find(x=>x.id===id);
   if(!x||x.source!==pair.source||x.date!==pair.date)throw Error('출처 연결 확인');
   const evidence={origin,observed:x.date,previous:x.previousDate,comparable:x.comparable,minimum:v.minimum};
   eligible++;
   if(used&&v.predicted!=null){
    if(x.comparable<v.minimum)throw Error('최소 비교 확인');
    direct++;first??=evidence;last=evidence;
   }else if(!closest||v.minimum-x.comparable<=closest.minimum-closest.comparable)closest=evidence;
  }
  if(!eligible)throw Error('기준일 관측 누락');
  return {id,eligible,direct,first,last,closest,source:read((last??closest).origin).source};
 });
}

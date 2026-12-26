// Existing reviewed Board H.6 releases only. Same edition/history projection as
// phase2-stored-release-display.mjs @7f086949; no second reader, source collection or storage.
export function buildBoardM2EditionHistory(releases){
 const histories=new Map(),editions=[];
 for(const release of releases){
  const rows=release.rows.map(([month,value])=>{
   const entries=histories.get(month)??[],prior=entries.at(-1);
   const row={month,value,priorValue:prior?.value??null,priorRelease:prior?.releaseDate??null,
    comparison:!prior?'new-to-stored-history':prior.value===value?'unchanged':'revised'};
   entries.push({...row,releaseDate:release.releaseDate,sourceUrl:release.sourceUrl});
   histories.set(month,entries);return row;
  });
  editions.push({releaseDate:release.releaseDate,sourceUrl:release.sourceUrl,rows});
 }
 return {editions,monthHistories:[...histories].sort(([a],[b])=>a.localeCompare(b)).map(([month,entries])=>({month,entries}))};
}
export function m2EditionView(history,{releaseDate,month}={}){
 const editions=history?.editions||[],choice=releaseDate?editions.find(r=>r.releaseDate===releaseDate):editions.at(-1);
 if(!choice)return {status:'보류',edition:null,months:[],monthHistory:[],releaseDates:[]};
 const months=(history.monthHistories||[]).filter(r=>r.entries.some(e=>e.releaseDate<=choice.releaseDate));
 const selected=month&&months.find(r=>r.month===month)||months.at(-1);
 return {status:'보존 발표본 비교',edition:choice,releaseDates:editions.map(r=>r.releaseDate),
  months:months.map(r=>r.month),month:selected?.month||null,monthHistory:selected?.entries.filter(e=>e.releaseDate<=choice.releaseDate)||[]};
}

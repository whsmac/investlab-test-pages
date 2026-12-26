// Shared selection of already validated, immutable editions. No new read or storage.
export const LATEST_EDITION='latest';
export const editionKey=r=>JSON.stringify([r.asOf,r.version]);
export function selectKnownEdition(valid,selection=LATEST_EDITION){
 const ordered=valid.slice().sort((a,b)=>b.asOf.localeCompare(a.asOf)||Date.parse(b.collectedAt)-Date.parse(a.collectedAt));
 const history=ordered.map(({asOf,collectedAt,version,sourceUrl})=>({asOf,collectedAt,version,sourceUrl,key:editionKey({asOf,version})}));
 if(!ordered.length)return {edition:null,history:[],detail:'보존 판본 없음',historical:false,selection};
 // No ambiguous current or earlier edition can become a selected original by insertion order.
 const times=new Set();
 for(const r of ordered){const k=JSON.stringify([r.asOf,Date.parse(r.collectedAt)]);if(times.has(k))return {edition:null,history:[],detail:'가용시각 동일 판본 충돌',historical:false,selection};times.add(k);}
 const edition=selection===LATEST_EDITION?ordered[0]:ordered.find(r=>editionKey(r)===selection);
 if(!edition)return {edition:null,history,detail:'선택 판본 미확인 · 최신 보존판 또는 다른 판본을 선택하세요',historical:false,selection};
 return {edition,history,historical:editionKey(edition)!==editionKey(ordered[0]),selection,detail:null};
}

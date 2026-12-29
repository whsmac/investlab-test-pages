import {sessionComparison} from './session-comparison.mjs';
import {readAccountHistory} from '../market/phase15-account-history.mjs';
import {readPrivateArchive} from '../market/phase15-private-archive.mjs';
import {createPhase15LocalReaders} from '../market/phase15-local-readers.mjs';
import {createLocalFileBatch} from '../market/phase15-local-file-batch.mjs';
import {normalizedExistingLimitedFacts} from '../market/phase15-local-cumulative-compare.mjs';
import {compareLocalHistory} from '../market/phase15-local-history-compare.mjs';

async function owner(client,current){
 if(!current())throw Error('조회 중단');
 const {data,error}=await client.auth.getUser();
 if(error||!current()||!data?.user?.id||data.user.is_anonymous)throw Error('본인 확인 필요');
 return data.user.id;
}

async function history(client,current,id){
 const files=await readAccountHistory(client,current,id);
 if(!current()||!files?.length)throw Error('이력 미확인');
 const r=createPhase15LocalReaders({fetcher:async()=>{throw Error('외부 조회 금지')}});
 const batch=createLocalFileBatch({readers:r.readers});
 await batch.open(files);
 const readers=[r.localDjiaReader,...r.localGiwReaders.values(),...r.localFredReaders.values(),
  ...r.localNqSentimentReaders.values(),r.localNqYahooReader,r.localBtcEtfReader,r.localNasdaqReader,r.localVixReader];
 return readers.flatMap(reader=>reader.nativeHistory());
}

// Keep original editions separate. Return only aggregates, never prices or model inputs.
export async function archiveAudit(client,current,market){
 const id=await owner(client,current);
 // Pin both readers to the same verified session, including intermediate checks.
 const scoped={from:table=>client.from(table),auth:{getUser:async()=>{
  if(await owner(client,current)!==id)throw Error('계정 변경');
  return {data:{user:{id}}};
 }}};
 const [stored,native]=await Promise.allSettled([
  readPrivateArchive(scoped,{consent:true,isCurrent:current,includeOfficial:true,includeM2:true}),
  history(scoped,current,id)
 ]);
 if(await owner(client,current)!==id)throw Error('계정 변경');
 const archive=stored.value;
 const counts=archive&&{total:archive.items.size,partial:archive.partial.length,failed:archive.failed.length,
  limited:[...archive.items.values()].filter(x=>x.modelEligible===false).length};
 const facts=archive?normalizedExistingLimitedFacts(archive.items,archive.supplemental.facts):[];
 const groups=native.value&&compareLocalHistory(facts,native.value).groups.map(g=>({
  source:g.source,edition:g.edition,first:g.first,last:g.last,count:g.sourceRows,reason:g.reason,
  same:g.counts?.same,different:g.counts?.different,held:g.sourceHeld
 }));
 return {counts,groups,comparison:market&&native.value?sessionComparison(market,native.value):null};
}

import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {readFileSync} from 'node:fs';
import {buildTrackerSourceGapRegister} from '../src/market/phase15-tracker-source-gap-register.mjs';
try{
 const raw=JSON.parse(readFileSync(0,'utf8')),knownAt=new Date().toISOString();
 const input=Array.isArray(raw)&&process.argv[2]!=='--history'?mergePublicResearchHistory(raw,{knownAt}):raw;
 if(process.argv[2]==='--history')console.log(JSON.stringify(mergePublicResearchHistory(input,{knownAt}),null,2));
 else {const prepare=process.argv[2]==='--source-queue'?preparePublicSourceQueue:buildTrackerSourceGapRegister;console.log(JSON.stringify(prepare({knownAt,...(input?.format==='P15_PUBLIC_REVIEW_HISTORY_1'?{publicHistory:input}:{publicResearch:input})}),null,2));}
}catch{console.error('지표별 미확보 사유 기록 오류');process.exitCode=1;}

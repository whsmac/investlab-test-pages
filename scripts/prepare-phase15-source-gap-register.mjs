import {mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {readFileSync} from 'node:fs';
import {buildTrackerSourceGapRegister} from '../src/market/phase15-tracker-source-gap-register.mjs';
try{
 const input=JSON.parse(readFileSync(0,'utf8')),knownAt=new Date().toISOString();
 if(process.argv[2]==='--history')console.log(JSON.stringify(mergePublicResearchHistory(input,{knownAt}),null,2));
 else console.log(JSON.stringify(buildTrackerSourceGapRegister({knownAt,...(input?.format==='P15_PUBLIC_REVIEW_HISTORY_1'?{publicHistory:input}:{publicResearch:input})}),null,2));
}catch{console.error('지표별 미확보 사유 기록 오류');process.exitCode=1;}

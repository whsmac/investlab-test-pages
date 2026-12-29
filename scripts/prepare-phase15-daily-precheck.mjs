import {mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {readFileSync} from 'node:fs';
import {prepareDailyPrecheck} from '../src/market/phase15-daily-precheck.mjs';
try{
 const input=JSON.parse(readFileSync(0,'utf8')),preparedAt=new Date().toISOString();
 const publicResearch=Array.isArray(input)?mergePublicResearchHistory(input,{knownAt:preparedAt}):input;
 console.log(JSON.stringify(prepareDailyPrecheck({preparedAt,...(publicResearch?.format==='P15_PUBLIC_REVIEW_HISTORY_1'?{publicHistory:publicResearch}:{publicResearch})}),null,2));
}catch{console.error('일일 사전 준비 기록 오류');process.exitCode=1;}

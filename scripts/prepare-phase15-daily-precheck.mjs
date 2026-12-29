import {readFileSync} from 'node:fs';
import {prepareDailyPrecheck} from '../src/market/phase15-daily-precheck.mjs';
try{
 const publicResearch=JSON.parse(readFileSync(0,'utf8'));
 console.log(JSON.stringify(prepareDailyPrecheck({preparedAt:new Date().toISOString(),publicResearch}),null,2));
}catch{console.error('일일 사전 준비 기록 오류');process.exitCode=1;}

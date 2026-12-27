import {readFileSync} from 'node:fs';
import {validateDailyRun} from '../src/market/phase15-daily-review.mjs';
try{
 const run=validateDailyRun(JSON.parse(readFileSync(0,'utf8')));
 const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 if(run.checkedOn!==today||Date.parse(run.completedAt)>Date.now())throw Error('일일 점검 기준시각 오류');
 console.log(JSON.stringify(run,null,2));
}catch{console.error('일일 점검 기록 거부');process.exitCode=1;}

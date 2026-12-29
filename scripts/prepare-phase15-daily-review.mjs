import {readFileSync} from 'node:fs';
import {DAILY_REVIEW_LOG} from '../src/market/phase15-daily-review-events.mjs';
import {scheduledIntakeMode} from './phase15-source-gate.mjs';
import {prepareDailyRun,prepareTrackerDailyRun} from '../src/market/phase15-daily-review.mjs';
try{
 const prepare=scheduledIntakeMode(process.env)==='tracker'?prepareTrackerDailyRun:prepareDailyRun;
 const run=prepare(JSON.parse(readFileSync(0,'utf8')));
 const today=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
 if(run.checkedOn!==today||Date.parse(run.completedAt)>Date.now()||DAILY_REVIEW_LOG.length&&Date.parse(run.completedAt)<=Date.parse(DAILY_REVIEW_LOG.at(-1).completedAt))throw Error('일일 점검 기준시각 오류');
 console.log(JSON.stringify(run,null,2));
}catch{console.error('일일 점검 기록 거부');process.exitCode=1;}

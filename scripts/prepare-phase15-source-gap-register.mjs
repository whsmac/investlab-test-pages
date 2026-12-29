import {readFileSync} from 'node:fs';
import {buildTrackerSourceGapRegister} from '../src/market/phase15-tracker-source-gap-register.mjs';
try{
 const publicResearch=JSON.parse(readFileSync(0,'utf8'));
 console.log(JSON.stringify(buildTrackerSourceGapRegister({knownAt:new Date().toISOString(),publicResearch}),null,2));
}catch{console.error('지표별 미확보 사유 기록 오류');process.exitCode=1;}

import {readFileSync} from 'node:fs';
import {auditScheduledReview} from '../src/market/phase15-scheduled-audit.mjs';
try{
 const input=JSON.parse(readFileSync(0,'utf8'));
 const output=auditScheduledReview({...input,knownAt:new Date().toISOString()});
 console.log(JSON.stringify(output,null,2));
}catch{console.error('예약 실행 메타데이터 검증 거부');process.exitCode=1;}

import {readFileSync} from 'node:fs';
import {recurringCheckpoint,planConfirmedReleases} from '../src/market/phase15-recurring-checkpoint.mjs';
try{
 const knownAt=new Date().toISOString();
 if(process.argv.length>3||process.argv.length===3&&process.argv[2]!=='--plan')throw Error();
 const checkpoint=recurringCheckpoint({knownAt});
 const plan=process.argv[2]==='--plan'?planConfirmedReleases(checkpoint,JSON.parse(readFileSync(0,'utf8'))):[];
 console.log(JSON.stringify({...checkpoint,plan,scope:'metadata-only; not actual source retrieval or current DB readback'},null,2));
}catch{console.error('공표판 체크포인트 입력 확인 필요');process.exitCode=1;}

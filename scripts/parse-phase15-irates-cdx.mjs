// Offline preflight only. Use explicit private file; never commit raw data or selected values.
import {readFileSync} from 'node:fs';
import {parseIratesCdxSnapshot} from '../src/market/phase15-irates-cdx-policy.mjs';
try{
 const [file,first,cutoff,asOf,ig,hy]=process.argv.slice(2);
 if(process.argv.length!==8)throw Error('usage');
 const result=parseIratesCdxSnapshot(JSON.parse(readFileSync(file,'utf8')),{first,cutoff,asOf,anchors:{cdx_ig:ig,cdx_hy:hy}});
 console.log(JSON.stringify(result));
}catch{console.error('CDX 공개 집계 이력 preflight 보류: 입력·정의·기준일·중복 anchor 확인 필요');process.exitCode=1;}

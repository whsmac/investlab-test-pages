// Offline review helper, not an importer. Use only authorized local reference
// exports, in the exact documented normalized shape. No network or DB actions.
import {readFileSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {compareCumulativeReportFacts} from '../src/market/phase15-report-timelines.mjs';
function read(path){
 if(statSync(path).size>20_000_000)throw Error('개별 보도 기록 파일 20MB 한도');
 const p=JSON.parse(readFileSync(path,'utf8'));
 if(p?.format!=='INVESTLAB_PHASE15_CUMULATIVE_COMPARISON_V1'||!Array.isArray(p.rows))throw Error('누적 대조 파일 형식 오류');
 return p.rows;
}
export function compareFiles(trackerPath,investlabPath){return compareCumulativeReportFacts(read(trackerPath),read(investlabPath));}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [trackerPath,investlabPath]=process.argv.slice(2);
 if(!trackerPath||!investlabPath)throw Error('Usage: node tools/phase15-compare-cumulative-reports.mjs TRACKER_NORMALIZED_JSON INVESTLAB_NORMALIZED_JSON');
 // Only status counts and source/date coordinates are printed: no value array.
 console.log(JSON.stringify(compareFiles(trackerPath,investlabPath),null,2));
}

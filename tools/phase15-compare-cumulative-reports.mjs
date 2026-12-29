import {trackerCumulativeWorklist} from '../src/market/phase15-tracker-cumulative-worklist.mjs';
import {AP_CLOSE_SPECS} from '../src/market/phase15-ap-close-local-report.mjs';
import {MEMORY_PRIOR_COMPARE_SPECS} from '../src/market/phase15-memory-prior-local-report.mjs';
import {CTA_ADDITIONAL_COMPARE_SPECS} from '../src/market/phase15-cta-additional-local-report.mjs';
import {B181_REPORT_COMPARE_SPECS} from '../src/market/phase15-local-report-existing-editions.mjs';
import {FACTSET_GROWTH_PRIOR_COMPARE_SPECS} from '../src/market/phase15-factset-growth-prior-local-report.mjs';
import {B177_REPORT_COMPARE_SPECS} from '../src/market/phase15-local-edition-compare.mjs';
import {CTA_PRIOR_COMPARE_SPECS,CTA_MONTHLY_PRIOR_COMPARE_SPECS} from '../src/market/phase15-local-report-compare.mjs';
import {LOCAL_HISTORY_SPECS} from '../src/market/phase15-local-history-compare.mjs';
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
 if(trackerPath==='--tracker-worklist'&&investlabPath){
  const checkedOn=new Date(Date.now()+9*3600000).toISOString().slice(0,10);
  console.log(JSON.stringify(trackerCumulativeWorklist(read(investlabPath),{checkedOn}),null,2));
 }else if(trackerPath==='--local-history-schema'&&!investlabPath){
  console.log(JSON.stringify({format:'INVESTLAB_PHASE15_CUMULATIVE_COMPARISON_V1',series:LOCAL_HISTORY_SPECS,rule:'실제로 관측·확인된 필드만 사용. 각 row에 asOf와 values(동일 정의 단일 숫자) 필요. 확인되지 않은 메타데이터를 일치시키기 위해 변경하지 말 것. VIX 쌍은 숫자 대조 제외.'},null,2));
 }else if(trackerPath==='--local-report-schema'&&!investlabPath){
  console.log(JSON.stringify({format:'INVESTLAB_PHASE15_CUMULATIVE_COMPARISON_V1',coordinates:[...CTA_PRIOR_COMPARE_SPECS,...CTA_MONTHLY_PRIOR_COMPARE_SPECS,...B177_REPORT_COMPARE_SPECS,...FACTSET_GROWTH_PRIOR_COMPARE_SPECS,...B181_REPORT_COMPARE_SPECS,...CTA_ADDITIONAL_COMPARE_SPECS,...MEMORY_PRIOR_COMPARE_SPECS,...AP_CLOSE_SPECS],rule:'실제 같은 보도판의 확인된 출처·보도일·대상·조건만 사용. 모델 메모일/실제 거래일/정식 계약 원표로 변환 금지. values 배열은 동일 단위의 단일 값 또는 보고 범위 양끝 2개. 미확인 조건, 과거 실적과 전망, 근사 보고와 원표의 메타를 임의로 맞추지 말 것. 별도 보고판 결과는 기본 트래커 대조/정식 수용에 합산하지 않음.'},null,2));
 }else{
  if(!trackerPath||!investlabPath)throw Error('Usage: node tools/phase15-compare-cumulative-reports.mjs TRACKER_NORMALIZED_JSON INVESTLAB_NORMALIZED_JSON | --tracker-worklist TRACKER_NORMALIZED_JSON | --local-history-schema | --local-report-schema');
  // Only status counts and source/date coordinates are printed: no value array.
  console.log(JSON.stringify(compareFiles(trackerPath,investlabPath),null,2));
 }
}

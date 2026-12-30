// Read two already prepared local artifacts only. No collector, credentials
// or private owner observations are needed for this cross-check.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {publicRoles} from './phase25-input-transition.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

const states=new Map([
 ['not-checked','미점검'],['checked-attention','점검 후 주의'],['recorded-check','점검 기록'],
 ['no-run','당일 기록 없음'],['offline-only','온라인 제외']
]);
const outcomes=new Map(Object.entries({
 'not-checked':'미점검','definition-hold':'정의 보류','failed':'조회 실패','no-report':'보고 없음',
 'new-observation':'신규 관측','not-due':'시기 미도래','existing-reused':'기존 자료 재사용','unchanged':'변동 없음'
}));
const actions=new Map([
 ['review-shared-source-for-target','공용 URL의 다른 지표 근거만 확인'],
 ['review-public-attempt-failed','접근 실패 · 유료 여부 미판정']
]);
function check(ok){if(!ok)throw Error('1.5 점검표와 공개 역할표의 날짜·47개 지표·상태 확인 필요');}
export function laneReview(plan,audit){
 const {results,reviewed}=publicRoles(audit);
 check(plan?.format==='P15_DAILY_LANE_PLAN_1'&&plan.tracked===47&&plan.items?.length===47&&
  plan.checkedOn===reviewed&&plan.collectionExecuted===false&&plan.stored===false);
 const byId=new Map(plan.items.map(r=>[r.id,r])),notes=[];
 const counts=new Map();
 for(const [state,ids] of Object.entries(plan.ledgerDisposition)){
  check(states.has(state)&&Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.every(id=>byId.get(id)?.ledgerStatus===state));
  counts.set(state,ids.length);
 }
 check([...counts.values()].reduce((s,n)=>s+n,0)===47);
 const rows=trackerDefinitions.map(({id,label})=>{
  const r=byId.get(id);
  check(r&&states.has(r.ledgerStatus)&&outcomes.has(r.currentLedgerOutcome));
  for(const t of r.sourceTasks){
   if(!t.targetAction)continue;
   const url=new URL(t.sourceUrl);
   check(url.protocol==='https:'&&!url.username&&!url.password&&actions.has(t.targetAction));
   notes.push('- '+label+' · '+url.hostname+' · '+actions.get(t.targetAction));
  }
  const roles=['NDX','SPX'].map(symbol=>{
   const entry=results[symbol].rows.find(v=>v.id===id);
   return entry.role==='미사용'?entry.role:[entry.role,entry.source,entry.date,entry.kind].filter(Boolean).join(' · ');
  });
  return '| '+[label,states.get(r.ledgerStatus),outcomes.get(r.currentLedgerOutcome),...roles].map(x=>x.replaceAll('|','／')).join(' | ')+' |';
 });
 return ['# 제안 v274 · 1.5 일일 점검과 공개 모델 입력 대조','',
  '1.5 점검 '+plan.checkedOn+' KST · 공개 모델 검토 '+reviewed+' UTC · NDX '+results.NDX.asOf+' / SPX '+results.SPX.asOf+' 종가 기준',
  '점검 기록은 같은 날의 관측 성공이나 개인 연구 입력을 뜻하지 않습니다. 미사용은 공개 모델 기준입니다.','',
  [...counts].map(([k,n])=>states.get(k)+' '+n+'개').join(' · '),'',...notes,'',
  '| 지표 | 1.5 상태 | 기록 | NDX | SPX |','|---|---|---|---|---|',...rows,''].join('\n');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const load=async path=>JSON.parse(await readFile(path,'utf8'));
 console.log(laneReview(await load(process.argv[2]),await load(process.argv[3])));
}

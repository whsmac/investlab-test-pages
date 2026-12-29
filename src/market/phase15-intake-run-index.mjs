// Browser-safe validation of a local diagnostic index, not an account receipt.
import {intakeRoutePlan,SECTION_AUDIT_FEEDS} from './phase15-intake-route-plan.mjs';
const ids=intakeRoutePlan().map(r=>r.id),sections=Object.keys(SECTION_AUDIT_FEEDS);
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const kst=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,10);
const check=x=>{if(!x)throw Error('invalid-intake-run-history');};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const count=x=>Number.isSafeInteger(x)&&x>=0;
const token=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,79}$/.test(x);
function validRows(rows,expected){
 check(Array.isArray(rows)&&rows.length===expected.length);
 for(let i=0;i<rows.length;i++){
  const r=rows[i];check(exact(r,['id','checks','omitted','sources','httpFailures','statusCounts'])&&r.id===expected[i]&&
   [r.checks,r.omitted,r.sources,r.httpFailures].every(count)&&r.checks<=150&&r.sources<=r.checks&&r.httpFailures<=r.checks&&(!r.omitted||r.checks>0)&&
   Array.isArray(r.statusCounts)&&r.statusCounts.length<=r.checks);
  const found=new Set();let total=0;
  for(const pair of r.statusCounts){
   check(Array.isArray(pair)&&pair.length===2&&token(pair[0])&&!found.has(pair[0])&&count(pair[1])&&pair[1]>0);
   found.add(pair[0]);total+=pair[1];
  }
  check(total===r.checks);
 }
}
export function parseIntakeRunHistory(raw,now=Date.now()){
 check(Number.isFinite(now)&&exact(raw,['format','tracked','runs','stored','formalOutcome'])&&raw.format==='P15_INTAKE_RUN_HISTORY_1'&&
  raw.tracked===47&&raw.stored===false&&raw.formalOutcome===null&&Array.isArray(raw.runs)&&raw.runs.length<=400);
 let prev='';
 for(const r of raw.runs){
  check(exact(r,['completedAt','checkedOn','projectionDigest','items','sections'])&&utc(r.completedAt)&&r.completedAt>prev&&Date.parse(r.completedAt)<=now&&
   r.checkedOn===kst(r.completedAt)&&typeof r.projectionDigest==='string'&&/^[0-9a-f]{64}$/.test(r.projectionDigest));
  validRows(r.items,ids);validRows(r.sections,sections);
  check([...r.items,...r.sections].reduce((n,x)=>n+x.checks,0)<=240);prev=r.completedAt;
 }
 return structuredClone(raw);
}
export function compareIntakeRunHistory(history,completedAt,now=Date.parse(completedAt)){
 const h=parseIntakeRunHistory(history,now),current=h.runs.find(r=>r.completedAt===completedAt);check(current);
 const prior=h.runs.filter(r=>r.checkedOn<current.checkedOn).at(-1)??null;
 const sameDay=h.runs.filter(r=>r.checkedOn===current.checkedOn&&r.completedAt<=completedAt);
 const previous=new Map(prior?[...prior.items,...prior.sections].map(r=>[r.id,r]):[]);
 const items=current.items.map(r=>({id:r.id,current:r,previous:previous.get(r.id)??null}));
 const sectionRows=current.sections.map(r=>({id:r.id,current:r,previous:previous.get(r.id)??null}));
 return {format:'P15_INTAKE_RUN_COMPARISON_1',completedAt,checkedOn:current.checkedOn,previousCompletedAt:prior?.completedAt??null,
  previousCheckedOn:prior?.checkedOn??null,tracked:47,sameDayRunCount:sameDay.length,items,sections:sectionRows,
  marketValueComparison:false,stored:false,formalOutcome:null};
}

export function intakeRunComparisonSummary(comparison,id){
 const row=[...comparison?.items??[],...comparison?.sections??[]].find(r=>r.id===id);
 if(!row)return null;
 const label=r=>r.checks+'개 진단'+(r.omitted?' · 상세 생략 '+r.omitted+'건':'')+' · 출처 '+r.sources+'개 · HTTP 오류 '+r.httpFailures+'건'+(r.statusCounts.length?' · 상태 '+r.statusCounts.map(([k,n])=>k+' '+n).join(', '):'');
 return '누적 수집 진단 '+comparison.checkedOn+' · '+label(row.current)+(row.previous?' / 직전 '+comparison.previousCheckedOn+' · '+label(row.previous):' / 직전 날짜 진단 없음')+' · 상세 출처는 원본 진단 파일 · 실제 저장/정식 판정 아님';
}

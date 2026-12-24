// A4 local review history; no durable persistence or real approval.
import {prepareHypothesisPlan,evaluateHypothesisCases} from './shared-hypothesis-verification-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
// Same identity as evaluateHypothesisCases. Compare validated scalar fields,
// ignoring JSON property order. A correction needs a distinct case version.
const identity=c=>JSON.stringify([c.ticker,c.mode,c.seriesId,c.version]);
function rememberCases(index,snapshot){
 // A corrected observation may change. Its forecast basis must stay fixed.
 const pending=new Map();
 const basisKey=c=>JSON.stringify([c.ticker,c.mode,c.seriesId]);
 for(const {case:c} of snapshot.packets){
  const key=basisKey(c);
  const basis=pending.get(key)??index.get(key);
  req(!basis||['modelId','baseDate','baseClose','targetDate'].every(k=>basis[k]===c[k]),
   '같은 예측 계열의 모델·기준일·기준 종가·목표일 불일치');
  pending.set(key,c);
  const previous=index.get(identity(c));
  if(previous)req(Object.keys(previous.value).every(k=>previous.value[k]===c[k]),
   '평가 보류 · 기존 평가 v'+previous.version+'과 같은 사례 버전의 내용이 다릅니다. 원본과 수정 버전을 확인하세요.');
 }
 for(const [key,c] of pending)index.set(key,c);
 for(const {case:c} of snapshot.packets){
  const key=identity(c);
  if(!index.has(key))index.set(key,{version:snapshot.version,value:c});
 }
}
export const REVIEW_ARCHIVE_LIMIT=8000000;
const format='INVESTLAB_HYPOTHESIS_REVIEW_LOCAL_V1';
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const bytes=x=>new TextEncoder().encode(x).length;
const sourceFields=['id','created_at','entry_kind','title','body','topic','ticker','source_module','published_date','parent_ids'];
function sourceOf(entry){
 req(entry?.entry_kind==='derived','파생 연구 선택 필요');
 return Object.fromEntries(sourceFields.filter(k=>Object.hasOwn(entry,k)).map(k=>[k,entry[k]]));
}
function requireSize(raw){
 req(bytes(raw)<=REVIEW_ARCHIVE_LIMIT,'검증 이력 파일 8MB 한도 초과');
}
export function createHypothesisReviewHistory(){
 const plans=new Map(),runs=new Map(),sources=new Map(),casesByEntry=new Map();
 return {
  register(entry,plan,{asOf,consent=false}={}){
   req(consent===true&&entry?.entry_kind==='derived'&&entry.id===plan?.hypothesisId&&instant(entry.created_at)!==null&&instant(entry.created_at)<=instant(plan.recordedAt),'파생 연구 연결 및 합성 자료 확인 필요');
   const p=prepareHypothesisPlan(plan,{asOf});
   const source=sourceOf(entry);
   req(!sources.has(entry.id)||JSON.stringify(sources.get(entry.id))===JSON.stringify(source),'원본 연구 내용 불일치');
   const previous=plans.get(p.planId);
   if(previous){req(JSON.stringify(previous)===JSON.stringify(p),'동일 계획 ID의 변경 금지');return structuredClone(previous);}
   req(plans.size<100,'계획 보존 한도');
   sources.set(entry.id,structuredClone(source));plans.set(p.planId,structuredClone(p));return structuredClone(p);
  },
  evaluate(planId,packets,{asOf,consent=false}={}){
   req(consent===true&&plans.has(planId),'등록 계획과 합성 사례 확인 필요');
   const result=evaluateHypothesisCases(plans.get(planId),packets,{asOf});
   const list=runs.get(planId)||[];
   req(list.length<20&&(!list.length||instant(asOf)>=instant(list.at(-1).asOf)),'검증 이력 한도 또는 시점 오류');
   const entryId=plans.get(planId).hypothesisId;
   const snapshot={version:list.length+1,asOf,result:structuredClone(result),packets:structuredClone(packets)};
   const index=casesByEntry.get(entryId)??new Map();
   rememberCases(index,snapshot);casesByEntry.set(entryId,index);
   list.push(snapshot);runs.set(planId,list);
   return structuredClone(snapshot);
  },
  list(entryId){return [...plans.values()].filter(p=>p.hypothesisId===entryId).map(plan=>({plan:structuredClone(plan),runs:structuredClone(runs.get(plan.planId)||[])}));},
  export(entry,{consent=false,asOf}={}){
   req(consent===true&&instant(asOf)!==null,'합성 검증 이력 저장 확인 필요');
   const source=sourceOf(entry);
   req(JSON.stringify(sources.get(entry.id))===JSON.stringify(source),'기존 계획과 같은 원본 연구 필요');
   const records=[];
   for(const plan of plans.values()){
    if(plan.hypothesisId!==entry.id)continue;
    const evaluations=(runs.get(plan.planId)??[]).map(({asOf,packets})=>({asOf,packets}));
    req(plan.studyMode==='retrospective'&&instant(plan.recordedAt)<=instant(asOf)&&evaluations.every(r=>instant(r.asOf)<=instant(asOf)),'사후 검증계획 및 보존 시점 확인 필요');
    records.push({plan,evaluations});
   }
   const raw=JSON.stringify({format,source,records});requireSize(raw);return raw;
  },
  restore(entry,archive,{consent=false,asOf}={}){
   req(consent===true&&instant(asOf)!==null&&exact(archive,['format','source','records'])&&archive.format===format,'합성 검증 이력 형식과 동의 확인 필요');
   const source=sourceOf(entry),keys=Object.keys(source);
   req(exact(archive.source,keys)&&keys.every(k=>JSON.stringify(archive.source[k])===JSON.stringify(source[k])),'선택한 원본 연구와 내용 불일치');
   const records=archive.records;
   req(!sources.has(entry.id)&&Array.isArray(records)&&records.length>0&&plans.size+records.length<=100,'선택 연구의 빈 이력과 계획 한도 확인 필요');
   requireSize(JSON.stringify(archive));
   // Validate every input and reconstruct every result before touching live history.
   const staged=createHypothesisReviewHistory(),seen=new Set();
   for(const record of records){
    req(exact(record,['plan','evaluations'])&&record.plan?.studyMode==='retrospective'&&Array.isArray(record.evaluations)&&record.evaluations.length<=20,'사후 계획과 평가 이력만 복원 가능');
    const id=record.plan.planId;
    req(!plans.has(id)&&!seen.has(id),'검증계획 ID 중복');
    seen.add(id);staged.register(entry,record.plan,{consent:true,asOf});
    for(const run of record.evaluations){
     req(exact(run,['asOf','packets'])&&instant(run.asOf)!==null&&instant(run.asOf)<=instant(asOf)&&Array.isArray(run.packets),'평가 시점과 사례 확인 필요');
     staged.evaluate(id,run.packets,{asOf:run.asOf,consent:true});
    }
   }
   const list=staged.list(entry.id),index=new Map();
   for(const item of list)for(const snapshot of item.runs)rememberCases(index,snapshot);
   casesByEntry.set(entry.id,index);
   sources.set(entry.id,structuredClone(source));
   for(const item of list){plans.set(item.plan.planId,item.plan);runs.set(item.plan.planId,item.runs);}
   return {restoredCount:list.length,evaluationCount:list.reduce((n,x)=>n+x.runs.length,0),modelEligible:false};
  },
  reset(){plans.clear();runs.clear();sources.clear();casesByEntry.clear();}
 };
}

// Only compare adjacent runs belonging to a single registered plan.
export function compareHypothesisRuns(before,after){
 req(before?.result?.plan?.planId&&before.result.plan.planId===after?.result?.plan?.planId&&
  after.version===before.version+1,'같은 계획의 연속 평가 필요');
 const byDate=r=>new Map(r.result.cases.map(c=>[c.targetDate,c]));
 const old=byDate(before),next=byDate(after);
 const counts={same:0,added:0,removed:0,revised:0,replaced:0};
 const rows=[];
 for(const date of [...new Set([...old.keys(),...next.keys()])].sort()){
  const a=old.get(date),b=next.get(date);
  const left=a&&JSON.parse(a.caseKey),right=b&&JSON.parse(b.caseKey);
  const kind=!a?'added':!b?'removed':a.caseKey===b.caseKey?'same':
   left.slice(0,3).every((v,i)=>v===right[i])?'revised':'replaced';
  counts[kind]++;
  if(kind==='same')continue;
  const describe=(c,key)=>c?{mode:c.mode,seriesId:key[2],version:key[3],met:c.criterionMet}:null;
  rows.push({date,kind,previous:describe(a,left),current:describe(b,right)});
 }
 return {counts,rows,modelEligible:false};
}

// Private local planning; explicit user-declared evidence and dates, no actual market or account verification.
import {STRATEGY_IDS} from './phase2-allocation-strategies.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const PLAN_FORMAT='INVESTLAB_QUARTERLY_PLAN_LOCAL_V1';
export const REVIEW_FORMAT='INVESTLAB_QUARTERLY_REVIEW_LOCAL_V1';
export const CONDITION_IDS=Object.freeze(['earnings','liquidity','credit']);
export const REGIME_TOPICS=Object.freeze([
 ['growth','비축현금 활용·성장자산','현금 여력과 성장자산의 회복 근거는 무엇인가?'],
 ['profit','수익성','기업 수익성과 현금창출의 지속 여부는?'],
 ['allocation','배분·집중도','자산군 집중과 동반 하락 위험은?'],
 ['reserve','현금 비축·대응계획','현금 비축의 방어효과와 상승 기회비용은?'],
 ['defense','손실 방어','허용 손실과 실제 낙폭의 차이는?'],
 ['survival','저가매수·기업 생존','가격 하락과 기업 생존 가능성을 구분할 근거는?'],
 ['quantity','추가 투자시점·목표수량','추가 투자 조건과 반대 근거는 무엇인가?']
].map(Object.freeze));
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,60}$/.test(s);
const note=s=>typeof s==='string'&&s.trim()===s&&s.length>=1&&s.length<=500;
const amount=x=>Number.isFinite(x)&&x>=0&&x<=1e15;
export function planPeriod(start,months){
 req(day(start)&&start>='2000-01-01'&&start<='2099-12-01'&&start.endsWith('-01')&&[1,3].includes(months)&&(months===1||[1,4,7,10].includes(Number(start.slice(5,7)))),'월간/분기 시작일 오류');
 const d=new Date(start+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+months);const next=d.toISOString().slice(0,10);d.setUTCDate(0);return {start,end:d.toISOString().slice(0,10),next,months};
}
export const LINKED_PLAN_FORMAT='INVESTLAB_QUARTERLY_PLAN_LOCAL_V2';
export const PLAN_VIEWS=Object.freeze(['personal','discussion','ai']);

function validateViews(p){
 req(exact(p.views,PLAN_VIEWS),'전략 검토 구분 오류');
 for(const view of Object.values(p.views)){
  req(view===null||(exact(view,['strategy','note'])&&p.alternatives.includes(view.strategy)&&note(view.note)),
   '비교할 대안에 포함된 전략과 근거를 함께 입력하세요.');
 }
}

// A condition status belongs to the period review. It is not a trading signal
// or an observation of the condition on a scheduled date.
export function linkedStepReview(validated){
 const {plan,review}=validated;
 if(plan.format!==LINKED_PLAN_FORMAT)return [];
 const balances=new Map();
 for(const s of plan.steps)if(s.openingQuantity!==null)balances.set(s.instrument,s.openingQuantity);
 const cumulative=new Map();
 return plan.steps.map((s,index)=>{
  const quantity=(cumulative.get(s.instrument)??0)+s.quantity;
  cumulative.set(s.instrument,quantity);
  const links=s.links.map(key=>({key,condition:plan.conditions[key],status:review?.conditions[key].status??null,
   evidence:review?.conditions[key].evidence??null}));
  return {index,quantity,target:balances.has(s.instrument)?balances.get(s.instrument)+quantity:null,
   links,decline:s.decline,execution:review?.executions[index]??null};
 });
}

export function validateQuarterPlan(p,{consent=false,asOf}={}){
 const linked=p?.format===LINKED_PLAN_FORMAT;
 req(consent===true&&instant(asOf)!==null&&exact(p,['format','id','version','recordedAt','ticker','start','months','regime','researchRef','environment','vulnerability','alternatives','conditions','budgetKrw','steps','goalPct','lossLimitPct',...(linked?['views']:[])])&&(linked||p.format===PLAN_FORMAT)&&token(p.id)&&Number.isInteger(p.version)&&p.version>=1&&p.version<=9999&&['NDX','SPX'].includes(p.ticker),'계획 형식 및 이용조건 오류');
 const period=planPeriod(p.start,p.months),created=instant(p.recordedAt);req(created!==null&&created<=instant(asOf)&&created<Date.parse(period.next+'T00:00:00Z'),'계획 선언시각 오류');
 req(['unknown','tightening','easing','mixed'].includes(p.regime)&&(p.researchRef===null||token(p.researchRef))&&note(p.environment)&&note(p.vulnerability),'시장 환경/취약점 연구 조건 오류');
 req(Array.isArray(p.alternatives)&&p.alternatives.length>=2&&p.alternatives.length<=6&&new Set(p.alternatives).size===p.alternatives.length&&p.alternatives.every(x=>STRATEGY_IDS.includes(x)),'서로 다른 전략 대안 2~6개 필요');
 req(exact(p.conditions,CONDITION_IDS)&&CONDITION_IDS.every(k=>note(p.conditions[k])),'실적·유동성·신용 조건 모두 필요');
 req(amount(p.budgetKrw)&&Number.isFinite(p.goalPct)&&p.goalPct>=-100&&p.goalPct<=10000&&Number.isFinite(p.lossLimitPct)&&p.lossLimitPct>=0&&p.lossLimitPct<=100,'계획 목표·가상 예산 오류');
 req(Array.isArray(p.steps)&&p.steps.length<=6,'추가매수 단계 오류');let budget=0,prior='';
 if(linked)validateViews(p);
 const targets=new Map(),openings=new Map();
 for(const s of p.steps){
  if(linked){
   req(Array.isArray(s?.links)&&s.links.length<=3&&new Set(s.links).size===s.links.length&&s.links.every(k=>CONDITION_IDS.includes(k)),'단계별 변경조건 연결 오류');
   req(s.decline===null||note(s.decline),'추가 하락 대응 내용 확인');
   if(s.openingQuantity!==null){
    req(amount(s.openingQuantity)&&(!openings.has(s.instrument)||openings.get(s.instrument)===s.openingQuantity),'같은 종목의 시작 보유수량을 확인하세요.');
    openings.set(s.instrument,s.openingQuantity);
   }
  }
  req(exact(s,['date','instrument','quantity','budgetKrw','condition',...(linked?['links','decline','openingQuantity']:[])])&&day(s.date)&&s.date>=period.start&&s.date<=period.end&&s.date>=new Date(created).toISOString().slice(0,10)&&s.date>=prior&&token(s.instrument)&&amount(s.quantity)&&s.quantity>0&&amount(s.budgetKrw)&&s.budgetKrw>0&&note(s.condition),'추가매수 조건/일자/수량 오류');prior=s.date;budget+=s.budgetKrw;targets.set(s.instrument,(targets.get(s.instrument)??0)+s.quantity);}
 req(budget<=p.budgetKrw,'단계별 예산 합계 초과');
 return {plan:JSON.parse(JSON.stringify(p)),period,plannedBudgetKrw:budget,unallocatedBudgetKrw:p.budgetKrw-budget,targets:[...targets].map(([instrument,additionalQuantity])=>({instrument,additionalQuantity})),privateOnly:true,recordedTimeVerified:false,actualRiskLinked:false,actualOrders:false};
}
function budgetBreakdown(steps,key){
 const groups=new Map();
 for(const step of steps){
  const name=step[key];
  if(!groups.has(name))groups.set(name,{[key]:name,allocatedKrw:0,knownKrw:0,unknownCount:0});
  const g=groups.get(name);
  g.allocatedKrw+=step.budgetKrw;
  if(step.reported===null)g.unknownCount++;
  else g.knownKrw+=step.reported.spentKrw;
 }
 return [...groups.values()].map(g=>({...g,
  differenceKrw:g.unknownCount?null:g.knownKrw-g.allocatedKrw,
  minimumExcessKrw:Math.max(0,g.knownKrw-g.allocatedKrw)
 }));
}
export function reviewQuarterPlan(p,r,{consent=false,asOf}={}){
 const v=validateQuarterPlan(p,{consent,asOf}),t=instant(asOf);
 req(exact(r,['format','planId','planVersion','reviewedAt','returnPct','maxDrawdownPct','conditions','executions'])&&r.format===REVIEW_FORMAT&&r.planId===p.id&&r.planVersion===p.version,'계획 ID/버전 불일치');
 const rt=instant(r.reviewedAt);req(rt!==null&&rt<=t&&rt>=Date.parse(v.period.next+'T00:00:00Z'),'기간 종료 후 검토 가능');
 req((r.returnPct===null||Number.isFinite(r.returnPct)&&r.returnPct>=-100&&r.returnPct<=10000)&&(r.maxDrawdownPct===null||Number.isFinite(r.maxDrawdownPct)&&r.maxDrawdownPct>=-100&&r.maxDrawdownPct<=0),'입력 실적 범위 오류');
 req(exact(r.conditions,CONDITION_IDS)&&CONDITION_IDS.every(k=>{const x=r.conditions[k];return exact(x,['status','evidence'])&&['met','not-met','unknown'].includes(x.status)&&(x.status==='unknown'?x.evidence===null||note(x.evidence):note(x.evidence));}),'조건별 근거 확인');
 req(Array.isArray(r.executions)&&r.executions.length===p.steps.length&&r.executions.every(x=>x===null||exact(x,['quantity','spentKrw'])&&amount(x.quantity)&&amount(x.spentKrw)),'단계별 결과 입력 오류');
 const steps=p.steps.map((s,i)=>{const x=r.executions[i];return {...s,reported:x,quantityDifference:x===null?null:x.quantity-s.quantity,budgetDifferenceKrw:x===null?null:x.spentKrw-s.budgetKrw};});
 // Never turn an unreported step into a zero execution or a complete total.
 const known=steps.filter(s=>s.reported!==null),complete=known.length===steps.length;
 const spentKnownKrw=known.reduce((n,s)=>n+s.reported.spentKrw,0);
 const executionSummary={
  byInstrument:budgetBreakdown(steps,'instrument'),
  byPlannedDate:budgetBreakdown(steps,'date'),
  stepCount:steps.length,reportedCount:known.length,unknownCount:steps.length-known.length,complete,plannedBudgetKrw:v.plannedBudgetKrw,spentKnownKrw,totalSpentKrw:complete?spentKnownKrw:null,planBudgetDifferenceKrw:complete?spentKnownKrw-v.plannedBudgetKrw:null,remainingPeriodBudgetKrw:complete?p.budgetKrw-spentKnownKrw:null,knownAlreadyExceedsPeriodBudget:spentKnownKrw>p.budgetKrw,targets:v.targets.map(({instrument,additionalQuantity})=>{const group=steps.filter(s=>s.instrument===instrument),reported=group.filter(s=>s.reported!==null),knownQuantity=reported.reduce((n,s)=>n+s.reported.quantity,0),all=reported.length===group.length;return {instrument,plannedQuantity:additionalQuantity,reportedCount:reported.length,unknownCount:group.length-reported.length,knownQuantity,totalQuantity:all?knownQuantity:null,quantityDifference:all?knownQuantity-additionalQuantity:null};})};
 return {...v,review:JSON.parse(JSON.stringify(r)),steps,executionSummary,goalMet:r.returnPct===null?null:r.returnPct>=p.goalPct,lossLimitExceeded:r.maxDrawdownPct===null?null:-r.maxDrawdownPct>p.lossLimitPct,declaredOnly:true,actualPerformanceVerified:false,immutableArchive:false};
}
// No private plan accepted as input. Fixed public research prompts only.
export function publicDiscussionTopics(){return REGIME_TOPICS.map(([id,label,question])=>({id,label,question}));}

// Qualitative questions tied to an explicitly declared hypothesis; not actual regime detection.
const REGIME_QUESTIONS=Object.freeze({
 tightening:['현금 비축과 성장자산의 실적·할인율 변화 중 어느 근거가 강한가?','높은 자금조달비용에서 이익과 현금흐름이 유지되는가?','금리·신용 충격에 동시 노출된 자산군은 무엇인가?','긴축 지속 기간과 현금 유지 비용의 가정은 무엇인가?','추가 하락과 신용 악화가 허용낙폭에 미치는 영향은?','부채 만기·차환 비용을 고려하면 기업 생존 근거는 충분한가?','추가 투자 조건을 반박하는 물가·유동성·실적 자료는 무엇인가?'],
 easing:['성장자산 회복이 정책 완화 외에 실적 개선으로 뒷받침되는가?','금리 하락과 경기 악화 중 수익성에 더 큰 영향을 주는 것은?','회복이 일부 자산에 집중되는가 또는 폭넓게 확산되는가?','현금 활용의 기회비용과 재긴축 위험을 어떻게 비교할 것인가?','반등 실패 시 손실과 남은 현금은 어느 정도인가?','저가 여부보다 수익성·재무 건전성 회복이 확인되는가?','회복 가설의 무효화 조건과 단계별 목표수량 검토 기준은?'],
 mixed:['성장자산의 회복 근거와 반대 신호는 어떻게 구분되는가?','실적·현금흐름의 상충 신호 중 추가 확인할 자료는?','자산별 상관관계의 변화와 집중 위험을 확인했는가?','현금 유지와 투입 각각의 상충 근거는 무엇인가?','상승·하락 양쪽 경로에서 손실 한도는 유지되는가?','저평가 가설과 기업 재무 위험을 구분할 근거가 있는가?','어떤 관측 결과가 추가 투자 가설을 강화하거나 반박하는가?']
});
export function regimeResearchQuestions(regime){
 req(['unknown','tightening','easing','mixed'].includes(regime),'시장 가설 오류');
 return publicDiscussionTopics().map((x,i)=>({...x,question:regime==='unknown'?x.question:REGIME_QUESTIONS[regime][i]}));
}

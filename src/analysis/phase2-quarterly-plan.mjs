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
export function validateQuarterPlan(p,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(p,['format','id','version','recordedAt','ticker','start','months','regime','researchRef','environment','vulnerability','alternatives','conditions','budgetKrw','steps','goalPct','lossLimitPct'])&&p.format===PLAN_FORMAT&&token(p.id)&&Number.isInteger(p.version)&&p.version>=1&&p.version<=9999&&['NDX','SPX'].includes(p.ticker),'계획 형식 및 이용조건 오류');
 const period=planPeriod(p.start,p.months),created=instant(p.recordedAt);req(created!==null&&created<=instant(asOf)&&created<Date.parse(period.next+'T00:00:00Z'),'계획 선언시각 오류');
 req(['unknown','tightening','easing','mixed'].includes(p.regime)&&(p.researchRef===null||token(p.researchRef))&&note(p.environment)&&note(p.vulnerability),'시장 환경/취약점 연구 조건 오류');
 req(Array.isArray(p.alternatives)&&p.alternatives.length>=2&&p.alternatives.length<=6&&new Set(p.alternatives).size===p.alternatives.length&&p.alternatives.every(x=>STRATEGY_IDS.includes(x)),'서로 다른 전략 대안 2~6개 필요');
 req(exact(p.conditions,CONDITION_IDS)&&CONDITION_IDS.every(k=>note(p.conditions[k])),'실적·유동성·신용 조건 모두 필요');
 req(amount(p.budgetKrw)&&Number.isFinite(p.goalPct)&&p.goalPct>=-100&&p.goalPct<=10000&&Number.isFinite(p.lossLimitPct)&&p.lossLimitPct>=0&&p.lossLimitPct<=100,'계획 목표·가상 예산 오류');
 req(Array.isArray(p.steps)&&p.steps.length<=6,'추가매수 단계 오류');let budget=0,prior='';
 const targets=new Map();
 for(const s of p.steps){req(exact(s,['date','instrument','quantity','budgetKrw','condition'])&&day(s.date)&&s.date>=period.start&&s.date<=period.end&&s.date>=new Date(created).toISOString().slice(0,10)&&s.date>=prior&&token(s.instrument)&&amount(s.quantity)&&s.quantity>0&&amount(s.budgetKrw)&&s.budgetKrw>0&&note(s.condition),'추가매수 조건/일자/수량 오류');prior=s.date;budget+=s.budgetKrw;targets.set(s.instrument,(targets.get(s.instrument)??0)+s.quantity);}
 req(budget<=p.budgetKrw,'단계별 예산 합계 초과');
 return {plan:JSON.parse(JSON.stringify(p)),period,plannedBudgetKrw:budget,unallocatedBudgetKrw:p.budgetKrw-budget,targets:[...targets].map(([instrument,additionalQuantity])=>({instrument,additionalQuantity})),privateOnly:true,recordedTimeVerified:false,actualRiskLinked:false,actualOrders:false};
}
export function reviewQuarterPlan(p,r,{consent=false,asOf}={}){
 const v=validateQuarterPlan(p,{consent,asOf}),t=instant(asOf);
 req(exact(r,['format','planId','planVersion','reviewedAt','returnPct','maxDrawdownPct','conditions','executions'])&&r.format===REVIEW_FORMAT&&r.planId===p.id&&r.planVersion===p.version,'계획 ID/버전 불일치');
 const rt=instant(r.reviewedAt);req(rt!==null&&rt<=t&&rt>=Date.parse(v.period.next+'T00:00:00Z'),'기간 종료 후 검토 가능');
 req((r.returnPct===null||Number.isFinite(r.returnPct)&&r.returnPct>=-100&&r.returnPct<=10000)&&(r.maxDrawdownPct===null||Number.isFinite(r.maxDrawdownPct)&&r.maxDrawdownPct>=-100&&r.maxDrawdownPct<=0),'입력 실적 범위 오류');
 req(exact(r.conditions,CONDITION_IDS)&&CONDITION_IDS.every(k=>{const x=r.conditions[k];return exact(x,['status','evidence'])&&['met','not-met','unknown'].includes(x.status)&&(x.status==='unknown'?x.evidence===null||note(x.evidence):note(x.evidence));}),'조건별 근거 확인');
 req(Array.isArray(r.executions)&&r.executions.length===p.steps.length&&r.executions.every(x=>x===null||exact(x,['quantity','spentKrw'])&&amount(x.quantity)&&amount(x.spentKrw)),'단계별 결과 입력 오류');
 const steps=p.steps.map((s,i)=>{const x=r.executions[i];return {...s,reported:x,quantityDifference:x===null?null:x.quantity-s.quantity,budgetDifferenceKrw:x===null?null:x.spentKrw-s.budgetKrw};});
 return {...v,review:JSON.parse(JSON.stringify(r)),steps,goalMet:r.returnPct===null?null:r.returnPct>=p.goalPct,lossLimitExceeded:r.maxDrawdownPct===null?null:-r.maxDrawdownPct>p.lossLimitPct,declaredOnly:true,actualPerformanceVerified:false,immutableArchive:false};
}
// No private plan accepted as input. Fixed public research prompts only.
export function publicDiscussionTopics(){return REGIME_TOPICS.map(([id,label,question])=>({id,label,question}));}

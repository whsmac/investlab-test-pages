import {validateActualOrigin,verifyActualOpening} from './strategy-tracker-actual-start.mjs';
import {validateClosure} from './strategy-tracker-closure.mjs';
import {validatePlan} from './strategy-tracker-plan-import.mjs';
// TEST strategy document and explicit BUY/SELL allocation; no ledger writes.
function assert(ok,msg){if(!ok)throw Error(msg)}

function finite(n){return typeof n==="number"&&Number.isFinite(n)}

function assetKey(a){return JSON.stringify([a.accountId,a.kind,a.symbol])}

function validAsset(a){assert(a&&typeof a.accountId==="string"&&a.accountId&&finite(a.quantity)&&a.quantity>0,"운용자산 오류");assert(a.kind==="stock"&&/^[A-Z][A-Z0-9.-]{0,15}$/.test(a.symbol)||a.kind==="cash"&&["USD","KRW"].includes(a.symbol),"자산 종류 오류")}

const stockTrade=e=>['BUY','SELL'].includes(e.type);
const external=e=>['DEPOSIT','WITHDRAW','LINK_IN','LINK_OUT'].includes(e.type);
const credit=e=>['DEPOSIT','DIVIDEND','LINK_IN','TAX_REFUND','FEE_CREDIT','FX_ADJUST'].includes(e.type);
const debit=e=>['WITHDRAW','LINK_OUT','TAX'].includes(e.type);
export const allocationLimit=e=>Number(stockTrade(e)?e.qty:e.amount);
export const needsFundingFx=e=>external(e)&&e.currency==='KRW';
function entrySignature(e,settlementFor){return stockTrade(e)?JSON.stringify([e.id,e.accountId,e.date,e.created??0,e.type,e.symbol,e.currency,Number(e.qty),settlementFor(e)]):JSON.stringify([e.id,e.accountId,e.date,e.created??0,e.type,e.currency,Number(e.amount),e.toCurrency??null,Number(e.toAmount??0)])}

// Capture exact economically relevant opening-ledger fields, not private notes.
function openingSignature(e){return JSON.stringify([e.id,e.accountId,e.date,e.created??0,e.type,e.symbol??'',e.currency??'',e.qty??0,e.price??0,e.amount??0,e.toCurrency??null,e.toAmount??0,e.settlementAmount??null,e.feeUsd??null,e.executionPrice??null,e.commissionUsd??null])}
export function validateDocument(doc){assert(doc?.version===1&&Array.isArray(doc.strategies)&&doc.strategies.length<=100,"전략 문서 형식 오류");const ids=new Set();for(const s of doc.strategies){assert(typeof s.id==="string"&&s.id&&!ids.has(s.id)&&typeof s.name==="string"&&s.name.trim()&&s.name.length<=120,"전략 이름·ID 오류");ids.add(s.id);if(s.plan!==undefined)validatePlan(s.plan);validateActualOrigin(s);assert(["active","closed"].includes(s.status),"지원하지 않는 전략 상태");if(s.status==="closed")validateClosure(s);assert(typeof s.accountId==="string"&&s.accountId&&typeof s.startedAt==="string"&&Number.isFinite(Date.parse(s.startedAt)),"시작 정보 오류");assert(s.target&&(s.target.kind==="stock"&&/^[A-Z][A-Z0-9.-]{0,15}$/.test(s.target.symbol)||s.target.kind==="cash"&&["USD","KRW"].includes(s.target.symbol))&&["growth","direct"].includes(s.target.mode)&&finite(s.target.value)&&s.target.value>0,"목표 오류");assert(finite(s.baseline?.quantity)&&s.baseline.quantity>0&&finite(s.baseline.valueUsd)&&s.baseline.valueUsd>0&&(s.target.mode!=="direct"||s.target.value>s.baseline.quantity),"시작 기준 오류");assert(Array.isArray(s.openingAssets)&&s.openingAssets.length>0&&Array.isArray(s.existingEntryIds)&&s.existingEntryIds.every(x=>typeof x==="string")&&new Set(s.existingEntryIds).size===s.existingEntryIds.length&&Array.isArray(s.allocations),"전략 배정 형식 오류");if(s.openingSignatures!==undefined)assert(Array.isArray(s.openingSignatures)&&s.openingSignatures.length===s.existingEntryIds.length&&s.openingSignatures.every(x=>typeof x==='string'),'시작 원장 검증 정보 오류');const keys=new Set();for(const a of s.openingAssets){validAsset(a);assert(a.accountId===s.accountId&&!keys.has(assetKey(a)),"시작 자산 중복/계좌 오류");keys.add(assetKey(a))}const alloc=new Set();for(const a of s.allocations){assert(a&&typeof a.entryId==="string"&&!alloc.has(a.entryId)&&finite(a.quantity)&&a.quantity>0&&typeof a.signature==="string"&&(a.fundingFx===undefined||finite(a.fundingFx)&&a.fundingFx>0),"거래 배정 오류");alloc.add(a.entryId)}}return true}

export function createStrategy({id,name,accountId,target,baseline,assets,ledger,startedAt,plan}){assert(ledger?.accounts?.some(a=>a.id===accountId)&&Array.isArray(ledger.entries),"계좌 없음");const s={id,name:name.trim(),accountId,status:"active",startedAt,target:{...target},baseline:{...baseline},openingAssets:assets.map(a=>({...a})),existingEntryIds:ledger.entries.filter(e=>e.accountId===accountId).map(e=>e.id),openingSignatures:ledger.entries.filter(e=>e.accountId===accountId).map(openingSignature),allocations:[],...(plan?{plan:JSON.parse(JSON.stringify(plan))}:{})};validateDocument({version:1,strategies:[s]});return s}

export function eligibleTrades(s,ledger){const prior=new Set(s.existingEntryIds);return ledger.entries.filter(e=>e.accountId===s.accountId&&!prior.has(e.id)&&(stockTrade(e)?e.currency==="USD":(credit(e)||debit(e)||e.type==="FX")&&["USD","KRW"].includes(e.currency))&&typeof e.date==="string"&&e.date>=s.startedAt.slice(0,10)).sort((a,b)=>a.date.localeCompare(b.date)||Number(a.created||0)-Number(b.created||0)||a.id.localeCompare(b.id))}

export function withTradeAllocation(s,ledger,entryId,quantity,settlementFor,fundingFx){assert(s.status==="active","종료 전략 수정 불가");const e=eligibleTrades(s,ledger).find(e=>e.id===entryId);assert(e&&finite(quantity)&&quantity>0&&quantity<=allocationLimit(e)+1e-8,"배정 가능한 거래·수량이 아닙니다");if(needsFundingFx(e))assert(finite(fundingFx)&&fundingFx>0,"원화 입출금 배정에는 거래일 적용환율이 필요합니다.");return {...s,allocations:[...s.allocations.filter(a=>a.entryId!==entryId),{entryId,quantity,signature:entrySignature(e,settlementFor),...(needsFundingFx(e)?{fundingFx}:{})}]}}

export function replayDocument(doc,ledger,settlementFor,validateAllocation,accounts){validateDocument(doc);assert(typeof settlementFor==="function","정산 계산 없음");const allocated=new Map(),projected=[];const origins=new Set();for(const s of doc.strategies){if(s.status==='active')verifyActualOpening(s,ledger);for(const id of s.actualOrigin?.entryIds||[]){assert(!origins.has(id),'실제 시작 거래 중복 등록');origins.add(id)}}for(const s of doc.strategies)for(const a of s.allocations)assert(!origins.has(a.entryId),'실제 시작 거래 중복 배정');for(const s of doc.strategies.filter(s=>s.status==="closed"))for(const a of s.allocations)allocated.set(a.entryId,(allocated.get(a.entryId)||0)+a.quantity);for(const s of doc.strategies){if(s.status==="closed"){projected.push({...s,assets:s.closure.assets.map(a=>({...a}))});continue;}if(s.openingSignatures){const entries=new Map(ledger.entries.filter(e=>e.accountId===s.accountId).map(e=>[e.id,e]));assert(s.existingEntryIds.every((id,i)=>entries.has(id)&&openingSignature(entries.get(id))===s.openingSignatures[i]),'전략 시작 전 거래 변경 또는 삭제: '+s.name);const prior=new Set(s.existingEntryIds);assert(![...entries.values()].some(e=>!prior.has(e.id)&&e.date<s.startedAt.slice(0,10)),'전략 시작 전 거래 추가: '+s.name);}const eligible=new Map(eligibleTrades(s,ledger).map(e=>[e.id,e])),positions=new Map(s.openingAssets.map(a=>[assetKey(a),{...a}]));const resolved=s.allocations.map(a=>{const e=eligible.get(a.entryId);assert(e&&a.signature===entrySignature(e,settlementFor),"원장 거래 변경 또는 삭제: "+s.name);const n=(allocated.get(e.id)||0)+a.quantity;assert(n<=allocationLimit(e)+1e-8,"거래 수량·금액 중복 배정: "+(e.symbol||e.currency));allocated.set(e.id,n);return {a,e}}).sort((x,y)=>x.e.date.localeCompare(y.e.date)||x.e.id.localeCompare(y.e.id));
 // Manual creation time is not execution time. A strategy is a date-level
 // accounting view, not an intraday buying-power or settlement simulation.
 // Accumulate net asset changes per trade date and validate at day end.
 const daily=new Map();
 function adjust(kind,symbol,delta){const row={accountId:s.accountId,kind,symbol,quantity:0},key=assetKey(row),p=daily.get(key)||row;p.quantity+=delta;assert(finite(p.quantity),"거래 증감액 오류");daily.set(key,p)}
 function finishDay(date){for(const [key,change] of daily){const p=positions.get(key)||{...change,quantity:0};const n=p.quantity+change.quantity;const label=change.kind==="cash"?change.symbol+" 현금":change.symbol+" (주식·ETF)";const unit=change.kind==="cash"?change.symbol:"주";assert(finite(n)&&n>=-1e-7,"전략 내 잔고 부족: "+date+" "+label+" · 일말 부족 "+Math.max(0,-n).toLocaleString("en-US",{maximumFractionDigits:8})+" "+unit+" · "+s.name);p.quantity=Math.max(0,n);positions.set(key,p)}daily.clear()}
 let netFundingUsd=0,currentDate=null;for(const {a,e} of resolved){if(currentDate!==e.date){if(currentDate!==null)finishDay(currentDate);currentDate=e.date}if(stockTrade(e)){const amount=settlementFor(e)*a.quantity/allocationLimit(e);assert(finite(amount)&&amount>=0,"정산금액 오류");const sign=e.type==="BUY"?1:-1;adjust("stock",e.symbol,sign*a.quantity);adjust("cash","USD",-sign*amount)}else if(e.type==="FX"){assert(["USD","KRW"].includes(e.toCurrency)&&e.toCurrency!==e.currency&&finite(Number(e.toAmount))&&Number(e.toAmount)>0,"환전 기록 오류");adjust("cash",e.currency,-a.quantity);adjust("cash",e.toCurrency,Number(e.toAmount)*a.quantity/allocationLimit(e));}else{const sign=credit(e)?1:-1;adjust("cash",e.currency,sign*a.quantity);if(external(e)){if(needsFundingFx(e))assert(finite(a.fundingFx)&&a.fundingFx>0,"입출금 환율 없음");netFundingUsd+=sign*a.quantity/(needsFundingFx(e)?a.fundingFx:1)}}}if(currentDate!==null)finishDay(currentDate);projected.push({...s,netFundingUsd,assets:[...positions.values()].filter(a=>a.quantity>1e-8)})}validateAllocation(projected,accounts);return projected}

// Batch only adds new explicit allocations; no overwrite of existing or partial
// allocations. Caller must replay the whole document before saving.
export function withNewTradeBatch(s,ledger,selections,settlementFor){
 assert(s.status==='active'&&Array.isArray(selections)&&selections.length>0,'반영할 신규 거래를 선택하세요.');
 const ids=new Set(s.allocations.map(a=>a.entryId)),eligible=new Map(eligibleTrades(s,ledger).map(e=>[e.id,e]));
 let next=s;
 for(const item of selections){
  const e=eligible.get(item.entryId);
  assert(e&&!ids.has(item.entryId),'이미 배정되었거나 선택할 수 없는 거래');
  ids.add(item.entryId);
  next=withTradeAllocation(next,ledger,e.id,allocationLimit(e),settlementFor,item.fundingFx);
 }
 return next;
}

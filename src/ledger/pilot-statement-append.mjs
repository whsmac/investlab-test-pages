import {reconcileSamsungOverlap} from './pilot-statement-reconcile.mjs?v=20261204-r2';
import {validateLedger} from './pilot-ledger-validation.mjs';

const canonical = v => Array.isArray(v) ? v.map(canonical) : v && typeof v==='object' ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])) : v;
const same = (a,b) => JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const copy = v => JSON.parse(JSON.stringify(v));
const validDate = s => typeof s==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;

/**
 * Read-only staging of already normalized, source-verified statement rows.
 * Adapters must preserve stable IDs and source ordering; no PDF/Excel parsing here.
 * Conservative append-only policy: any unknown row on an existing account's
 * last transaction date or earlier requires separate reconciliation.
 */
export function previewStatementAppend(ledger,{accountId,entries}={}){
 validateLedger(ledger);
 if(!ledger.accounts.some(a=>a.id===accountId))throw Error('등록 대상 계좌가 없습니다.');
 if(!Array.isArray(entries)||entries.length===0||entries.length>10000)throw Error('등록 대상은 1~10,000건이어야 합니다.');
 const existing=new Map(ledger.entries.map(e=>[e.id,e]));
 const lastDate=ledger.entries.filter(e=>e.accountId===accountId).reduce((d,e)=>e.date>d?e.date:d,'');
 const seen=new Set(),order=new Set(),added=[],duplicates=[],legacyMatches=[];
 const reconciliation=reconcileSamsungOverlap(ledger,accountId,entries);
 if(reconciliation.issues.length){const issue=reconciliation.issues[0];const labels={conflict:'기존 거래 ID의 내용이 다릅니다',ambiguous:'중복 후보가 여러 건이거나 반복 사용됨',manual:'수동 등록 거래와 대조 필요',unmatched:'기존 거래기간과 겹칩니다', 'existing-unmatched':'기존 원장 거래가 자료에 누락되었습니다'};throw Error(issue.date+' '+labels[issue.kind]+' · '+reconciliation.issues.length+'건 대조 필요');}
 for(const row of entries){
  if(!row||typeof row.id!=='string'||!row.id.trim()||row.accountId!==accountId||!validDate(row.date)||!Number.isSafeInteger(row.created)||row.created<0)throw Error('거래 식별값, 계좌, 날짜 또는 순서가 올바르지 않습니다.');
  if(seen.has(row.id))throw Error('업로드 자료 안에 중복 거래 ID가 있습니다.');
  seen.add(row.id);
  if(row.type==='OPEN')throw Error('초기 보유는 기존 원장의 초기 보유 등록을 이용하세요.');
  if(row.brokerage?.format!=='STATEMENT_V1')throw Error('증권사 원본 검산 정보가 필요합니다.');
  const matchedId=reconciliation.matched.get(row.id);
  if(matchedId){duplicates.push(row.id);if(matchedId!==row.id)legacyMatches.push({incomingId:row.id,existingId:matchedId});continue;}
  const prior=existing.get(row.id);
  if(prior){
   if(!same(prior,row))throw Error('기존 거래 ID의 내용이 다릅니다. 원본 대조가 필요합니다.');
   duplicates.push(row.id);continue;
  }
  if(row.date<=lastDate)throw Error('기존 거래기간과 겹칩니다. 자동 등록하지 않고 대조해야 합니다.');
  const key=row.date+'|'+row.created;
  if(order.has(key))throw Error('같은 날짜의 거래 순서를 확인하세요.');
  order.add(key);added.push(copy(row));
 }
 added.sort((a,b)=>a.date.localeCompare(b.date)||a.created-b.created);
 const candidate=copy(ledger);
 candidate.entries.push(...added);
 validateLedger(candidate);
 return {accountId,addedCount:added.length,duplicateCount:duplicates.length,addedIds:added.map(e=>e.id),duplicateIds:duplicates,legacyMatches,candidate};
}

// Re-run all checks against current local ledger before handing off to the
// existing authenticated, revision-checked cloud save flow.
export function confirmStatementAppend(currentLedger,request,preview){
 const fresh=previewStatementAppend(currentLedger,request);
 if(!preview||!same(preview,fresh))throw Error('검토 이후 원장이 변경되었습니다. 다시 검토하세요.');
 return fresh.candidate;
}

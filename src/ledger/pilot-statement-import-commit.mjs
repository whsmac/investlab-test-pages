import {reviewStatementBatch} from './pilot-statement-import-review.mjs';
import {validateLedger} from './pilot-ledger-validation.mjs';
import {tradeSettlement,tradeExecutionPrice} from './pilot-brokerage-settlement.mjs';
import {projectLedger} from './pilot-portfolio-projection.mjs';
export const stableStatementLedger=value=>JSON.stringify(value,(key,item)=>item&&typeof item==='object'&&!Array.isArray(item)?Object.fromEntries(Object.keys(item).sort().map(k=>[k,item[k]])):item);
export function planStatementAppend(db,rows,accountId){
 const review=reviewStatementBatch(db,rows,accountId,{validateLedger,tradeSettlement,tradeExecutionPrice});
 const before=projectLedger(db,accountId);
 if(!review.ready)return {...review,before,after:null};
 const preview={...db,entries:[...db.entries,...review.additions]};
 return {...review,before,after:projectLedger(preview,accountId),snapshot:stableStatementLedger(db)};
}
export function buildStatementAppend(db,rows,accountId,reviewedSnapshot,newId){
 if(stableStatementLedger(db)!==reviewedSnapshot)throw Error('원장이 미리보기 이후 변경되었습니다. 다시 분석하세요.');
 const plan=planStatementAppend(db,rows,accountId);
 if(!plan.ready)throw Error(plan.validationError||'신규 거래 검증이 통과되지 않았습니다.');
 const ids=new Set(db.entries.map(e=>e.id));
 const additions=plan.additions.map(e=>{
  const id=newId();
  if(typeof id!=='string'||!id||id.startsWith('statement-preview-')||ids.has(id))throw Error('신규 거래 ID 생성 실패');
  ids.add(id);return {...e,id};
 });
 const payload={...db,entries:[...db.entries,...additions]};
 validateLedger(payload);
 if(stableStatementLedger(payload).length>700000)throw Error('서버 원장 용량 제한을 초과합니다.');
 return {payload,added:additions.length};
}
// Adapter contract: read and conditionalWrite act on the captured authenticated user only.
// Nothing is persisted before the explicit conditional write. Never retry an ambiguous write.
export async function commitStatementAppend({db,rows,accountId,reviewedSnapshot,revision,newId,assertCurrent,read,conditionalWrite}){
 if(typeof revision!=='string'||!revision)throw Error('서버 원장을 먼저 동기화하세요.');
 const next=buildStatementAppend(db,rows,accountId,reviewedSnapshot,newId);
 await assertCurrent();
 const remote=await read();
 if(!remote||remote.updated_at!==revision||stableStatementLedger(remote.payload)!==reviewedSnapshot)throw Error('서버 원장이 변경되었습니다. 다시 불러온 후 분석하세요.');
 await assertCurrent();
 const result=await conditionalWrite(next.payload,revision);
 if(!Array.isArray(result)||result.length!==1||typeof result[0]?.updated_at!=='string'||result[0].updated_at===revision)throw Error('서버 저장 결과를 확인하지 못했습니다. 재등록 전 서버 원장을 확인하세요.');
 return {...next,revision:result[0].updated_at};
}

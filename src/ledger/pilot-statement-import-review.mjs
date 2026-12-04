// B-3 read-only verification; preview IDs never persisted. Existing entries are never modified.
export function reviewStatementBatch(db,rows,accountId,{validateLedger,tradeSettlement,tradeExecutionPrice}){
 if(!db.accounts?.some(a=>a.id===accountId))throw Error('등록된 대상 계좌가 필요합니다.');
 validateLedger(db);
 if(!Array.isArray(rows)||!rows.length)throw Error('검토할 거래가 없습니다.');
 const existing=db.entries.filter(e=>e.accountId===accountId);
 const latest=existing.reduce((d,e)=>e.date>d?e.date:d,'');
 const near=(a,b)=>typeof a==='number'&&typeof b==='number'&&Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-7;
 const stock=r=>['BUY','SELL'].includes(r.type);
 const key=r=>JSON.stringify([r.date,r.type,r.currency,r.symbol||'',r.toCurrency||null]);
 const sameTrade=(r,e)=>key(r)===key(e)&&(stock(r)?
 near(r.qty,e.qty)&&near(r.price,tradeExecutionPrice(e))&&near(r.settlementAmount,tradeSettlement(e)):
 near(r.amount,e.amount)&&(r.type!=='FX'||near(r.toAmount,e.toAmount)));
 const sameProof=(r,e)=>{const p=e.brokerage;if(p?.format!=='STATEMENT_V1'||!p.postCash)return false;
 const k=Object.keys(r.postCash).sort(),j=Object.keys(p.postCash).sort();
 return k.length===j.length&&k.every((v,i)=>v===j[i]&&near(r.postCash[v],p.postCash[v]))&&(!stock(r)||near(r.postQty,p.postQty));};
 const sourceKey=r=>r.page+':'+r.seq;
 const proofCounts=new Map(),sourceCounts=new Map();
 for(const x of rows){if(!x.ok||x.warnings?.length||x.record.accountId!==accountId)continue;
 const r=x.record,p=JSON.stringify([key(r),r.qty,r.price,r.amount,r.toAmount,r.settlementAmount,r.postQty,Object.entries(r.postCash).sort()]);
 proofCounts.set(p,(proofCounts.get(p)||0)+1);sourceCounts.set(sourceKey(r),(sourceCounts.get(sourceKey(r))||0)+1);}
 const report=[],additions=[];let lastDate='',lastPage=0,lastSeq=0;
 const maxCreated=db.entries.reduce((m,e)=>Math.max(m,Number(e.created)||0),0);
 const usedIds=new Set(db.entries.map(e=>e.id));
 for(const x of rows){
 const result=(status,message)=>report.push({row:x.row,status,message});
 if(!x.ok){result('blocked',x.error||'형식 오류');continue;}
 const r=x.record;
 if(r.accountId!==accountId||!Array.isArray(x.warnings)||x.warnings.length){result('blocked','계좌 또는 원본 검산자료 확인 필요');continue;}
 const p=JSON.stringify([key(r),r.qty,r.price,r.amount,r.toAmount,r.settlementAmount,r.postQty,Object.entries(r.postCash).sort()]);
 if(proofCounts.get(p)>1||sourceCounts.get(sourceKey(r))>1){result('blocked','파일 내부 중복 가능성');continue;}
 if(r.date<lastDate||r.page<lastPage||(r.page===lastPage&&r.seq<=lastSeq)){result('blocked','거래일 및 원본 순번의 정렬을 확인하세요');continue;}
 lastDate=r.date;lastPage=r.page;lastSeq=r.seq;
 const matches=existing.filter(e=>sameTrade(r,e)&&sameProof(r,e));
 if(matches.length===1){result('duplicate','기존 원본 거래와 정산·거래 후 잔고 일치');continue;}
 if(matches.length>1||existing.some(e=>key(e)===key(r))){result('blocked','기존 거래와 중복 또는 정산 차이 가능성');continue;}
 if(r.date<=latest){result('blocked','기존 원장 최종 거래일 이전 또는 당일: 순서 및 초기 보유 확인 필요');continue;}
 let id='statement-preview-'+x.row;while(usedIds.has(id))id+='-';usedIds.add(id);
 const entry={id,accountId,date:r.date,type:r.type,symbol:r.symbol,qty:r.qty,price:r.price,currency:r.currency,amount:r.amount,toCurrency:r.toCurrency,toAmount:r.toAmount,note:r.note,created:maxCreated+additions.length+1,brokerage:{format:'STATEMENT_V1',page:r.page,seq:r.seq,postCash:{...r.postCash},...(stock(r)?{postQty:r.postQty}:{})},...(stock(r)?{settlementAmount:r.settlementAmount,executionPrice:r.price,...(r.commissionUsd===null?{}:{commissionUsd:r.commissionUsd})}:{})};
 if(r.type==='FX')entry.appliedRate=r.currency==='USD'?r.toAmount/r.amount:r.amount/r.toAmount;
 additions.push(entry);result('new','신규 후보');
 }
 let validationError=null;
 if(!report.some(r=>r.status==='blocked')&&additions.length){
 try{validateLedger({...db,entries:[...db.entries,...additions]});}
 catch(e){validationError=e.message;}
 }
 const blocked=report.filter(r=>r.status==='blocked').length;
 return {report,additions,counts:{new:additions.length,duplicate:report.filter(r=>r.status==='duplicate').length,blocked},validationError,ready:blocked===0&&!validationError&&additions.length>0};
}

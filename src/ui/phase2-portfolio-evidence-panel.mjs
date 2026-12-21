import {portfolioEvidence,evidenceKeys} from '../analysis/phase2-portfolio-evidence.mjs'

export async function readEvidence({client,ownerId,accountId,entries,isCurrent}){
 async function verify(){
  const {data,error}=await client.auth.getUser()
  if(error||!ownerId||data?.user?.id!==ownerId||!isCurrent())throw Error('Session changed')
 }
 await verify()
 const {data,error}=await client.from('investlab_phase2_documents')
  .select('user_id,module,document_key,revision,payload')
  .eq('user_id',ownerId).eq('module','research_reference').in('document_key',evidenceKeys)
 if(error||!isCurrent())throw Error('Evidence unavailable')
 await verify()
 return portfolioEvidence({ownerId,accountId,entries,docs:data})
}
export function evidenceLines(r){
 const usd=n=>(n/100).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2})
 return [
  '연계 외화계좌 명세서 '+r.start+' ~ '+r.end,
  '매매 정산 일치 '+r.netMatched+'건 · 비용 확인 필요 '+r.unknownCost+'건',
  ...(r.costDifferences||[]).map(x=>'거래일 '+x.tradeDate+' · 처리일 '+x.settlementDate+' · 체결액과 정산액 차이 '+usd(x.differenceCents)+'달러 (비용 항목 미확정)'),
  '예수금 잔액 '+r.cashChecks+'건과 매매 후 보유수량 '+r.holdingChecks+'건의 흐름을 확인했습니다.',
  '명세서 입금 일치 '+r.matchedDeposits+'건 · 직접 확인한 입금 '+r.confirmedFunding+'건 ('+usd(r.confirmedCents)+'달러)',
  '배당 추정 '+r.possibleIncome+'건 ('+usd(r.pendingCents)+'달러) · 배당 수익 확정 보류',
  '거래일과 처리일을 구분했습니다. 검토 결과는 원장 잔액이나 전략 수익률을 변경하지 않습니다.'
 ]
}

export function mountPortfolioEvidence({box,output,account,session,scope=window}){
 let serial=0,subscription
 function clear(){
  serial++
  output.replaceChildren()
  box.open=false
  subscription?.unsubscribe()
  subscription=undefined
 }
 box.ontoggle=async()=>{
  if(!box.open){clear();return}
  const id=++serial
  const current=session()
  const accountId=account.value
  const active=()=>serial===id&&box.open&&!scope.document.hidden
  const isCurrent=()=>{
   const now=session()
   return active()&&account.value===accountId&&current.ownerId===now.ownerId&&current.entries===now.entries
  }
  output.textContent='원장과 증빙을 대조하고 있습니다.'
  try{
   subscription?.unsubscribe()
   subscription=current.client.auth.onAuthStateChange((event,s)=>{
    if(serial===id&&(event==='SIGNED_OUT'||s?.user?.id!==current.ownerId))clear()
   }).data.subscription
   const result=await readEvidence({...current,accountId,isCurrent})
   if(!isCurrent()){if(id===serial)clear();return}
   output.replaceChildren()
   for(const line of evidenceLines(result)){
    const p=scope.document.createElement('p')
    p.textContent=line
    output.append(p)
   }
  }catch{
   if(id!==serial)return
   if(!isCurrent()){clear();return}
   output.textContent='선택한 계좌와 현재 원장의 증빙을 확인할 수 없습니다. 계좌와 로그인 상태를 확인하세요.'
  }
 }
 account.addEventListener('change',clear)
 scope.addEventListener('pagehide',clear)
 scope.addEventListener('storage',clear)
 scope.document.addEventListener('visibilitychange',()=>{if(scope.document.hidden)clear()})
 return clear
}

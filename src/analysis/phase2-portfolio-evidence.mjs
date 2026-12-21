import {reviewStatement,reviewLinkedFunding} from './phase2-private-statement-review.mjs'

export const evidenceKeys=Object.freeze(['statement_review_20261221_v1','statement_review_header_20261221_v1','statement_review_funding_20261221_v1'])
const requireMatch=ok=>{if(!ok)throw Error('Portfolio evidence needs review')}
const trade=e=>e.type==='BUY'||e.type==='SELL'
const matches=(e,r)=>e.type===r.type && e.date===r.ledgerDate && e.symbol===r.symbol &&
 e.qty===r.qty && e.price===r.price && e.amount===r.amount
const exactCents=(value,cents)=>Number.isFinite(value)&&Number.isSafeInteger(cents)&&Math.abs(value*100-cents)<1e-7

// A dated reconciliation only. Never mutate entries, award strategy credit or infer income.
export function portfolioEvidence({ownerId,docs,entries,accountId}){
 requireMatch(typeof ownerId==='string'&&ownerId.trim()&&docs.length===3)
 const [statement,header,funding]=evidenceKeys.map(k=>{
  const d=docs.find(x=>x.document_key===k)
  requireMatch(d?.user_id===ownerId && d.module==='research_reference' && d.revision===1)
  const p=d.payload
  requireMatch(p.format==='INVESTLAB_PRIVATE_STATEMENT_REVIEW_V1' && p.status==='review_only' &&
    p.writeLedger===false && p.performanceVerified===false && p.currency==='USD')
  return p
 })
 const account=header.ledgerAccountId
 requireMatch(typeof account==='string'&&account.trim()&&(accountId==='ALL'||accountId===account))
 requireMatch(header.kind==='header_addendum'&&header.parentKey===evidenceKeys[0]&&header.rows.length===2&&
  funding.kind==='linked_bank_funding'&&funding.parentKey===evidenceKeys[1]&&funding.additionalCashCents===0&&
  statement.amountUnit==='cent'&&header.amountUnit==='cent'&&statement.maxLagCalendarDays===4)
 const scoped=entries.filter(e=>e.accountId===account)
 requireMatch(new Set(scoped.map(e=>e.id)).size===scoped.length)
 for(const r of header.rows){
  const hits=scoped.filter(e=>e.date===r.date && e.type===r.type && exactCents(e.brokerage?.postCash?.USD,r.cash) &&
    (r.type==='LINK_IN'?exactCents(e.amount,r.amount):r.type==='BUY'&&e.symbol===r.symbol&&e.qty===r.qty&&
     exactCents(e.price,r.price)&&e.brokerage.postQty===r.holding))
  requireMatch(hits.length===1)
 }
 requireMatch(statement.rows.length===22 && statement.comparison.length===16 && funding.rows.length===3)
 const start=statement.rows.map(r=>r.date).sort()[0],end=statement.rows.map(r=>r.date).sort().at(-1)
 requireMatch(start>=header.start && end<=header.end)
 const opening=scoped.filter(e=>e.date<start && e.brokerage)
  .sort((a,b)=>b.date.localeCompare(a.date)||b.brokerage.seq-a.brokerage.seq)
 const cash=opening.find(e=>Number.isFinite(e.brokerage.postCash?.USD))?.brokerage.postCash.USD
 const openingCash=Math.round(cash*100)
 requireMatch(exactCents(cash,openingCash))
 const positions=Object.fromEntries(statement.rows.filter(trade).map(r=>[r.symbol,
  opening.find(e=>e.symbol===r.symbol && trade(e))?.brokerage.postQty]))
 const period=scoped.filter(e=>e.date>=start&&e.date<=end&&e.currency==='USD')
 requireMatch(period.length===statement.comparison.length)
 const reviewed=statement.comparison.map(r=>{
  const hits=period.filter(e=>matches(e,r))
  requireMatch(hits.length===1)
  return hits[0]
 })
 requireMatch(new Set(reviewed).size===period.length)
 const result=reviewStatement(reviewed,statement.rows,{openingCash,positions,maxDays:statement.maxLagCalendarDays,includeDifferences:true})
 requireMatch(result.duplicateRows===0 && result.holdingChecks===12)
 const pending=[],costDifferences=[]
 for(const [i,r] of result.results.entries()){
  const saved=statement.comparison[i]
  requireMatch(r.status===saved.status && r.lag===saved.lag &&
    ['netMatched','feeUnknown','deposit','unmatched'].includes(r.status))
  if(r.status==='feeUnknown')costDifferences.push({tradeDate:reviewed[i].date,settlementDate:r.settlementDate,differenceCents:r.differenceCents})
  if(r.status==='unmatched')pending.push(reviewed[i])
 }
 requireMatch(pending.length===funding.rows.length)
 const amounts=reviewLinkedFunding(pending,funding.rows)
 const count=status=>result.results.filter(r=>r.status===status).length
 return {start,end,cashChecks:result.cashChecks,holdingChecks:result.holdingChecks,
  netMatched:count('netMatched'),unknownCost:count('feeUnknown'),costDifferences,matchedDeposits:count('deposit'),
  confirmedFunding:funding.rows.filter(d=>d.basis==='owner_confirmed_bank_funding').length,
  possibleIncome:funding.rows.filter(d=>d.basis==='possible_dividend').length,
  ...amounts}
}

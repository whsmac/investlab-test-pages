// Caller supplies one owner's single account, USD only. Statement amounts in integer cents.
// Matching is evidence for review only. Never merge settlement and execution dates.
const check = ok => { if (!ok) throw Error('Invalid statement review input') }
const int = Number.isSafeInteger
function day(date) {
  check(typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date))
  const t = Date.parse(date+'T00:00:00Z')
  check(Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === date)
  return t/86400000
}
function cents(n) {
  check(Number.isFinite(n) && n >= 0 && int(Math.round(n*100)) && Math.abs(n*100-Math.round(n*100)) < 1e-7)
  return Math.round(n*100)
}
const trade = r => ['BUY','SELL'].includes(r.type)
const symbolOK = s => typeof s === 'string' && /^[A-Z][A-Z0-9.-]*$/.test(s)
export function reviewStatement(entries, rows, {openingCash, positions, maxDays, includeDifferences=false}) {
  check(int(openingCash) && int(maxDays) && maxDays >= 0 && rows.length && entries.length)
  const holdings = new Map(Object.entries(positions))
  let cash = openingCash
  const seen = new Map()
  for (const r of rows) {
    day(r.date)
    check(int(r.seq) && r.seq>0 && int(r.net) && r.net>0 && int(r.cash) &&
      ['BUY','SELL','IN','OUT','DIV','TAX'].includes(r.type))
    const key=r.date+'/'+r.seq
    const prior=seen.get(key)
    if (prior) check(['type','net','cash','symbol','qty','price','holding'].every(k=>prior[k]===r[k]))
    else seen.set(key,r)
  }
  const ordered=[...seen.values()].sort((a,b)=>day(a.date)-day(b.date)||a.seq-b.seq)
  let prev
  for (const r of ordered) {
    check(r.seq===(prev?.date===r.date?prev.seq+1:1))
    prev=r
    cash+=['BUY','OUT','TAX'].includes(r.type)?-r.net:r.net
    check(int(cash) && cash===r.cash)
    if (!trade(r)) continue
    const start=holdings.get(r.symbol)
    check(symbolOK(r.symbol) && int(start) && start>=0 && int(r.qty) && r.qty>0 &&
      int(r.price) && r.price>0 && int(r.qty*r.price) && int(r.holding) && r.holding>=0 &&
      start+(r.type==='BUY'?r.qty:-r.qty)===r.holding)
    holdings.set(r.symbol,r.holding)
  }
  const choices=entries.map(e=>{
    check(e.currency==='USD' && (trade(e)||e.type==='DEPOSIT'))
    if (trade(e)) check(symbolOK(e.symbol) && int(e.qty) && e.qty>0 && cents(e.price)>0)
    else check(cents(e.amount)>0)
    const t=day(e.date)
    return ordered.filter(r=>{
      const lag=day(r.date)-t
      if (e.type==='DEPOSIT') return lag===0 && r.type==='IN' && r.net===cents(e.amount)
      return lag>=0 && lag<=maxDays && r.type===e.type && r.symbol===e.symbol &&
        r.qty===e.qty && r.price===cents(e.price)
    })
  })
  const results=choices.map((matches,i)=>{
    if (!matches.length) return {status:'unmatched'}
    const [r]=matches
    if (matches.length!==1 || choices.filter(c=>c.includes(r)).length!==1) return {status:'ambiguous'}
    const lag=day(r.date)-day(entries[i].date)
    if (!trade(r)) return {status:'deposit',lag}
    const diff=(r.net-r.qty*r.price)*(r.type==='BUY'?1:-1)
    const fee=entries[i].feeUsd
    return {status:diff<0?'conflict':fee==null?'feeUnknown':cents(fee)===diff?'netMatched':'conflict',lag,
      ...(includeDifferences&&fee==null&&diff>=0?{settlementDate:r.date,differenceCents:diff}:{})}
  })
  return {results,uniqueRows:ordered.length,duplicateRows:rows.length-ordered.length,
    cashChecks:ordered.length,holdingChecks:ordered.filter(trade).length,
    accountVerified:false,performanceVerified:false,writeLedger:false}
}

// One owner, one linked bank + broker scope. Classify existing rows, never post new cash.
// A bank conversion confirms USD availability, not a contribution to the total portfolio.
export function reviewLinkedFunding(entries, decisions) {
  check(Array.isArray(entries) && Array.isArray(decisions))
  const byId=new Map()
  for(const e of entries) {
    check(typeof e.id==='string' && e.id.trim() && !byId.has(e.id))
    byId.set(e.id,e)
  }
  const used=new Set()
  let confirmedCents=0, pendingCents=0
  for(const d of decisions) {
    const e=byId.get(d.entryId)
    check(e && !used.has(e.id) && e.type==='DEPOSIT' && e.currency==='USD' &&
      e.date===d.date && day(e.date)>=0 && d.amountCents>0 && cents(e.amount)===d.amountCents)
    used.add(e.id)
    if(d.basis==='owner_confirmed_bank_funding') confirmedCents+=d.amountCents
    else {
      check(d.basis==='possible_dividend' && symbolOK(d.symbol))
      pendingCents+=d.amountCents
    }
    check(int(confirmedCents) && int(pendingCents))
  }
  return {confirmedCents,pendingCents,additionalCashCents:0,dividendRecognizedCents:0,
    externalContributionCents:null,performanceVerified:false,writeLedger:false}
}

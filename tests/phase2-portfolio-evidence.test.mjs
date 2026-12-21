import test from 'node:test'
import assert from 'node:assert/strict'
import {portfolioEvidence,evidenceKeys} from '../src/analysis/phase2-portfolio-evidence.mjs'
import {mountPortfolioEvidence,readEvidence} from '../src/ui/phase2-portfolio-evidence-panel.mjs'
function sample(){
 const entries=[],rows=[],comparison=[],funds=[]
 const day=i=>'2024-01-'+String(i).padStart(2,'0')
 function entry(e){entries.push({...e,id:'e'+entries.length,accountId:'A',currency:'USD'})}
 entry({date:day(1),type:'LINK_IN',amount:20,brokerage:{seq:1,postCash:{USD:20}}})
 entry({date:day(2),type:'BUY',qty:1,price:1,symbol:'ABC',brokerage:{seq:1,postCash:{USD:19},postQty:1}})
 for(let i=0;i<12;i++){
  const date=day(3+i),trade={type:'BUY',qty:1,price:(100+i)/100,symbol:'ABC',amount:0}
  entry({...trade,date,feeUsd:i===0?null:0})
  rows.push({date,seq:1,type:'BUY',symbol:'ABC',qty:1,price:100+i,net:100+i,cash:1800-i*100-i*(i+1)/2,holding:i+2})
  comparison.push({...trade,ledgerDate:date,lag:0,status:i===0?'feeUnknown':'netMatched'})
 }
 for(let i=0;i<10;i++)rows.push({date:day(15+i),seq:1,type:'IN',cash:734+i*100,net:100})
 for(let i=0;i<4;i++){
  const date=day(15+i),dep={type:'DEPOSIT',qty:0,price:0,symbol:'',amount:i+1}
  entry({...dep,date})
  comparison.push({...dep,ledgerDate:date,...(i?{status:'unmatched'}:{status:'deposit',lag:0})})
  if(i)funds.push({date,entryId:entries.at(-1).id,amountCents:(i+1)*100,basis:i===3?'possible_dividend':'owner_confirmed_bank_funding',symbol:'ABC'})
 }
 const docs=[{rows,comparison,maxLagCalendarDays:4},{kind:'header_addendum',parentKey:evidenceKeys[0],ledgerAccountId:'A',start:day(1),end:day(30),rows:[
  {date:day(1),type:'LINK_IN',amount:2000,cash:2000},{date:day(2),type:'BUY',symbol:'ABC',price:100,qty:1,cash:1900,holding:1}]},
  {kind:'linked_bank_funding',parentKey:evidenceKeys[1],rows:funds,additionalCashCents:0}].map((x,i)=>({
   document_key:evidenceKeys[i],user_id:'user',module:'research_reference',revision:1,payload:{...x,format:'INVESTLAB_PRIVATE_STATEMENT_REVIEW_V1',status:'review_only',writeLedger:false,performanceVerified:false,currency:'USD',amountUnit:'cent'}}))
 return {ownerId:'user',accountId:'ALL',entries,docs}
}
test('recomputes from opening balances, keeps performance blocked, never mutates',()=>{
 const x=sample(),copy=structuredClone(x),r=portfolioEvidence(x)
 assert.deepEqual(x,copy)
 assert.equal(r.netMatched,11);assert.equal(r.unknownCost,1)
 assert.equal(r.confirmedCents,500);assert.equal(r.pendingCents,400);assert.equal(r.dividendRecognizedCents,0)
 assert.equal(r.writeLedger,false);assert.equal(r.performanceVerified,false)
 assert.ok(!JSON.stringify(r).includes('ABC'))
})
test('foreign owner, account, broken lineage, stale input and missing fee changes fail closed',()=>{
 for(const change of [x=>x.ownerId='other',x=>x.accountId='B',x=>x.docs[1].payload.parentKey='bad',x=>x.entries[1].brokerage.postQty++,
  x=>x.entries[2].feeUsd=0,x=>x.docs[0].payload.rows[3].cash++,x=>x.docs[2].payload.rows.pop(),x=>x.entries.pop(),x=>x.docs[2].revision++]) {
  const x=sample();change(x);assert.throws(()=>portfolioEvidence(x))
 }
})
function setup(){
 const x=sample(),listeners={},box={open:true},account={value:'ALL',addEventListener(k,f){listeners[k]=f}}
 const output={children:[],replaceChildren(){this.children=[];this.textContent=''},append(p){this.children.push(p)}}
 const scope={...account,document:{...account,hidden:false,createElement:()=>({})}}
 let user=x.ownerId
 const client={auth:{getUser:async()=>({data:{user:{id:user}}}),onAuthStateChange(fn){listeners.auth=fn;return {data:{subscription:{unsubscribe(){}}}}}},
 from(table){assert.equal(table,'investlab_phase2_documents');return this},select(){return this},eq(k,v){assert.equal(v,k==='user_id'?'user':'research_reference');return this},
 in(k,v){assert.equal(k,'document_key');assert.deepEqual(v,evidenceKeys);return {data:x.docs}}}
 const session=()=>({...x,client})
 mountPortfolioEvidence({box,output,account,session,scope})
 return {client,session,box,output,listeners,account,scope,change(){user='other'}}
}
test('reads only after opening and clears on all privacy boundaries',async()=>{
 for(const event of ['change','storage','pagehide','visibilitychange','auth']){
  const {box,output,listeners,scope}=setup()
  assert.equal(output.children.length,0);await box.ontoggle();assert.equal(output.children.length,7);assert.match(output.children[2].textContent,/비용 항목 미확정/)
  scope.document.hidden=true;listeners[event]('SIGNED_OUT',null)
  assert.equal(output.children.length,0);assert.equal(box.open,false)
 }
})
test('late response cannot restore closed data',async()=>{
 const {box,output,listeners}=setup()
 const loading=box.ontoggle();listeners.change();await loading
 assert.equal(output.children.length,0);assert.equal(output.textContent,'')
})
test('auth must be checked again after async query',async()=>{
 const {client,session,change}=setup(),get=client.in
 client.in=(...args)=>{change();return get(...args)}
 await assert.rejects(readEvidence({...session(),isCurrent:()=>true}))
})

test('a statement-only difference is shown in cents without assigning it to a fee',()=>{
 const x=sample(),rows=x.docs[0].payload.rows;
 rows[0].net+=3;
 for(const r of rows)r.cash-=3;
 const result=portfolioEvidence(x);
 assert.deepEqual(result.costDifferences,[{tradeDate:'2024-01-03',settlementDate:'2024-01-03',differenceCents:3}]);
 assert.equal(result.writeLedger,false);assert.equal(result.performanceVerified,false);
 assert.equal(x.entries[2].feeUsd,null);
});

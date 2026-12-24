// Synthetic private backups produced with the existing tracker and ledger code.
import {startActualStrategy} from '../../src/strategy/strategy-tracker-start.mjs';
import {replayDocument,withTradeAllocation} from '../../src/strategy/strategy-tracker-document.mjs';
import {evaluateStrategy,validateAllocation} from '../../src/strategy/investment-strategy-tracker.mjs';
import {closeStrategy} from '../../src/strategy/strategy-tracker-closure.mjs';
import {tradeSettlement} from '../../src/ledger/pilot-brokerage-settlement.mjs';
import {projectLedger} from '../../src/ledger/pilot-portfolio-projection.mjs';
export function trackerClosureFixture(){
 const accounts=['a','b','c'].map(id=>({id,name:'synthetic '+id})),start='2024-01-02',end='2024-02-01T12:00:00Z';
 const ledger={version:1,accounts,entries:accounts.flatMap(({id})=>[
  {id:id+'-open',accountId:id,date:'2024-01-01',created:1,type:'OPEN',currency:'USD',symbol:'AAA',qty:10,price:8},
  {id:id+'-sell',accountId:id,date:start,created:2,type:'SELL',currency:'USD',symbol:'AAA',qty:10,price:10},
  {id:id+'-buy',accountId:id,date:start,created:3,type:'BUY',currency:'USD',symbol:'BBB',qty:5,price:20}
 ])};
 const projection=()=>new Map(accounts.map(a=>[a.id,projectLedger(ledger,a.id)]));
 let doc={version:1,strategies:[]};
 for(const a of accounts)doc=startActualStrategy({doc,ledger,accounts:projection(),accountId:a.id,date:start,entryIds:[a.id+'-sell',a.id+'-buy'],name:'synthetic '+a.id,mode:'growth',value:20,id:'s-'+a.id});
 ledger.entries.push({id:'c-funding',accountId:'c',date:'2024-01-10',created:4,type:'DEPOSIT',currency:'USD',amount:20});
 doc.strategies[2]=withTradeAllocation(doc.strategies[2],ledger,'c-funding',20,tradeSettlement);
 const projected=replayDocument(doc,ledger,tradeSettlement,validateAllocation,projection());
 const quotes=new Map([['AAA',{price:10}],['BBB',{price:22}]]);
 const closed=projected.map(s=>closeStrategy(s,evaluateStrategy(s,quotes),{endedAt:end}));
 const tracker={format:'INVESTLAB_TRACKER_BACKUP',version:1,ownerId:'synthetic-owner',exportedAt:'2024-02-02T00:00:00Z',document:{version:1,strategies:closed}};
 const pilot={format:'INVESTLAB_PILOT_BACKUP',version:1,ownerId:'synthetic-owner',exportedAt:'2024-02-02T00:00:00Z',data:{},online:{project:'investlab-ledger-test',ledger,strategies:{}}};
 return {tracker,pilot};
}

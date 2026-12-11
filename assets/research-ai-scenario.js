/* Explicitly hypothetical scenario exchange; integer basis points; never reads accounts. */
(function(root){
"use strict";
const core=typeof module!=="undefined"&&module.exports?require("./research-ai-core.js"):root.INVESTLAB_RESEARCH;
const FORMAT="INVESTLAB_HYPOTHETICAL_SCENARIO_V1";
const symbols=new Set(["NDX","SPX","TSLA","MSFT","GOOGL","AMZN","META","CRWV","NBIS","QLD","TQQQ","BITU","USD_CASH","KRW_CASH","OTHER"]);
function fields(o,keys){if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).length!==keys.length||!keys.every(k=>Object.hasOwn(o,k)))throw Error("unexpected scenario fields")}
function int(n,min,max){if(!Number.isSafeInteger(n)||n<min||n>max)throw Error("invalid basis points");return n}
function calculate(raw){
 const p=core.strictParse(raw);fields(p,["format","hypothetical","positions"]);
 if(p.format!==FORMAT||p.hypothetical!==true||!Array.isArray(p.positions)||p.positions.length<1||p.positions.length>15)throw Error("hypothetical scenario required");
 let sum=0,total=0;const seen=new Set();
 const positions=p.positions.map(r=>{
  fields(r,["symbol","weight_bps","shock_bps"]);if(!symbols.has(r.symbol)||seen.has(r.symbol))throw Error("unsupported or duplicate symbol");seen.add(r.symbol);
  const w=int(r.weight_bps,0,10000),s=int(r.shock_bps,-10000,100000);sum+=w;total+=w*s;
  return {symbol:r.symbol,weight_bps:w,shock_bps:s,contribution_bps:w*s/10000}
 });
 if(sum!==10000)throw Error("weights must total 10000 bps");
 return {format:"INVESTLAB_HYPOTHETICAL_RESULT_V1",hypothetical:true,base_index:100,end_index:100+total/1000000,
 return_bps:total/10000,positions,actual_alerts_enabled:false,portfolio_writes:0,database_writes:0,
 note:"Static hypothetical weighted returns in a common valuation currency. No live prices, FX, compounding, rebalancing, costs, taxes or probability. Leveraged ETF shock is input, not derived."}
}
function sample(){return {format:FORMAT,hypothetical:true,positions:[{symbol:"NDX",weight_bps:6000,shock_bps:-2000},{symbol:"SPX",weight_bps:2500,shock_bps:-1000},{symbol:"USD_CASH",weight_bps:1500,shock_bps:0}]}}
const api={calculate,sample,FORMAT};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.INVESTLAB_RESEARCH_SCENARIO=api;
})(globalThis);

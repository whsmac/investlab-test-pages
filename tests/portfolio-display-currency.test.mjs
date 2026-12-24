import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {renderPortfolioDashboard} from "../src/ui/pilot-portfolio-dashboard.mjs";

class Element {
 constructor(){this.children=[];this.textContent="";this.style={};this.attributes={};this.classList={add:()=>{}};this.value="ALL";}
 setAttribute(key,value){this.attributes[key]=String(value);}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(){this.children=[];}
 addEventListener(){}
 dispatchEvent(){}
}
const elements=new Map();
global.document={
 getElementById:(id)=>{if(id==="cashConversion")return null;if(!elements.has(id))elements.set(id,new Element());return elements.get(id);},
 querySelector:()=>{if(!elements.has("total-label"))elements.set("total-label",new Element());return elements.get("total-label");},
 createElement:()=>new Element(),
 createElementNS:()=>new Element()
};
const el=id=>document.getElementById(id);
const data={version:1,accounts:[{id:"a",name:"일반계좌",type:"brokerage"}],entries:[
 {id:"1",accountId:"a",type:"OPEN",symbol:"TSLA",qty:10,price:200,date:"2026-01-01"},
 {id:"2",accountId:"a",type:"DEPOSIT",currency:"USD",amount:300,date:"2026-01-01"},
 {id:"3",accountId:"a",type:"DEPOSIT",currency:"KRW",amount:500000,date:"2026-01-01"}
]};
const prices=new Map([["TSLA",{date:"2026-11-20",close:250,currency:"USD"}]]);
test("KRW display applies FX to holdings, cash, total and gains",()=>{
 renderPortfolioDashboard({data,prices,fx:1000,fxDate:"2026-11-20",selected:"ALL",displayCurrency:"KRW"});
 assert.equal(el("dashboardTotal").textContent,"KRW 3,300,000");
 assert.equal(el("dashboardStocks").textContent,"KRW 2,500,000");
 assert.equal(el("dashboardGain").textContent,"+KRW 500,000");
 assert.equal(el("holdingAverageHeader").textContent,"평균단가 KRW");
 assert.equal(el("dashboardAccounts").children.length,2);
});
test("USD selection switches the same source amounts without data mutation",()=>{
 const before=JSON.stringify(data);
 renderPortfolioDashboard({data,prices,fx:1000,fxDate:"2026-11-20",selected:"ALL",displayCurrency:"USD"});
 assert.equal(el("dashboardTotal").textContent,"USD 3,300");
 assert.equal(el("dashboardStocks").textContent,"USD 2,500");
 assert.equal(el("dashboardGain").textContent,"+USD 500");
 assert.equal(el("holdingCloseHeader").textContent,"최근 종가 USD");
 assert.equal(JSON.stringify(data),before);
});
test("unavailable FX never fabricates a converted total",()=>{
 renderPortfolioDashboard({data,prices,fx:null,fxDate:"",selected:"ALL",displayCurrency:"KRW"});
 assert.equal(el("dashboardTotal").textContent,"—");
 assert.equal(el("dashboardCash").textContent,"—");
 renderPortfolioDashboard({data,prices,fx:null,fxDate:"",selected:"ALL",displayCurrency:"USD"});
 assert.equal(el("dashboardTotal").textContent,"—");
 assert.equal(el("dashboardStocks").textContent,"USD 2,500");
});
test("real portfolio screen exposes a user controlled currency select",()=>{
 const html=readFileSync(new URL("../my-portfolio.html",import.meta.url),"utf8");
 assert.match(html,/id="displayCurrency"/);
 assert.match(html,/displayCurrency:\$\('displayCurrency'\)\.value/);
 assert.match(html,/\$\('displayCurrency'\)\.addEventListener\('change'/);
});

test("22-12 dashboard only offers the authenticated historical KRW allocation for transfer",()=>{
 const before=structuredClone(data),panel=el('positionExport'),scenario=el('positionScenario');
 const snapshot={data,prices:new Map([['TSLA',{...prices.get('TSLA'),kind:'historical_close'}]]),
  fx:1000,fxDate:'2026-11-20',asOf:'2026-11-20',selected:'ALL',displayCurrency:'KRW',
  allowPositionExport:true,positionRevision:'private-revision'};
 const oldOption=global.Option;
 global.Option=class {constructor(text,value){this.text=text;this.value=value;}};
 Element.prototype.add=Element.prototype.append;
 try{
  el('portfolioPrivate').hidden=true;
  renderPortfolioDashboard(snapshot);
  assert.equal(panel.hidden,true);assert.equal(scenario.hidden,true);
  el('portfolioPrivate').hidden=false;
  renderPortfolioDashboard(snapshot);
  assert.equal(panel.hidden,false);assert.equal(scenario.hidden,false);
  assert.match(panel.children[1].textContent,/3,300,000원/);assert.match(scenario.children[1].textContent,/3,300,000원.*800,000원/);
  for(const changes of [{positionRevision:null},{allowPositionExport:false},{displayCurrency:'USD'},
                        {asOf:null},{prices},{fx:null},{selected:'a',fxDate:'2026-11-21'}]){
   renderPortfolioDashboard({...snapshot,...changes});
   assert.equal(panel.hidden,true);
   assert.equal(panel.children.length,0);assert.equal(scenario.hidden,true);assert.equal(scenario.children.length,0);
  }
  assert.deepEqual(data,before);
 }finally{
  delete Element.prototype.add;
  if(oldOption===undefined)delete global.Option;else global.Option=oldOption;
 }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../company-investment-analysis.html',import.meta.url),'utf8');
const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
test('company page executes initialization and session cleanup, renders initial selectors',()=>{
 const nodes=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],element()]));
 function element(){return {children:[],value:'',textContent:'',setAttribute(){},replaceChildren(...xs){this.children=xs},append(...xs){this.children.push(...xs)},addEventListener(){}}}
 const events=new Map(),document={getElementById:id=>nodes.get(id)||null,createElement:element,createTextNode:s=>s,addEventListener(){}};
 const window={addEventListener:(name,fn)=>{const arr=events.get(name)||[];arr.push(fn);events.set(name,arr)}};
 const imports={};for(const m of script.matchAll(/^import\s+\{([^}]+)\}.*$/gm))for(const name of m[1].split(',').map(s=>s.trim()))imports[name]=()=>{};
 Object.assign(imports,{effectivePortfolioPrices:()=>new Map(),createTickerChartButton:element,QUOTE_REFRESH_MS:60000});
 runInNewContext(script.replace(/^import .*$/gm,''),{...imports,document,window,setInterval:()=>0,console,Map,Set,Date,Number,String,Array,Math,JSON});
 assert.equal(nodes.get('tickerButtons').children.length,6);
 assert.equal(nodes.get('benchmarkButtons').children.length,2);
 assert.equal(nodes.get('financialTicker').value,'TSLA');
 assert.ok(events.get('pagehide')?.length);
 for(const callback of events.get('pagehide'))callback();
 assert.match(nodes.get('companyCurrentQuote').textContent,/TSLA/);
});

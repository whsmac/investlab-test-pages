import test from 'node:test';
import assert from 'node:assert/strict';
import {compareOutlooks,OUTLOOK_FORMAT,measures} from '../src/analysis/phase2-outlook-comparison.mjs';
const opts={asOf:'2024-04-01T00:00:00Z',consent:true};
const a={id:'a',group:'g1',institution:'A',report:'a',version:'1',url:'https://example.org/a',publishedAt:'2024-01-12T12:00:00Z',availableAt:'2024-01-12T12:00:00Z',metric:'CPI',period:'2024-Q2',scenario:'base',basis:'YoY',unit:'%',baseDate:null,baseValue:null,value:0,assumption:null,reason:null,allocation:null,risks:['credit']};
const b={...a,id:'b',group:'g2',institution:'B',report:'b',url:'https://example.org/b',value:4};
const run=(records,options=opts)=>compareOutlooks({format:OUTLOOK_FORMAT,classification:'synthetic',records},options);
test('17-2 and 17-3 separate annual and quarterly, retain explicit zero and qualitative statements',()=>{
 const x=run([a,b,{...a,id:'c',period:'2024',value:null,allocation:'cash'}]);
 assert.equal(x.groups.length,2);
 const q=x.groups.find(x=>x.period==='2024-Q2');
 assert.deepEqual([q.n,q.median,q.range,q.common],[2,2,[0,4],[['credit',2]]]);
 const y=x.groups.find(x=>x.period==='2024');assert.equal(y.n,0);assert.equal(y.items[0].allocation,'cash');
 assert.equal(x.modelEligible,false);
});
test('same publication day, forecast basis and availability are mandatory',()=>{
 for(const patch of [{basis:'annualized'},{unit:'bp'},{scenario:'risk'},{period:'2025'},{publishedAt:'2024-01-11T23:00:00Z'}])
  assert.ok(run([a,{...b,...patch}]).groups.every(g=>g.median===null));
 assert.equal(run([a,{...b,availableAt:'2024-04-01T00:00:01Z'}]).visible,1);
 assert.equal(run([a,{...b,availableAt:opts.asOf}]).visible,2);
 assert.throws(()=>run([a],{...opts,consent:false}));
 for(const patch of [{value:''},{unit:''},{period:'2024-Q5'},{period:'2023'},{url:'http://example.org'},{extra:'x'}])assert.throws(()=>run([{...a,...patch}]));
});
test('reported groups and identical source editions never inflate the count',()=>{
 for(const patch of [{group:'g1'},{url:a.url}]){
  const g=run([a,{...b,...patch}]).groups[0];assert.equal(g.n,0);assert.deepEqual(g.common,[]);
 }
 assert.throws(()=>run([a,a]));
});
test('price based comparisons require exact equal base and prior date',()=>{
 for(const metric of Object.keys(measures)){
  const rows=[a,b].map((x,i)=>({...x,metric,value:10+i,unit:['NDX','SPX'].includes(metric)?'points':'%'}));
  if(metric.endsWith('_RETURN')){
   assert.equal(run(rows).groups[0].n,0);
   rows.forEach(x=>Object.assign(x,{baseDate:'2024-01-10',baseValue:100}));
   assert.equal(run([rows[0],{...rows[1],baseValue:99}]).groups.length,2);
   assert.throws(()=>run([{...rows[0],baseDate:'2024-01-12'}]));
  }
  assert.equal(run(rows).groups[0].n,2);
 }
});

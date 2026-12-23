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

const next=(r,value,at='2024-01-14T12:00:00Z')=>({...r,id:r.id+'2',version:'2',publishedAt:at,availableAt:at,value,risks:['demand'],reason:'new'});
test('23-167 adjacent revisions respect equivalent instants and distinguish same day from same time',()=>{
 const x=next(a,-1),y=next(b,6,'2024-01-14T21:00:00+09:00');
 const g=run([x,b,a,y]).groups[0];
 assert.deepEqual(g.simultaneous,[{at:'2024-01-14T12:00:00.000Z',up:['g2'],down:['g1']}]);
 const v=g.items.find(x=>x.id==='a2').revision;
 assert.deepEqual([v.delta,v.elapsed,v.perDay],[-1,2,-0.5]);
 assert.deepEqual(run([a,x,b,next(b,6,'2024-01-14T12:00:01Z')]).groups[0].simultaneous,[]);
});
test('23-168 no replacement through missing values, reuse, unknown prior availability or altered definition',()=>{
 const x=next(a,5),y=next(x,4,'2024-01-16T12:00:00Z');y.version='3';
 const latest=rows=>run(rows).groups[0].items[0].revision;
 const v=latest([a,{...x,value:null},y]);assert.equal(v.delta,null);assert.equal(v.previous,'a2');
 assert.equal(latest([a,{...x,version:'1'}]).delta,null);
 assert.equal(latest([{...a,availableAt:'2024-01-15T12:00:00Z'},x]).previous,undefined);
 assert.equal(latest([a,{...x,basis:'other'}]),undefined);
 const r=latest([a,x]);assert.deepEqual([r.removed,r.added],[['credit'],['demand']]);
 assert.equal(r.priorReason,null);assert.equal(latest([a,next(a,0)]).perDay,0);
});

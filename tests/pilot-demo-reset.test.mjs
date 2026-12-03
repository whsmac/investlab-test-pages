import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/ui/pilot-home-auth.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function setup({id='demo',allowed=true,resetOk=true,confirmOk=true}={}){
 const nodes=new Map(['homeDemoReset','homeDemoResetButton','homeDemoResetStatus'].map(k=>[k,{hidden:true,disabled:true,textContent:''}]));
 let resets=0;
 const data=new Map(),storage={getItem:k=>data.get(k)??null,removeItem:k=>data.delete(k)};
 const client={auth:{getUser:async()=>({data:{user:{id}}})},rpc:async name=>name==='investlab_can_reset_demo_v1'?{data:allowed}: (++resets,{data:{ok:resetOk,entries:450}})};
 const start=source.indexOf('let demoOwner='),end=source.indexOf('// Invite and recovery use the TEST Edge Function',start);
 const f=new Function('$','client','localStorage','confirm',source.slice(start,end)+'\nreturn {refreshDemoReset,hideDemoReset,clearDemoBrowserCopies};');
 return {...f(k=>nodes.get(k),client,storage,()=>confirmOk),nodes,data,client,resetCount:()=>resets};
}
test('reset panel starts hidden; only server-confirmed Demo gets button',async()=>{
 assert.match(html,/<section id="homeDemoReset" hidden/);
 const a=setup({id:'actual',allowed:false});await a.refreshDemoReset('actual');assert.equal(a.nodes.get('homeDemoReset').hidden,true);
 await a.nodes.get('homeDemoResetButton').onclick();assert.equal(a.resetCount(),0);
 const b=setup();await b.refreshDemoReset('demo');assert.equal(b.nodes.get('homeDemoReset').hidden,false);
 b.hideDemoReset();assert.equal(b.nodes.get('homeDemoReset').hidden,true);
});
test('successful reset clears only Demo browser records, preserves actual user',async()=>{
 const a=setup();await a.refreshDemoReset('demo');
 const key='investlab_pilot_ledger_local_v1',owner='investlab_pilot_ledger_local_owner_v1',saved='investlab_simulator_saved_scenarios_v1';
 a.data.set(owner,'actual');a.data.set(key,'actual data');a.data.set(key+':actual','actual archive');a.data.set(saved+':actual','actual plan');
 a.data.set(key+':demo','demo archive');a.data.set(saved+':demo','demo plan');
 await a.nodes.get('homeDemoResetButton').onclick();
 assert.equal(a.resetCount(),1);assert.equal(a.data.get(key),'actual data');assert.equal(a.data.get(key+':actual'),'actual archive');assert.equal(a.data.get(saved+':actual'),'actual plan');
 assert.equal(a.data.has(key+':demo'),false);assert.equal(a.data.has(saved+':demo'),false);
 assert.match(a.nodes.get('homeDemoResetStatus').textContent,/복원 완료/);
});
test('cancel, wrong identity and server failure do not clear any browser record',async()=>{
 for(const opts of [{confirmOk:false},{resetOk:false},{id:'actual',allowed:true}]){
 const a=setup(opts);await a.refreshDemoReset('demo');a.data.set('investlab_pilot_ledger_local_v1:demo','keep');
 await a.nodes.get('homeDemoResetButton').onclick();assert.equal(a.data.get('investlab_pilot_ledger_local_v1:demo'),'keep');
 }
});

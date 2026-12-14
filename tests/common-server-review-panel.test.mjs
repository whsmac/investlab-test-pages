import test from 'node:test';import assert from 'node:assert/strict';
import {mountCommonServerReview} from '../src/ui/common-server-review-panel.mjs';
class Element{
 constructor(tag,doc){this.tag=tag;this.ownerDocument=doc;this.children=[];this.textContent='';this.value='';this.checked=false;this.disabled=false;}
 append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}setAttribute(){}
}
const doc={createElement:t=>new Element(t,doc)},id='00000000-0000-0000-0000-000000000001';
const nodes=n=>[n,...n.children.flatMap(nodes)],txt=n=>nodes(n).map(x=>x.textContent).join(' ');
function setup(){const root=doc.createElement('main');let event,choice=false,wait=null;const calls=[];
 const client={auth:{getUser:async()=>({data:{user:{id}}}),onAuthStateChange:f=>{event=f;return {data:{subscription:{unsubscribe(){}}}};}},rpc:async(n,a)=>{calls.push(n);if(n.includes('gate'))return {data:true};if(n.includes('report_search')){if(wait)await wait;return {data:{userId:id,now:'2026-12-14T03:00:00Z',reports:[],researchOnly:true}};}if(n.includes('preference')){if(a.p_opted_in!==null)choice=a.p_opted_in;return {data:{userId:id,optedIn:choice,deliveryEnabled:false}};}if(n.includes('snapshot'))return {data:{userId:id,now:'2026-12-14T03:00:00Z',notices:[],readVersions:[],receipt:null,researchOnly:true}};if(n==='investlab_shared_search_v2')return {data:[]};throw Error('unexpected RPC');}};
 const click=t=>nodes(root).find(n=>n.tag==='button'&&n.textContent===t).onclick();
 const ui=mountCommonServerReview(root,{client,enabled:true,expectedUserId:id,isCurrent:()=>true});
 return {root,client,calls,click,ui,event:()=>event('SIGNED_OUT',null),delay:p=>wait=p};}
test('explicit enable required and mount makes no RPC',()=>{const s=setup();assert.equal(s.calls.length,0);assert.throws(()=>mountCommonServerReview(s.root,{client:s.client}));s.ui.close();});
test('server empty results never substituted and no automatic alert claim',async()=>{const s=setup();await s.click('알림 조회');assert.match(txt(s.root),/조회된 알림 없음/);await s.click('보고서 조회');assert.match(txt(s.root),/조회된 보고서 없음/);await s.click('공동자료 조회');assert.match(txt(s.root),/조회된 공동자료 없음/);assert.ok(!s.calls.some(n=>n.includes('claim')||n.includes('send')));s.ui.close();});
test('preference requires explicit confirmation; auth change clears content',async()=>{const s=setup();await s.click('본인 수신 설정 조회');let n=s.calls.length;await s.click('수신 동의 저장');assert.equal(s.calls.length,n);nodes(s.root).find(x=>x.type==='checkbox').checked=true;await s.click('수신 동의 저장');assert.match(txt(s.root),/수신 동의 기록 있음/);s.event();assert.match(txt(s.root),/표시 자료 삭제/);assert.doesNotMatch(txt(s.root),/수신 동의 기록 있음/);});
test('late result after logout cannot repaint',async()=>{const s=setup();let release;const p=new Promise(r=>release=r);s.delay(p);const pending=s.click('보고서 조회');for(let i=0;i<20&&!s.calls.some(n=>n.includes('report_search'));i++)await Promise.resolve();s.event();release();await pending;assert.match(txt(s.root),/표시 자료 삭제/);assert.doesNotMatch(txt(s.root),/조회된 보고서 없음/);});

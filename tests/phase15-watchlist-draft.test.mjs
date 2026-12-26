import test from 'node:test';
import assert from 'node:assert/strict';
import {createWatchlistDraft,DRAFT_LIMIT} from '../src/market/phase15-watchlist-draft.mjs';
import {renderWatchlistDraft} from '../src/ui/phase15-watchlist-draft-ui.mjs';
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const result=id=>({data:{user:{id,is_anonymous:false}},error:null});
const source={label:'existing fixture',url:'https://example.invalid/prices'};
const prices=new Map([['AAPL',[{date:'2026-12-23',close:100},{date:'2026-12-24',close:110}]]]);
test('explicit existing auth, private tab draft editing/order and existing price only, never server/RLS save',async()=>{
 let calls=0;const c={auth:{getUser:async()=>{calls++;return result(owner);}},from:()=>{throw Error('no document query allowed');}};
 const draft=createWatchlistDraft({getClient:async()=>c});
 assert.equal(await draft.open(),false);assert.equal(calls,0);assert.equal(draft.view().status,'inactive');
 assert.equal(await draft.open({consent:true}),true);assert.equal(draft.view().status,'ready');
 for(const ticker of [' aapl ','MSFT','TSLA'])assert.equal(await draft.edit({type:'add',ticker}),true);
 assert.equal(await draft.edit({type:'move',ticker:'TSLA',direction:-1}),true);
 assert.equal(await draft.edit({type:'remove',ticker:'MSFT'}),true);
 const v=draft.view({prices,priceSource:source,period:'1d'});
 assert.deepEqual(v.items.map(x=>x.ticker),['AAPL','TSLA']);assert.equal(v.items[0].change.value,10);assert.equal(v.items[1].latest,null);
 assert.match(v.message,/저장되지 않음/);assert.equal(JSON.stringify(v).includes(owner),false);
 assert.equal(calls,6);assert.equal(await draft.edit({type:'add',ticker:'AAPL'}),false);assert.equal(calls,6);
 for(const ticker of ['^VIX','VXN','<script>'])assert.equal(await draft.edit({type:'add',ticker}),false);
 assert.equal(draft.view().count,2);assert.equal(calls,6);
});
test('auth failure, anonymous and cross-account edit delete draft and expose no stale data',async()=>{
 let id=owner,anonymous=false;const c={auth:{getUser:async()=>({data:{user:{id,is_anonymous:anonymous}},error:null})}};
 const draft=createWatchlistDraft({getClient:async()=>c});
 await draft.open({consent:true});await draft.edit({type:'add',ticker:'AAPL'});
 id=other;assert.equal(await draft.edit({type:'add',ticker:'MSFT'}),false);assert.deepEqual(draft.view().items,[]);assert.equal(draft.view().status,'inactive');
 anonymous=true;assert.equal(await draft.open({consent:true}),false);
 assert.equal(await createWatchlistDraft({getClient:async()=>{throw Error('denied');}}).open({consent:true}),false);
});
test('pending auth/edit cancellation prevents stale private content reopening after clear',async()=>{
 let resolve,wait=false;const c={auth:{getUser:()=>wait?new Promise(r=>{resolve=r;}):Promise.resolve(result(owner))}};
 const draft=createWatchlistDraft({getClient:async()=>c});await draft.open({consent:true});await draft.edit({type:'add',ticker:'AAPL'});
 wait=true;const pending=draft.edit({type:'add',ticker:'MSFT'});assert.deepEqual(draft.view().items,[]);draft.clear('cleared');resolve(result(owner));
 assert.equal(await pending,false);assert.equal(draft.view().status,'inactive');assert.deepEqual(draft.view().items,[]);
});
test('draft size cap is enforced locally and no new price for missing ticker',async()=>{
 let calls=0;const draft=createWatchlistDraft({getClient:async()=>({auth:{getUser:async()=>{calls++;return result(owner);}}})});
 await draft.open({consent:true});for(let i=0;i<DRAFT_LIMIT;i++)assert.equal(await draft.edit({type:'add',ticker:'T'+i}),true);
 assert.equal(await draft.edit({type:'add',ticker:'EXTRA'}),false);assert.equal(draft.view().count,DRAFT_LIMIT);assert.equal(calls,DRAFT_LIMIT+1);
 assert.ok(draft.view().items.every(x=>x.latest===null));draft.clear();assert.deepEqual(draft.view().items,[]);
});
test('UI does not claim persisted list, no owner identifier and removal/reorder controls',async()=>{
 const draft=createWatchlistDraft({getClient:async()=>({auth:{getUser:async()=>result(owner)}})});
 await draft.open({consent:true});await draft.edit({type:'add',ticker:'AAPL'});await draft.edit({type:'add',ticker:'TSLA'});
 class Node{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent='';}append(...v){this.children.push(...v);}replaceChildren(...v){this.children=v;}setAttribute(k,v){this.attrs[k]=String(v);}addEventListener(){}}
 const prev=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const root=new Node('root');renderWatchlistDraft(root,draft,{prices,priceSource:source,period:'1d'});
  const all=(n)=>[n,...n.children.flatMap(all)],nodes=all(root),txt=nodes.map(n=>n.textContent).join(' ');
  assert.match(txt,/서버 영구 저장 미연결/);assert.match(txt,/AAPL/);assert.equal(txt.includes(owner),false);
  assert.ok(nodes.some(n=>n.attrs['aria-label']==='AAPL 제거'));assert.ok(nodes.some(n=>n.attrs['aria-label']==='TSLA 위로'));
 }finally{globalThis.document=prev;}
});

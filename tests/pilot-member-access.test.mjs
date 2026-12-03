import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../src/ui/pilot-home-auth.mjs',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function setup({id='admin',allowed=true,serverOk=true,confirmOk=true,promptValue='friend@example.com'}={}){
 const nodes=new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],element()]));
 function element(){return {hidden:true,disabled:false,value:'',textContent:'',children:[],replaceChildren(...a){this.children=a},append(...a){this.children.push(...a)},focus(){},select(){},addEventListener(name,fn){this[name]=fn}}}
 const requests=[],status={total:2,reserved:0,limit:6,users:[{id:'admin-id',email:'admin@example.com',role:'admin'},{id:'demo-id',email:'demo@example.com',role:'demo'},{id:'member-id',email:'friend@example.com',role:'member',suspended:false}],pending:[]};
 const client={auth:{getUser:async()=>({data:{user:{id}}}),getSession:async()=>({data:{session:{user:{id},access_token:'mock-token'}}})}};
 const fetch=async(url,options)=>{const b=JSON.parse(options.body);requests.push({action:b.action,target:b.target_id,confirmation:b.confirm_email,auth:options.headers.Authorization||null});const admin=['status','invite','issue_reset','revoke','suspend','resume','delete'].includes(b.action);const ok=serverOk&&(!admin||allowed&&options.headers.Authorization==='Bearer mock-token');return {ok,json:async()=>ok?(b.action==='status'?status:b.action==='invite'?{ok:true,code:'a'.repeat(48),expires_at:'2026-12-04T00:00:00Z'}:{ok:true}):{error:'denied'}}};
 const start=source.indexOf('let memberMode='),end=source.indexOf('function renderAuth(user)',start);
 const f=new Function('$','client','TEST_URL','PUBLIC_KEY','fetch','document','confirm','navigator','prompt',source.slice(start,end)+'\nreturn {refreshMemberAdmin,hideMemberAdmin,showMemberForm,clearMemberForm,validMemberPassword,manageMember};');
 return {...f(k=>nodes.get(k),client,'https://test.example','public-key',fetch,{createElement:element},()=>confirmOk,{clipboard:{writeText:async()=>{}}},()=>promptValue),nodes,requests};
}
test('admin panel hidden by default and only server-verified admin can see it',async()=>{
 assert.match(html,/<section id="homeAdminMembers" hidden/);
 const a=setup({id:'demo',allowed:false});await a.refreshMemberAdmin('demo');assert.equal(a.nodes.get('homeAdminMembers').hidden,true);
 await a.nodes.get('homeAdminInvite').onclick();assert.equal(a.requests.filter(x=>x.action==='invite').length,0);
 const b=setup();await b.refreshMemberAdmin('admin');assert.equal(b.nodes.get('homeAdminMembers').hidden,false);
 b.hideMemberAdmin();assert.equal(b.nodes.get('homeAdminMembers').hidden,true);
});
test('new member validates code and password then clears credentials after success',async()=>{
 const a=setup();a.showMemberForm('signup');const n=a.nodes;
 n.get('homeMemberEmail').value='friend@example.com';n.get('homeMemberCode').value='a'.repeat(48);
 n.get('homeMemberPassword').value='ExampleOnly123!';n.get('homeMemberConfirm').value='mismatch';
 await n.get('homeMemberForm').submit({preventDefault(){}});assert.equal(a.requests.length,0);
 n.get('homeMemberConfirm').value='ExampleOnly123!';
 await n.get('homeMemberForm').submit({preventDefault(){}});assert.equal(a.requests[0].action,'signup');assert.equal(a.requests[0].auth,null);
 assert.equal(n.get('homeMemberPassword').value,'');assert.equal(n.get('homeMemberCode').value,'');assert.equal(n.get('homeMemberForm').hidden,true);
 assert.match(n.get('homeAuthStatus').textContent,/가입 완료/);
});
test('administrator issues invite with verified token and clears displayed code on logout',async()=>{
 const a=setup();await a.refreshMemberAdmin('admin');a.nodes.get('homeAdminEmail').value='friend@example.com';
 await a.nodes.get('homeAdminInvite').onclick(); // onclick returns the action promise or void
 // handler itself uses void; drain microtasks deterministically
 for(let i=0;i<20;i++)await Promise.resolve();
 assert.equal(a.requests.find(x=>x.action==='invite').auth,'Bearer mock-token');assert.equal(a.nodes.get('homeAdminCode').value.length,48);
 a.hideMemberAdmin();assert.equal(a.nodes.get('homeAdminCode').value,'');
});
test('password byte limit and reset mode',()=>{
 const a=setup();assert.equal(a.validMemberPassword('short'),false);assert.equal(a.validMemberPassword('가'.repeat(25)),false);assert.equal(a.validMemberPassword('가'.repeat(12)),true);
 a.showMemberForm('reset_password');assert.equal(a.nodes.get('homeMemberTitle').textContent,'비밀번호 재설정');
});

const target={id:'member-id',email:'friend@example.com',role:'member'};
test('only ordinary member rows display management controls',async()=>{
 const a=setup();await a.refreshMemberAdmin('admin');
 const rows=a.nodes.get('homeAdminUsers').children;
 assert.equal(rows[0].children.length,0);assert.equal(rows[1].children.length,0);
 assert.deepEqual(rows[2].children.map(x=>x.textContent),['이용 정지','계정 삭제']);
 await a.manageMember('delete',{id:'admin-id',email:'admin@example.com',role:'admin'});
 assert.equal(a.requests.filter(x=>x.action==='delete').length,0);
});
test('management requests use verified token and immutable target',async()=>{
 const a=setup();await a.refreshMemberAdmin('admin');
 await a.manageMember('suspend',target);await a.manageMember('resume',target);
 assert.deepEqual(a.requests.filter(x=>['suspend','resume'].includes(x.action)).map(x=>[x.action,x.target,x.auth]),[['suspend','member-id','Bearer mock-token'],['resume','member-id','Bearer mock-token']]);
});
test('deletion requires exact email and confirmation',async()=>{
 for(const opts of [{confirmOk:false},{promptValue:'wrong@example.com'}]){const a=setup(opts);await a.refreshMemberAdmin('admin');await a.manageMember('delete',target);assert.equal(a.requests.some(x=>x.action==='delete'),false);}
 const a=setup();await a.refreshMemberAdmin('admin');await a.manageMember('delete',target);
 assert.equal(a.requests.find(x=>x.action==='delete').confirmation,'friend@example.com');
});

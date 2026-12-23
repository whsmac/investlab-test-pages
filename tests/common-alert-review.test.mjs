import test from 'node:test';import assert from 'node:assert/strict';import {createCommonAlertController,createAlertDemoAuthority,kstWeekKey,weeklyReservationDecision,createWeeklyDemoReservations} from '../src/analysis/common-alert-review.mjs';
const now='2026-12-14T03:00:00Z',a={id:'x',version:1,priority:'important',status:'active',publishedAt:now};
const connect=(server,userId='A')=>createCommonAlertController(server,{userId,isCurrent:()=>true});
test('atomic simulated claims across two controllers, account isolation and closing separate from read',async()=>{const s=createAlertDemoAuthority({now,notices:[a]}),x=connect(s),y=connect(s);const r=await Promise.all([x.refresh(),y.refresh()]);assert.equal(r.reduce((n,v)=>n+v.popup.length,0),1);await x.ack('2026-12-14');assert.equal((await y.refresh()).warnings.length,1);assert.equal((await y.refresh()).unreadCount,1);assert.equal((await connect(s,'B').refresh()).popup.length,1);});
test('new version after same-day close updates list only; next KST day may claim',async()=>{const s=createAlertDemoAuthority({now,notices:[]}),x=connect(s);assert.equal((await x.refresh()).popup.length,0);s.setNotices([a]);assert.equal((await x.refresh()).popup.length,1);await x.ack('2026-12-14');await x.read('x',1);s.setNotices([a,{...a,version:2}]);const r=await connect(s).refresh();assert.equal(r.popup.length,0);assert.equal(r.unreadCount,1);assert.equal(r.latest[0].version,2);s.setNow('2026-12-14T15:00:00Z');assert.equal((await x.refresh()).popup.length,1);s.setNotices([a,{...a,version:3,status:'resolved'}]);assert.equal((await x.refresh()).warnings.length,0);});
test('stale or wrong-account response rejected, no false popup after unknown claim',async()=>{const s=createAlertDemoAuthority({now,notices:[a]});const x=createCommonAlertController({...s,snapshot:async()=>({...await s.snapshot('B')})},{userId:'A',isCurrent:()=>true});await assert.rejects(()=>x.refresh());const c=connect({...s,claim:async(u,d)=>{await s.claim(u,d);throw Error('lost response');}});await assert.rejects(()=>c.refresh());assert.equal((await connect(s).refresh()).popup.length,0);const t=connect(s);t.close();await assert.rejects(()=>t.refresh());});
const mail={userId:'A',now,scheduledAt:'2026-12-14T00:00:00Z',optedIn:true,report:{id:'r',version:1,asOf:now,latestMarketReview:'insufficient'}};
test('weekly KST boundary, consent, fresh report, no actual send',()=>{assert.equal(kstWeekKey('2026-12-13T14:59:59Z'),'2026-12-07');assert.equal(kstWeekKey('2026-12-13T15:00:00Z'),'2026-12-14');assert.equal(weeklyReservationDecision({...mail,optedIn:false}).reserve,false);assert.equal(weeklyReservationDecision({...mail,report:{...mail.report,asOf:'2026-12-13T23:00:00Z'}}).reserve,false);assert.equal(weeklyReservationDecision(mail).sendEmail,false);});
test('same-week reservation blocked; only confirmed no-send retry once, uncertain never retry',()=>{const s=createWeeklyDemoReservations();const r=s.reserve(mail);assert.equal(r.reserve,true);assert.equal(s.reserve(mail).reserve,false);assert.equal(s.reserve({...mail,userId:'B'}).reserve,true);s.settle('A',r.week,'confirmed-not-sent');assert.equal(s.reserve({...mail,optedIn:false}).reserve,false);assert.equal(s.reserve({...mail,report:{...mail.report,version:2}}).reserve,false);assert.equal(s.reserve(mail).record.attempts,2);s.settle('A',r.week,'confirmed-not-sent');assert.equal(s.reserve(mail).reserve,false);s.settle('B',r.week,'uncertain');assert.equal(s.reserve({...mail,userId:'B'}).reserve,false);});

test('claim then reread suppresses resolved content and returns newest active version',async()=>{
 for(const status of ['active','resolved']){
  const s=createAlertDemoAuthority({now,notices:[a]});
  const c=connect({...s,claim:async(u,d)=>{const result=await s.claim(u,d);s.setNotices([a,{...a,version:2,status}]);return result;}});
  const r=await c.refresh();assert.equal(r.latest[0].version,2);
  assert.deepEqual(r.popup.map(x=>x.version),status==='active'?[2]:[]);
  assert.equal((await c.refresh()).popup.length,0);
 }
});
test('claim then midnight rollover does not display previous-day popup or claim again',async()=>{
 const s=createAlertDemoAuthority({now,notices:[a]});
 const c=connect({...s,claim:async(u,d)=>{const r=await s.claim(u,d);s.setNow('2026-12-14T15:00:00Z');return r;}});
 const r=await c.refresh();assert.equal(r.day,'2026-12-15');assert.equal(r.popup.length,0);
 assert.equal((await connect(s).refresh()).popup.length,1);
});
test('claim followed by separate read or acknowledgement suppresses stale popup',async()=>{
 for(const action of ['read','ack']){
  const s=createAlertDemoAuthority({now,notices:[a]});
  const c=connect({...s,claim:async(u,d)=>{const r=await s.claim(u,d);if(action==='read')await s.read(u,a.id,a.version);else await s.ack(u,d);return r;}});
  assert.equal((await c.refresh()).popup.length,0);
  assert.equal((await c.refresh()).popup.length,0);
 }
});

test('448 known nonweekly report kinds never reserve or send, even with consent and fresh review',()=>{for(const kind of ['daily','monthly','custom',null,'']){const input={...mail,report:{...mail.report,kind}};const r=weeklyReservationDecision(input);assert.equal(r.reserve,false);assert.equal(r.reason,'nonweekly-report');assert.equal(r.sendEmail,false);assert.equal(createWeeklyDemoReservations().reserve(input).reserve,false);}assert.equal(weeklyReservationDecision({...mail,report:{...mail.report,kind:'weekly'}}).reserve,true);});


test('screen-only weekly review is on demand, independent of email consent/schedule and never sends',async()=>{
 const {weeklyScreenReviewDecision}=await import('../src/analysis/common-alert-review.mjs');
 const report={id:'weekly',version:1,kind:'weekly',asOf:now,end:'2026-12-14',latestMarketReview:'insufficient',actualDelivery:false,synthetic:true,modelEligible:false};
 let v=weeklyScreenReviewDecision({now,report,requested:true});assert.equal(v.display,true);assert.equal(v.stale,false);assert.equal(v.sendEmail,false);assert.equal(v.reserve,false);assert.equal(v.automaticDisplay,false);
 assert.equal(weeklyScreenReviewDecision({now,report}).display,false);
 v=weeklyScreenReviewDecision({now:'2026-12-22T00:00:00Z',report,requested:true});assert.equal(v.display,true);assert.equal(v.stale,true);
 for(const patch of [{kind:'daily'},{asOf:'2026-12-15T00:00:00Z'},{synthetic:false},{modelEligible:true},{actualDelivery:true},{end:'2026-12-15'}])assert.equal(weeklyScreenReviewDecision({now,report:{...report,...patch},requested:true}).display,false);
});

test('25-85 no claim before unread importance, even if inactive, read, or published in the future',async()=>{
 const later='2026-12-14T14:59:59Z';
 const s=createAlertDemoAuthority({now});
 let claims=0;
 const c=connect({...s,claim(...args){claims++;return s.claim(...args);}});
 const records=[{...a,priority:'warning'},{...a,id:'general',priority:'general'},
  {...a,id:'past'},{...a,id:'past',version:2,status:'resolved'},{...a,id:'read'},
  {...a,id:'future',publishedAt:later}];
 s.setNotices(records);
 await s.read('A','read',1);
 assert.deepEqual((await c.refresh()).popup,[]);
 assert.equal(claims,0);
 assert.equal((await s.snapshot('A')).receipt,null);
 s.setNow(later);
 assert.deepEqual((await c.refresh()).popup.map(x=>x.id),['future']);
 assert.equal(claims,1);
});
test('25-83/84 close, read, revision, new risk and resolution are distinct',async()=>{
 const s=createAlertDemoAuthority({now,notices:[a]});
 const c=connect(s);
 const first=await c.refresh();
 await c.ack(first.day);
 await c.read(a.id,a.version);
 const read=await c.refresh();
 assert.equal(read.unreadCount,0);
 assert.deepEqual(read.warnings,[a]);
 const next={...a,version:2},other={...a,id:'other'};
 s.setNotices([a,next,other]);
 for(const session of [c,connect(s)]){
  const result=await session.refresh();
  assert.deepEqual(result.popup,[]);
  assert.equal(result.unreadCount,2);
  assert.equal(result.warnings.length,2);
  assert.ok(result.warnings.some(n=>n.id===next.id&&n.version===2));
 }
 s.setNotices([a,next,other,{...a,version:3,status:'resolved'}]);
 assert.deepEqual((await c.refresh()).warnings,[other]);
});

test('25-61/63/82 KST midnight keeps only current important revisions across a year boundary',async()=>{
 const s=createAlertDemoAuthority({now:'2026-12-31T23:59:58+09:00',notices:[a]});
 const c=connect(s);
 const first=await c.refresh();
 assert.equal(first.popup.length,1);
 await c.ack(first.day);
 s.setNow('2026-12-31T14:59:59Z');
 const next={...a,version:2,publishedAt:'2026-12-31T14:59:59Z'};
 const newer={...a,id:'fresh',publishedAt:'2027-01-01T00:00:00+09:00'};
 s.setNotices([next,a,newer,{...a,id:'head',priority:'general'},{...a,id:'watch',priority:'warning'}]);
 const late=await c.refresh();
 assert.equal(late.unreadCount,3);
 assert.deepEqual(late.popup,[]);
 assert.deepEqual(late.warnings.map(n=>n.id),['x','watch']);
 s.setNow('2026-12-31T15:00:00Z');
 const midnight=await c.refresh();
 assert.equal(midnight.day,'2027-01-01');
 assert.deepEqual(midnight.popup,[newer,next]);
 assert.deepEqual((await c.refresh()).popup,[]);
});

import {demoPopupEnabled,setDemoPopupEnabled,withDemoPopupReceipts} from '../src/analysis/demo-popup-receipts.mjs';
function receiptFixture(){
 const data=new Map();
 const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
 let chain=Promise.resolve();
 const locks={request(key,fn){const run=chain.then(fn);chain=run.catch(()=>{});return run;}};
 const open=(clock=now,notices=[a])=>withDemoPopupReceipts(createAlertDemoAuthority({now:clock,notices}),storage,locks);
 return {open,storage,data,locks};
}
test('동시 체험창 간 1회 표시 · 계정 분리와 선택 삭제',async()=>{
 const {open,storage,locks,data}=receiptFixture();
 assert.equal(demoPopupEnabled(storage),false);
 await setDemoPopupEnabled(storage,locks,true);
 const clients=[connect(open()),connect(open())];
 const result=await Promise.all(clients.map(x=>x.refresh()));
 assert.equal(result.flatMap(v=>v.popup).length,1);
 await clients[result.findIndex(v=>v.popup.length)].ack('2026-12-14');
 assert.deepEqual(JSON.parse([...data.values()][0]),{A:{day:'2026-12-14',state:'acknowledged'}});
 assert.equal((await connect(open()).refresh()).popup.length,0);
 assert.equal((await connect(open(),'B').refresh()).popup.length,1);
 await assert.rejects(connect(open(),'not-a-fixture').refresh());
 await setDemoPopupEnabled(storage,locks,false);
 assert.equal(data.size,0);
 await assert.rejects(clients[0].refresh());
});
test('다음 날 새 중요자료 묶음과 시계 역행·늦은 확인 차단',async()=>{
 const {open,storage,locks}=receiptFixture();
 await setDemoPopupEnabled(storage,locks,true);
 const old=connect(open());
 await old.refresh();
 const rows=[a,{...a,version:2},{...a,id:'y'}];
 assert.equal((await connect(open(now,rows)).refresh()).popup.length,0);
 const next='2026-12-14T15:00:00Z';
 assert.deepEqual((await connect(open(next,rows)).refresh()).popup.map(n=>n.version),[2,1]);
 await old.ack('2026-12-14');
 assert.equal((await connect(open()).refresh()).popup.length,0);
 assert.equal((await connect(open(next)).refresh()).popup.length,0);
});
test('손상된 기록과 저장 실패 때 표시권을 부여하지 않는다',async()=>{
 const {open,storage,locks,data}=receiptFixture();
 await setDemoPopupEnabled(storage,locks,true);
 const key=[...data.keys()][0];
 data.set(key,'{"A":{"day":"2026-02-30","state":"shown"}}');
 await assert.rejects(connect(open()).refresh());
 data.set(key,'{}');
 storage.setItem=()=>{throw Error('quota');};
 await assert.rejects(connect(open()).refresh(),/quota/);
});

test('25-62 재수신은 한 번만 표시하고 동일 버전 충돌은 이전 이력을 유지한다',async()=>{
 const duplicate={...a};
 const s=createAlertDemoAuthority({now,notices:[a,duplicate]});
 const c=connect(s);
 const view=await c.refresh();
 assert.equal(view.popup.length,1);
 assert.equal(view.unreadCount,1);
 assert.equal(view.history.get(a.id).length,1);
 assert.throws(()=>s.setNotices([a,{...a,status:'resolved'}]),/충돌/);
 assert.deepEqual((await c.refresh()).latest,[a]);
});
test('25-76 표시권 확인 중 교체된 최신 이력, 미래 제외 및 계정별 과거 열람 구분',async()=>{
 const s=createAlertDemoAuthority({now,notices:[a]});
 const c=connect({...s,async claim(u,d){
  const result=await s.claim(u,d);
  s.setNotices([{...a,version:2},a,{...a,version:3,publishedAt:'2026-12-15T00:00:00Z'}]);
  return result;
 }});
 const v=await c.refresh();
 assert.deepEqual(v.history.get(a.id).map(n=>n.version),[2,1]);
 await c.read(a.id,1);
 const next=await c.refresh();
 assert.equal(next.unreadCount,1);
 assert.deepEqual(next.history.get(a.id).map(n=>n.read),[false,true]);
 assert.deepEqual((await connect(s,'B').refresh()).history.get(a.id).map(n=>n.read),[false,false]);
});

import {alertDisplay} from '../src/analysis/common-alert-review.mjs';
test('일반 소식을 끄더라도 중요 팝업과 경고는 유지하고 다시 켜면 미열람이 복원된다',async()=>{
 const rows=[a,{...a,id:'news',priority:'general'},{...a,id:'warn',priority:'warning'}];
 const c=connect(createAlertDemoAuthority({now,notices:rows}));
 const raw=await c.refresh();
 const hidden=alertDisplay(raw,{general:false});
 assert.equal(hidden.hiddenGeneral,1);
 assert.equal(hidden.unreadCount,2);
 assert.deepEqual(hidden.popup,[a]);
 assert.equal(hidden.warnings.length,2);
 assert.equal(alertDisplay(raw).unreadCount,3);
 assert.throws(()=>alertDisplay(raw,{general:'false'}));
});
test('미확인 필터는 열람한 경고의 상단 유지와 제목 설정에 영향을 주지 않는다',async()=>{
 const c=connect(createAlertDemoAuthority({now,notices:[a,{...a,id:'news',priority:'general'}]}));
 await c.read(a.id,1);
 const raw=await c.refresh();
 const visible=alertDisplay(raw,{unreadOnly:true,headlines:false});
 assert.deepEqual(visible.latest.map(x=>x.id),['news']);
 assert.equal(visible.headlineRows.length,0);
 assert.deepEqual(visible.warnings,[a]);
 assert.equal(visible.unreadCount,1);
 assert.equal(raw.latest.length,2);
});

// Offline: compare the controller with a small state table at a KST year boundary.
// No member data, connection, schedule, or operating alerts.
import assert from 'node:assert/strict';
import {createAlertDemoAuthority,createCommonAlertController} from '../src/analysis/common-alert-review.mjs';
const before='2026-12-31T14:59:59Z',after='2026-12-31T15:00:00Z';
const ids=['market','event'];
const states=['absent','general','warning','important','resolved'];
const pairs=states.flatMap(x=>states.map(y=>[x,y]));
const notices=(values,version,publishedAt)=>values.flatMap((v,i)=>v==='absent'?[]:[{
 id:ids[i],version,publishedAt,priority:v==='resolved'?'important':v,status:v==='resolved'?'resolved':'active'
}]);
const counts={histories:0,views:0,shown:0,suppressed:0};
for(const initial of pairs)for(const change of pairs)for(const mask of [0,1,2,3]){
 const original=notices(initial,1,before);
 const authority=createAlertDemoAuthority({now:before,notices:original});
 const open=()=>createCommonAlertController(authority,{userId:'local',isCurrent:()=>true});
 let client=open();
 for(const [i,v] of initial.entries())if(v!=='absent'&&(mask&(1<<i)))await client.read(ids[i],1);
 let used=false;
 async function compare(values,versions,day){
  const result=await client.refresh();
  const unread=i=>versions[i]===2||!(mask&(1<<i));
  const eligible=ids.filter((id,i)=>values[i]==='important'&&unread(i));
  const expected=used?[]:eligible;
  const keys=rows=>rows.map(x=>x.id+'#'+x.version).sort();
  const wanted=names=>names.map(id=>id+'#'+versions[ids.indexOf(id)]).sort();
  assert.equal(result.day,day);
  assert.equal(result.unreadCount,values.filter((v,i)=>v!=='absent'&&unread(i)).length);
  assert.deepEqual(keys(result.latest),wanted(ids.filter((_,i)=>values[i]!=='absent')));
  assert.deepEqual(keys(result.warnings),wanted(ids.filter((_,i)=>['important','warning'].includes(values[i]))));
  assert.deepEqual(keys(result.popup),wanted(expected));
  assert.equal(result.actualAlertsEnabled,false);
  assert.equal(result.sendEmail,false);
  if(expected.length){used=true;counts.shown++;await client.ack(day);}
  else if(eligible.length)counts.suppressed++;
  counts.views++;
 }
 await compare(initial,[1,1],'2026-12-31');
 const revised=change.map((v,i)=>v==='absent'?initial[i]:v);
 const versions=change.map(v=>v==='absent'?1:2);
 authority.setNotices([...notices(change,2,before),...original]);
 await compare(revised,versions,'2026-12-31');
 client.close();client=open();
 await compare(revised,versions,'2026-12-31');
 authority.setNow(after);used=false;
 await compare(revised,versions,'2027-01-01');
 await compare(revised,versions,'2027-01-01');
 counts.histories++;
}
console.log(counts);

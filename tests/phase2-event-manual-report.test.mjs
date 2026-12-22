import test from 'node:test';import assert from 'node:assert/strict';
import {eventManualReportGuidance} from '../src/analysis/phase2-event-manual-report.mjs';
const source={id:'fixture',groupId:'fixture-group',name:'synthetic',sourceUrl:'https://example.org/',cadence:'weekly',rights:'authorized',route:'official-feed',permissionRef:'synthetic permission',paid:false,paidApproved:false};
const job={id:'job',sourceId:'fixture',documentKey:'report-v1',title:'fixture report',publishedAt:null,sourceUrl:'https://example.org/report',needed:'PDF',purpose:'market research',priority:'high'};
const e=(n,kind,versionRef=null)=>({id:'e'+n,jobId:'job',at:'2024-01-'+String(n).padStart(2,'0')+'T00:00:00Z',kind,reason:'fixture '+kind,versionRef});
const p=(events=[],j=job)=>({format:'INVESTLAB_COLLECTION_LOCAL_V1',sources:[source],jobs:[j],events});
const opt={consent:true,asOf:'2024-02-01T00:00:00Z'};
test('event report guidance includes first failure and repeated/rights/rejected; excludes normal, missing, future and acquired',()=>{
 for(const events of [[e(1,'transient-failure')],[e(1,'transient-failure'),e(2,'transient-failure')],[e(1,'rights-blocked')],[e(1,'auto-acquired','v1'),e(2,'rejected','v1')]]){
  const [r]=eventManualReportGuidance(p(events),opt);
  assert.equal(r.requestId,'REQ-job');assert.equal(r.sourceUrl,job.sourceUrl);assert.equal(r.documentKey,job.documentKey);assert.equal(r.independentlyVerified,false);
 }
 for(const events of [[],[e(1,'no-new-release')],[e(1,'transient-failure'),e(2,'manual-submitted','v1')],[{...e(1,'rights-blocked'),at:'2025-01-01T00:00:00Z'}]])assert.deepEqual(eventManualReportGuidance(p(events),opt),[]);
 assert.deepEqual(eventManualReportGuidance(p([e(1,'rights-blocked')],{...job,priority:'normal'}),opt),[]);
 assert.throws(()=>eventManualReportGuidance(p([e(1,'rights-blocked')],{...job,sourceUrl:'javascript:alert(1)'}),opt));
 assert.throws(()=>eventManualReportGuidance(p(),{...opt,consent:false}));
});

import {priorReportFiles,manualReportDraft} from '../src/analysis/phase2-event-manual-report.mjs';
test('manual report checks exact event, consent, content and name separately without returning bytes',()=>{
 const event={id:'a',date:'2024-01-02',ticker:'NDX'},file={name:'a.pdf',size:1,base64:'QQ=='};
 const request={...job,requestId:'REQ-job'};
 const v={version:2,noteRef:{kind:'attachment',text:manualReportDraft(request),attachment:file}};
 const records=[event,{...event,ticker:'SPX'},{...event,id:'b'},{...event,date:'2024-01-01'}].map((event,i)=>({event,id:'n'+i,versions:[v]}));
 assert.deepEqual(priorReportFiles(records,event,{file,request}),[]);
 const hit=priorReportFiles(records,event,{consent:true,file:{...file,name:'b.pdf'},request});
 assert.deepEqual(hit,[{id:'n0',version:2,sameContent:true,sameName:false,sameDraft:true}]);
 const other=priorReportFiles(records,event,{consent:true,file:{...file,base64:'Qg=='}});
 assert.equal(other[0].sameContent,false);assert.equal(other[0].sameName,true);
 assert.deepEqual(priorReportFiles(records,event,{consent:true,request:{...request,documentKey:'other'}}),[]);
});

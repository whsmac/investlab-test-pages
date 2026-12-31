import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {fngSourceLimit,FNG_DEFAULT} from '../src/market/phase15-fng-policy.mjs';
import {FNG_PUBLIC,fngPublicEvidence} from '../src/market/phase15-fng-public-reference.mjs';
import {officialUrl,verifiedRecurringReceipts} from '../src/market/phase15-recurring-status.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {prepareRecurring} from '../scripts/prepare-phase15-recurring.mjs';
import {projectOfficialGap} from '../src/market/phase15-official-gap.mjs';
import {evidenceLines} from '../src/market/phase15-public-evidence.mjs';
test('B250 actual 12/29 provider observation from default API, normalized row, distinct from account receipt',()=>{
 assert.deepEqual(FNG_PUBLIC,JSON.parse(readFileSync('docs/phase15-b250-fng-public-20261229.json')));
 assert.equal(FNG_PUBLIC.rowsSha,createHash('sha256').update(JSON.stringify(FNG_PUBLIC.rows)).digest('hex'));
 assert.equal(new Date(+FNG_PUBLIC.timestamp*1000).toISOString(),FNG_PUBLIC.observedAt);
 assert.equal(FNG_PUBLIC.value,12);assert.equal(FNG_PUBLIC.priorCommittedThrough,'2026-12-28');assert.equal(FNG_PUBLIC.accountWrites,0);
 assert.equal(RECURRING_RECEIPTS.filter(r=>r.id==='fear_greed'&&r.retrievedOn<=FNG_PUBLIC.checkedOn).map(r=>r.last).sort().at(-1),FNG_PUBLIC.priorCommittedThrough); // historical B250 evidence, not a limit on later successful receipts
 assert.match(evidenceLines('fear_greed').at(-1).detail,/12점.*계정 저장\/자동수집 성공 미확인/);assert.deepEqual(fngPublicEvidence('vix'),[]);
});
test('B250 default API is one row only, exact URL preserved through local prepare and mock restore',async()=>{
 assert.equal(fngSourceLimit(FNG_DEFAULT),1);assert.equal(fngSourceLimit(FNG_DEFAULT+'?limit=1'),1);assert.equal(fngSourceLimit(FNG_DEFAULT+'?limit=1100'),1100);
 for(const url of [FNG_DEFAULT+'?limit=0',FNG_DEFAULT+'?limit=1101',FNG_DEFAULT+'?format=json',FNG_DEFAULT+'?limit=1&x=1','https://example.com/fng/'])assert.equal(officialUrl('crypto-fng',url),false);
 const now=new Date(),at=now.toISOString(),day=new Date(+now+9*3600000).toISOString().slice(0,10),hash='a'.repeat(64),rows=FNG_PUBLIC.rows;
 const keys=[...ARCHIVE_KEYS,...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS].filter(k=>k.id==='fear_greed').map(k=>[k.key,1,k.series,k.variant||null,hash]);
 const input={id:'fear_greed',variant:'primary',rows,sourceUrl:FNG_DEFAULT,sourcePublishedOn:null,releaseId:FNG_PUBLIC.asOf,collectedAt:at,retrievedOn:day,sourceSha256:FNG_PUBLIC.rowsSha,sourceHashKind:'normalized-selected-rows',rightsConfirmed:true,officialReportConfirmed:true,history:{protected:true,owner_token:hash,fingerprint:hash,keys,rows:[],item_id:'fear_greed',variant:'primary',window_first:FNG_PUBLIC.asOf,window_last:FNG_PUBLIC.asOf,row_count:0,rows_fingerprint:hash}};
 const plan=prepareRecurring(input);assert.equal(plan.status,'new-content');assert.equal(plan.receipt.url,FNG_DEFAULT);
 assert.equal(verifiedRecurringReceipts('fear_greed',{knownAt:at,receipts:[plan.receipt]}).length,1);
 assert.equal(verifiedRecurringReceipts('fear_greed',{knownAt:at,receipts:[{...plan.receipt,count:2}]}).length,0);
 const payload=JSON.parse(Buffer.from(plan.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
 const doc={user_id:'test-owner',module:'research_reference',document_key:plan.receipt.key,revision:1,payload};
 const item=await projectOfficialGap('fear_greed',[doc],{manifest:[plan.receipt],ownerId:'test-owner',today:now});
 assert.equal(item.rows[0].sourceUrl,FNG_DEFAULT);assert.equal(item.rows[0].value,12);
 assert.throws(()=>prepareRecurring({...input,rows:[['2026-12-28','13','1798416000','Extreme Fear'],...rows]}));
 const duplicate={...input,history:{...input.history,row_count:1,rows:[{document_key:keys.at(-1)[0],row:rows[0]}]}};
 assert.equal(prepareRecurring(duplicate).status,'duplicate');
});

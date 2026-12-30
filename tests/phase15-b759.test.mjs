import test from 'node:test';
import assert from 'node:assert/strict';
import {createPrivateRestoreMode,createRestoreTask} from '../src/market/phase15-account-restore.mjs';

test('explicit private disconnect survives history retry and tab revisit until open or session reset',async()=>{
 const mode=createPrivateRestoreMode();let privateReads=0,historyReads=0;
 const history=createRestoreTask(async()=>{historyReads++;if(mode.allowed())privateReads++;});
 await history.run();
 assert.equal(privateReads,1);
 mode.clear();
 await history.retryNow();history.hide();await history.run();
 assert.equal(historyReads,3);assert.equal(privateReads,1);
 mode.open();await history.retryNow();assert.equal(privateReads,2);
 mode.clear();mode.reset();history.reset();await history.run();assert.equal(privateReads,3);
});

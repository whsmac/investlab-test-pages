import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStrategyBrief,discussionAgenda,STRATEGY_BRIEF_TOPICS} from '../src/analysis/phase2-strategy-brief.mjs';
function brief(months,n){
 const notes=Object.fromEntries(STRATEGY_BRIEF_TOPICS.map((x,i)=>[x.id,i<n?'secret'+i:'']));
 return buildStrategyBrief({ticker:'NDX',start:'2024-01-01',months,notes},{consent:true,asOf:'2024-01-02T01:00:00Z'});
}
for(const months of [1,3])test('agenda covers all eight topics without free text '+months,()=>{
 const v=brief(months,8),a=discussionAgenda(v);
 assert.equal(a.items.length,5);
 assert.deepEqual(new Set(a.items.flatMap(i=>i.topics)),new Set(STRATEGY_BRIEF_TOPICS.map(x=>x.label)));
 assert.ok(a.items.every(i=>i.missing===0));
 assert.doesNotMatch(JSON.stringify(a),/secret|NDX|2024/);
 assert.match(v.text,/secret7/);
});
test('missing notes are never inferred from plans or market data',()=>{
 assert.deepEqual(discussionAgenda(brief(3,0)).items.map(x=>x.missing),[2,2,2,2,3]);
 assert.deepEqual(discussionAgenda(brief(3,1)).items.map(x=>x.missing),[1,2,2,2,2]);
});

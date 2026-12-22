import test from 'node:test';
import assert from 'node:assert/strict';
import {FED_AI_FORMAT,reviewFedAi} from '../src/analysis/phase2-fed-ai-register.mjs';
const publishedAt='2024-02-01T12:00:00Z',availableAt='2024-02-02T09:00:00Z';
const item={kind:'report',title:'fixture',claim:'synthetic',sourceUrl:'https://www.federalreserve.gov/fixture',publishedAt,availableAt};
const run=(records,asOf=availableAt,consent=true)=>reviewFedAi({format:FED_AI_FORMAT,records},{asOf,consent});
test('delayed availability and explicit consent gate local research',()=>{
 assert.throws(()=>run([item],availableAt,false));
 assert.equal(run([item],publishedAt).rows.length,0);
 assert.deepEqual(run([item]).rows,[item]);
 assert.throws(()=>run([{...item,availableAt:'2024-01-01T12:00:00Z'}]));
});
test('same release ignores tracking tags, URL order and equivalent timestamps but preserves later editions',()=>{
 const a={...item,sourceUrl:item.sourceUrl+'?b=1&a=2'};
 assert.throws(()=>run([a,{...item,sourceUrl:item.sourceUrl+'/?utm_medium=x&a=2&b=1',publishedAt:'2024-02-01T21:00:00+09:00'}]),/이미/);
 assert.equal(run([a,{...a,publishedAt:availableAt}]).rows.length,2);
});
test('regional bank domain does not authenticate an organization claim',()=>{
 const x=run([{...item,kind:'organization',sourceUrl:'https://www.newyorkfed.org/fixture'}]);
 assert.equal(x.organizationVerified,false);
 for(const sourceUrl of ['https://federalreserve.gov.example.org/a','https://name@www.newyorkfed.org/a','https://www.newyorkfed.org:9000/a'])assert.throws(()=>run([{...item,sourceUrl}]));
 assert.throws(()=>run([{...item,verified:true}]));
});

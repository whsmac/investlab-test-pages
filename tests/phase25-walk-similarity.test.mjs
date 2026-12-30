import test from 'node:test';
import assert from 'node:assert/strict';
import {directionProfile,similarityStudy} from '../src/phase25/walk-similarity.mjs';

const day=i=>new Date(Date.UTC(2026,10,1+i)).toISOString().slice(0,10);
const used=['us10y','wti','usdkrw','nasdaq100','sp500'].map(id=>({id,signs:[1]}));
const profile=v=>directionProfile(used,[['btc',v]],new Set(['btc']),null);
function series(){
 return Array.from({length:21},(_,i)=>({origin:day(i),last:i===20?undefined:day(i+1),
  daily:{hold:{value:100},publicOnly:{value:i%2?101:99},settlement:i===20?undefined:100,profile:profile(i%2?-1:1)}}));
}
test('only earlier settled residuals affect the next estimate',()=>{
 const s=series();
 assert.equal(similarityStudy(s.slice(1)).next,null);
 const p=similarityStudy(s).next;
 assert.ok(p.value>99);
 assert.equal(p.through,p.origin);
 s[20].last=day(21);
 s[20].daily.settlement=120;
 assert.equal(similarityStudy(s).rows[0].value,p.value);
 s[19].daily.settlement=101;
 assert.equal(similarityStudy(s),null);
});
test('constant similarity leaves forecast unchanged and duplicate slots fail closed',()=>{
 const s=series();
 for(const r of s)r.daily.profile=profile(1);
 assert.equal(similarityStudy(s).next.value,99);
 assert.equal(directionProfile(used,[['sp500',1]],new Set(),null),null);
 assert.equal(directionProfile(used,[['algo_buying',1]],new Set(),{votes:[0,1,-1]}),null);
});

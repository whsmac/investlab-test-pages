import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeReturnDistribution,evaluateReturnDistribution} from '../src/analysis/return-distribution.mjs';
const rows=[],market=[];let d=new Date('2010-01-01T00:00:00Z'),p=100,m=100;
for(let i=0;i<3400;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);p*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];m*=1+[.004,-.003,.008,-.007,.005,-.01,.003,.002,.001,-.004][i%10];const date=d.toISOString().slice(0,10);rows.push({date,close:p});market.push({date,close:m});d.setUTCDate(d.getUTCDate()+1);}
test('distribution uses only mature matched windows and preserves cutoff',()=>{
 const asOf=rows[2800].date,r=analyzeReturnDistribution(rows,market,{asOf});
 assert.equal(r.status,'RESEARCH_ONLY');assert.equal(r.horizons[20].n,r.matches);assert.deepEqual(r,analyzeReturnDistribution(rows.slice(0,2801),market.slice(0,2801),{asOf}));
 assert.deepEqual(r,analyzeReturnDistribution(rows.map((x,i)=>i>2800?{...x,close:99999}:x),market,{asOf}));
 for(const v of Object.values(r.horizons)){assert.ok(v.p10<=v.median&&v.median<=v.p90);for(const k of ['positiveFrequency','upsideTouchFrequency','downsideTouchFrequency'])assert.ok(v[k]>=0&&v[k]<=100);}
 assert.equal(analyzeReturnDistribution(rows.slice(0,150),market,{asOf:rows[149].date}).horizons,null);
});
test('paired historical comparison, nonoverlapping outcome periods',()=>{
 const asOf=rows.at(-1).date,r=evaluateReturnDistribution(rows,market,{asOf});
 for(const h of [5,10,20]){const q=r.horizons[h];assert.ok(q.eligible>0);assert.equal(q.similar.n,q.baseline.n);assert.ok(q.similar.mae>=0);for(let i=1;i<q.outcomes.length;i++)assert.ok(q.outcomes[i].date>=q.outcomes[i-1].through);}
 const cut=rows[3200].date,prior=evaluateReturnDistribution(rows,market,{asOf:cut});
 assert.deepEqual(prior.horizons[20].outcomes,r.horizons[20].outcomes.filter(x=>x.through<=cut));
});

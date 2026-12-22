// Local replay of existing Phase 1 index and auxiliary split-adjusted histories.
import {readFile} from 'node:fs/promises';
import {reviewPeakRetests,reviewFailureTiming,discoverPeakRebound,recoveryCaseReview,reviewApproachOutcomes} from '../src/analysis/phase2-peak-rebound.mjs';
const data=JSON.parse(await readFile(process.argv[2],'utf8'));
for(const ticker of ['NDX','SPX','TQQQ']){
 const s=data.series[ticker];
 if(s?.status!=='ok'){console.log(JSON.stringify({ticker,status:'unavailable'}));continue;}
 for(const from of ['2024-01-01','2000-01-01']){
  const d=discoverPeakRebound(s.rows,{ticker,from,to:s.last,adjusted:s.priceBasis==='split_adjusted_close'});
  const {cases}=recoveryCaseReview(d,s.rows);
  const {counts,direct,unreached}=reviewPeakRetests(d,s.rows);
  const byEnd=status=>cases.filter(c=>c.status===status).length;
  const afterFailure=cases.filter(c=>c.failure);
  const controls=d.events.filter(x=>x.kind==='rolling-breakout').length;
  console.log(JSON.stringify({ticker,from,first:s.first,to:s.last,auxiliary:ticker==='TQQQ',
   retests:{counts,direct,unreached},declines:cases.length,recovered:byEnd('recovered'),lowerLow:byEnd('lower-low'),expired:byEnd('expired'),
   open:byEnd('open'),gaps:byEnd('gap-interrupted'),rebound:cases.filter(c=>c.rebound).length,
   failureCandidates:afterFailure.length,subsequentRecovery:afterFailure.filter(c=>c.recoveryDate).length,
   subsequentLowerLow:afterFailure.filter(c=>c.status==='lower-low').length,controls,
   timing:reviewFailureTiming(d,s.rows),approaches:d.approaches.length,...reviewApproachOutcomes(d,s.rows)}));
 }
}

import {readFileSync} from 'node:fs';
import {replayAllocation} from '../src/analysis/phase2-allocation-replay.mjs';
const history=JSON.parse(readFileSync(process.argv[2],'utf8'));
const initial={assets:{growth:40,defensive:25,leveraged:15},cash:20,reserveFloor:5,goalPct:10,lossLimitPct:30,buyAsset:'growth'};
const config={fixedCashPct:25,riskCashPct:{low:10,neutral:25,high:40},dipThresholds:[10,20],mixWeights:{growth:30,defensive:40,leveraged:10,cash:20},rebalanceEvery:1};
for(const [baseDate,months] of [['2023-12-15',36],['2024-12-16',24],['2025-12-17',12],['2026-06-17',6],['2026-09-17',3],['2018-09-04',6],['2020-02-03',6],['2022-01-03',12],['2023-01-03',12]]){
 const r=replayAllocation(history,{...initial,baseDate,months},config,0.1);
 console.log(baseDate,months,r.end,r.observations,r.strategies.map(s=>[s.finalReturnPct,s.dailyDrawdownPct].map(x=>x.toFixed(2)).join('/')).join(' '));
}

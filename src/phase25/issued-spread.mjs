import {lateIssue} from './records.mjs';
import {horizons} from '../analysis/forecast-periods.mjs';

// Input is the first-issue archive returned by readIssues. Old records have
// no saved ranking, so today's top three must never fill an earlier batch.
export function issuedSpread(records,current){
 const names=current?.lineup;
 if(!Array.isArray(names)||names.length!==3||new Set(names).size!==3||
    !names.includes(current.model)||!horizons.includes(current.horizon))return null;
 const peers=records.filter(r=>r.symbol===current.symbol&&r.date===current.date&&
  r.horizon===current.horizon&&r.created===current.created&&names.includes(r.model));
 if(peers.length!==3||new Set(peers.map(r=>r.model)).size!==3||
    peers.some(r=>lateIssue(r)||r.values[0]!==current.values[0]||!Array.isArray(r.lineup)||
     r.lineup.length!==3||names.some((n,i)=>r.lineup[i]!==n)))return null;
 peers.sort((a,b)=>a.values.at(-1)-b.values.at(-1));
 return {peers,pct:100*(peers[2].values.at(-1)-peers[0].values.at(-1))/current.values[0]};
}
export function spreadLabel({peers,pct}){
 const quote=r=>r.model+' '+r.values.at(-1).toFixed(2);
 return peers[0].date+' · 세 모델 전망 차이 '+pct.toFixed(2)+'% · 최저 '+quote(peers[0])+' · 최고 '+quote(peers[2]);
}

// A partial receipt set or a corrected close cannot establish a common result.
export function spreadOutcome({peers},receipts){
 const matched=peers.map(r=>receipts.get(r));
 const first=matched[0];
 if(!first||matched.some(v=>v?.status!=='일치'||v.date!==first.date||v.close!==first.close))return null;
 const {date,close}=first;
 const position=close<peers[0].values.at(-1)?'최저 전망 미만':
  close>peers[2].values.at(-1)?'최고 전망 초과':'전망 범위 내';
 return {date,close,position};
}

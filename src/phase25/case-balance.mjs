// Persist aggregate historical outcomes only, before any subsequent price is known.
export function caseBalance(cases,h){
 if(!cases.length||cases.some(c=>c.futurePathPct.length!==h||!Number.isFinite(c.futurePathPct[h-1])))return;
 const ends=cases.map(c=>c.futurePathPct[h-1]);
 return {n:ends.length,down:ends.filter(v=>v<0).length,up:ends.filter(v=>v>0).length};
}
export function validBalance(r){
 const b=r.caseBalance;
 return !!b&&[b.n,b.up,b.down].every(x=>Number.isSafeInteger(x)&&x>=0)&&b.n>0&&b.up+b.down<=b.n;
}
export function caseLabel(r){
 if(!validBalance(r))return '';
 const b=r.caseBalance;
 return '발행 당시 유사사례 '+b.n+'건 · 상승 '+b.up+' / 하락 '+b.down+' / 보합 '+(b.n-b.up-b.down)+' · 가중 전 건수';
}

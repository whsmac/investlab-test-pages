// Same scoring rule for the current study and every historical cutoff.
export function periodScore(r,h){
 const n=r?.samples.length??0,slots=720/h;
 const hit=n?r.hits/n:0;
 const accuracy=n&&r.holdMape>0?Math.max(0,1-r.mape/(2*r.holdMape)):0;
 // Reduce the influence of a perfect hit on a single observation.
 const reliability=Math.min(1,n/5);
 const points=(30*hit+30*accuracy)*reliability+15*n/slots+(r?.ready?10:0)
   +(r?10:0)+(r?5:0);
 return points;
}

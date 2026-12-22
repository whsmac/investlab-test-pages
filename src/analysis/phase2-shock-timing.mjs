// Retrospective close chronology only. The reference stays fixed across the event.
// Caller supplies a dated index series and an exclusive replay cutoff.
export function shockThresholdTiming(rows,date,horizon,thresholdPct,cutoff){
 if(!Number.isInteger(horizon)||horizon<1||!Number.isFinite(thresholdPct)||thresholdPct<=0||thresholdPct>100||!cutoff)throw Error('하락 기준 또는 기간 오류');
 const index=rows.findIndex(r=>r.date===date);
 const withheld=status=>({status,phase:null,offset:null,firstDate:null});
 if(index<0||date>=cutoff||rows[index].close===null)return withheld('missing-anchor');
 if(index<horizon||rows[index-horizon].date<'2000-01-01')return withheld('short-history');
 if(!rows[index+horizon]||rows[index+horizon].date>=cutoff)return withheld('short-followup');
 const window=rows.slice(index-horizon,index+horizon+1);
 if(window.some((r,i)=>!Number.isFinite(r.close)||r.close<=0||i&&(!(r.date>window[i-1].date)||Date.parse(r.date)-Date.parse(window[i-1].date)>7*86400000)))return withheld('gap');
 const reference=window[0];
 const inside=window.map(r=>100*(1-r.close/reference.close)>=thresholdPct-1e-10);
 const hit=inside.indexOf(true);
 const episodes=[];
 let active=null;
 for(const [i,below] of inside.entries()){
  const date=window[i].date;
  if(!below){
   if(active)active.exit=date;
   active=null;
   continue;
  }
  if(!active){
   active={start:date,last:date,exit:null,observations:0};
   episodes.push(active);
  }
  active.last=date;
  active.observations++;
 }
 const exposure={episodes,observations:inside.filter(Boolean).length,
  longest:Math.max(0,...episodes.map(e=>e.observations)),reentries:Math.max(0,episodes.length-1),
  open:active!==null};
 const offset=hit<0?null:hit-horizon;
 return {status:'complete',exposure,from:reference.date,to:window.at(-1).date,firstDate:window[hit]?.date??null,
  offset,phase:hit<0?'none':offset<0?'before':offset===0?'same-day':'after'};
}

// A retrospective account cannot establish when a signal became available.
export function shockPublicationTiming(anchor){
 if(!anchor)return 'no-anchor';
 if(anchor.kind==='retrospective-event-candidate')return anchor.publicationDate?'retrospective-dated':'retrospective-undated';
 if(anchor.kind!=='official-announcement-candidate'||anchor.publicationDate!==anchor.date)return 'unconfirmed';
 return anchor.publicationInstantVerified===true&&Number.isFinite(Date.parse(anchor.publicationInstant))?'announcement-instant':'announcement-date';
}

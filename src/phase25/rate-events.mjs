import {consecutiveIndexCloses} from './index-sessions.mjs';
import {MARKET_SECTORS} from '../market/market-trends-model.mjs';
import {receiptCalendar} from './receipt-calendar.mjs';
import {OFFICIAL_GAP_KEYS} from '../market/phase15-official-gap-keys.mjs';
import {releaseSessions,extendedCalendar} from './release-calendar.mjs';
import {yieldPairReader} from './tracker-model.mjs';

// One vote per observed session. No new indicator or inferred release value.
// Neutral sessions stay in the denominator so disagreement never magnifies a vote.
export function rateAdjustment(rows,path,items,coverage){
 if(!path.length||!coverage.used.some(r=>r.id==='us10y'&&!r.currentOnly))return null;
 const read=yieldPairReader(items);
 const sessions=[];
 for(const day of releaseSessions(rows,20,extendedCalendar)){
  const pair=read(day.previous,day.date);
  if(!pair)continue;
  const direction=day.change*pair.bp<0?Math.sign(day.change):0;
  sessions.push({...day,yield:pair,direction});
 }
 if(sessions.length<3)return null;
 const factors=path.map(v=>1-.25*sessions.filter(day=>day.direction*v<0).length/sessions.length);
 return {sessions,factors,paired:true};
}

// The second index is a confirmation, never an additional vote.
// Excluding a date removes all simultaneous releases from the denominator.
// B201 verified the eight Board change dates against paired FRED bounds
// through Dec 28. This is event metadata only. No private levels or dates
// inferred from the publication of a subsequent monthly release.
export function policyWindow(date){
 const receipt=OFFICIAL_GAP_KEYS.find(r=>r.id==='fed_target_range'&&r.series==='FOMC_TARGET_RANGE');
 const event=extendedCalendar.find(([ids,period])=>ids.includes('fed_target_range')&&period===receipt?.last);
 if(!event||receipt.count!==8||receipt.missing!==0||receipt.last!=='2026-12-10'||
    date<receipt.last||date>'2026-12-28')return null;
 return {effective:receipt.last,announced:event[2],through:'2026-12-28',url:receipt.url,
  source:'Federal Reserve Board · FRED DFEDTARL / DFEDTARU 대조 (B201)'};
}
export function breadthAdjustment(rows,path,items,coverage,peer,policyOnly=false){
 if(!peer?.rows?.length||peer.rows.at(-1).date!==rows.at(-1)?.date)return null;
 const paired=rateAdjustment(rows,path,items,coverage);
 if(!paired)return null;
 const policy=policyOnly?policyWindow(rows.at(-1).date):null;
 if(policyOnly&&!policy)return null;
 const other=new Map(releaseSessions(peer.rows,20,extendedCalendar).map(d=>[d.date,d]));
 const sessions=[];
 for(const day of paired.sessions){
  if(policy&&day.date<policy.effective)continue;
  const match=other.get(day.date);
  if(!match||match.previous!==day.previous)continue;
  const direction=day.direction===Math.sign(match.change)?day.direction:0;
  sessions.push({...day,peer:peer.symbol,peerChange:match.change,singleDirection:day.direction,direction});
 }
 if(sessions.length<3)return null;
 const factor=(list,v)=>1-.25*list.filter(d=>d.direction*v<0).length/list.length;
 const factors=path.map(v=>factor(sessions,v));
 if(sessions.length>3)for(const day of sessions){
  const rest=sessions.filter(d=>d!==day);
  day.withoutLast=factor(rest,path.at(-1));
  day.withoutClose=rows.at(-1).close*(1+path.at(-1)*day.withoutLast/100);
 }
 return {sessions,factors,paired:true,breadth:true,...(policy?{policy}:{})};
}

// v20 compares two disjoint samples. "Other" means that no release was
// matched in the reviewed calendar, not that the day was event-free.
export function rollingBreadth(rows,path,items,coverage,peer,window=20,readCalendar=receiptCalendar){
 if(!path.length||!coverage.used.some(r=>r.id==='us10y'&&!r.currentOnly)||
    !peer?.rows?.length||rows.at(-1)?.date!==peer.rows.at(-1).date)return null;
 const read=yieldPairReader(items);
 const calendar=readCalendar(rows.at(-1).date);
 const observed=new Map(releaseSessions(rows,window,calendar).map(d=>[d.date,d]));
 const companionDays=new Map(releaseSessions(peer.rows,window,calendar).map(d=>[d.date,d]));
 const peers=new Map(peer.rows.slice(-window).map((r,i,a)=>[r.date,[i?a[i-1]:peer.rows.at(-window-1),r]]));
 const events=[],other=[];
 for(let i=Math.max(1,rows.length-window);i<rows.length;i++){
  const a=rows[i-1],b=rows[i],pair=peers.get(b.date);
  if(!pair||pair[0]?.date!==a.date||[a,b,...pair].some(r=>!(Number.isFinite(r.close)&&r.close>0)||r.breakBefore))continue;
  if(!consecutiveIndexCloses(a,b))continue;
  const y=read(a.date,b.date);
  if(!y)continue;
  const event=observed.get(b.date);
  if(!!event!==companionDays.has(b.date))continue;
  const change=100*(b.close/a.close-1),peerChange=100*(pair[1].close/pair[0].close-1);
  const singleDirection=change*y.bp<0?Math.sign(change):0;
  const direction=singleDirection===Math.sign(peerChange)?singleDirection:0;
  (event?events:other).push({previous:a.date,date:b.date,change,peer:peer.symbol,peerChange,
   yield:y,singleDirection,direction,events:event?.events??[]});
 }
 const sessions=events.length>=3?events:[];
 if(other.length<3||other.length+sessions.length<10)return null;
 const groups=sessions.length?[sessions,other]:[other];
 const factors=path.map(v=>1-.25*groups.reduce((sum,g)=>sum+
  g.filter(d=>d.direction*v<0).length/g.length,0)/groups.length);
 return {sessions,other,omitted:events.length-sessions.length,paired:true,breadth:true,factors};
}

// v22 proposal. The headline and core series of one publication share
// a key. Simultaneous releases still have only one closing move.
export function balanceReleases(sample,path,close,strength=false,quotes,stocks=false,excess=false){
 if(excess&&(!strength||!sample||sample.sessions.length<3||sample.other.length<10))return null;
 if(stocks&&!quotes)return null;
 // v25 can use the v20 non-release sample when the reviewed calendar runs out.
 // Never reclassify one or two excluded releases as ordinary sessions.
 const otherOnly=quotes&&sample?.sessions.length===0&&sample.other.length>=10;
 if(!sample||(!otherOnly&&sample.sessions.length<3)||sample.other.length<3||!path.length)return null;
 const families=sample.sessions.map(day=>new Set(day.events.map(e=>[...e.ids].sort().join('|'))));
 const counts=new Map();
 for(const keys of families){
  if(!keys.size||keys.has(''))return null;
  for(const key of keys)counts.set(key,(counts.get(key)??0)+1);
 }
 const scores=families.map(keys=>[...keys].reduce((s,key)=>s+1/counts.get(key),0)/keys.size);
 const total=scores.reduce((a,b)=>a+b,0);
 const sessions=sample.sessions.map((d,i)=>({...d,share:.5*scores[i]/total}));
 const other=sample.other.map(d=>({...d,share:(otherOnly?1:.5)/sample.other.length}));
 const days=[...sessions,...other];
 // v24: a small move in any of the three series limits confirmation.
 // Keep the original day shares. Never redistribute the unused weight.
 if(strength){
  const read=d=>[Math.abs(d.change),Math.abs(d.peerChange),Math.abs(d.yield?.bp)];
  if(days.length<10||days.some(d=>!read(d).every(Number.isFinite)))return null;
  const medians=group=>[0,1,2].map(i=>{
   const sorted=group.map(d=>read(d)[i]).sort((a,b)=>a-b);
   return (sorted[Math.floor((group.length-1)/2)]+sorted[Math.floor(group.length/2)])/2;
  });
  const scales=medians(days);
  // v31 is an as-of comparison of the full observation window. The
  // reference days are not known at the individual announcement dates.
  if(excess){
   const baseline=medians(other);
   for(const d of sessions){
    const fractions=read(d).map((v,i)=>v>0?Math.max(0,1-baseline[i]/v):0);
    d.excess={baseline,count:other.length,fractions,ratio:Math.min(...fractions)};
   }
  }
  for(const d of days){
   d.strength=d.direction?Math.min(1,...read(d).map((value,i)=>scales[i]>0?value/scales[i]:0)):0;
   if(d.excess)d.strength*=d.excess.ratio;
   if(d.follow&&!d.follow.confirmed)d.strength=0;
  }
 }
 if(quotes){
  if(!strength||quotes.source!=='Yahoo Finance'||!(quotes.series instanceof Map))return null;
  // Sector ETFs are corroboration only. Each is already in the 1.5 response.
  const prices=ticker=>quotes.stale?.has(ticker)?null:
   new Map(quotes.series.get(ticker)?.map(r=>[r.date,r.close]));
  const series=MARKET_SECTORS.map(({ticker,stocks:members})=>({
   ticker,prices:prices(ticker),members:stocks?members.map(([id])=>[id,prices(id)]):[]
  }));
  for(const d of days){
   let up=0,down=0;
   const moves={},confirmed={};
   let unsupported=0;
   for(const {ticker,prices,members} of series){
    if(!prices)return null;
    const a=prices.get(d.previous),b=prices.get(d.date);
    if(![a,b].every(v=>Number.isFinite(v)&&v>0))return null;
    moves[ticker]=Math.sign(b-a);
    up+=Number(b>a);down+=Number(b<a);
    if(stocks){
     let same=0;
     for(const [,history] of members){
      const start=history?.get(d.previous),end=history?.get(d.date);
      if(![start,end].every(v=>Number.isFinite(v)&&v>0))return null;
      if(Math.sign(end-start)===moves[ticker]&&moves[ticker])same++;
     }
     confirmed[ticker]={same,total:members.length};
     // Only discount supporting votes. Discounting opposing votes
     // could strengthen a weak market move.
     if(d.direction&&moves[ticker]===d.direction)unsupported+=1-same/members.length;
    }
   }
   const support=Math.max(0,(d.direction*(up-down)-unsupported)/series.length);
   d.sectors={up,down,flat:series.length-up-down,support,moves,generatedOn:quotes.generatedOn};
   if(stocks)d.sectors.confirmed=confirmed;
  }
 }
 const factors=path.map(v=>1-.25*days.reduce((sum,d)=>sum+
  (d.direction*v<0?d.share*(strength?d.strength:1)*(d.sectors?.support??1):0),0));
 // Hold the matched cases fixed. Only reweight the observed days. Do not
 // move an excluded event into the comparison group.
 if(Number.isFinite(close)&&close>0&&days.length>10&&sessions.length>3){
  for(const day of sessions){
   const rest=balanceReleases({...sample,sessions:sessions.filter(d=>d!==day)},[path.at(-1)],undefined,strength,quotes,stocks,excess);
   day.withoutLast=rest.factors[0];
   day.withoutClose=close*(1+path.at(-1)*day.withoutLast/100);
  }
 }
 return {...sample,sessions,other,factors,releaseTypes:counts.size};
}

// Keep all matched releases, including consecutive releases. The immediately
// following session cannot serve as a control even if the release itself
// lacked a rate quote or fell one session before the observation window.
export function followThrough(sessions,excluded){
 const next=new Map(excluded.map(d=>[d.previous,d]));
 const dates=new Set(sessions.map(d=>d.date));
 if(next.size!==excluded.length)return null;
 return sessions.map(d=>{
  const n=next.get(d.date);
  const valid=n&&!dates.has(n.date)&&n.date>d.date&&Date.parse(n.date)-Date.parse(d.date)<=4*86400000;
  return {...d,follow:valid?{date:n.date,direction:n.direction,confirmed:!!d.direction&&d.direction===n.direction}:
   {date:null,direction:null,confirmed:false}};
 });
}

export function bufferedBreadth(rows,path,items,coverage,peer,requireFollow=false,readCalendar=receiptCalendar,allowSparse=false){
 const sample=rollingBreadth(rows,path,items,coverage,peer,25,readCalendar);
 if(!sample||(!allowSparse&&!sample.sessions.length))return null;
 const calendar=readCalendar(rows.at(-1).date);
 const dates=new Set(releaseSessions(rows,26,calendar).map(d=>d.date));
 const excluded=sample.other.filter(d=>dates.has(d.previous));
 const other=sample.other.filter(d=>!dates.has(d.previous));
 // balanceReleases recomputes all shares, medians and factors on this sample.
 const sessions=requireFollow?followThrough(sample.sessions,excluded):sample.sessions;
 if(!sessions)return null;
 const buffer=excluded.map(({previous,date})=>({previous,date}));
 if(requireFollow&&sessions.filter(d=>d.follow.date).length<3){
  // An expired or thin release calendar must not turn a known release or
  // its follow-up into an ordinary trading day.
  if(!allowSparse||other.length<10)return null;
  return {...sample,sessions:[],other,buffer,omitted:sample.omitted+sessions.length,sparseFollow:true};
 }
 return {...sample,sessions,other,buffer};
}

// Distinguish eligibility from an actual discount on a particular horizon.
export function followReview(sessions){
 if(!sessions?.length||!sessions.every(d=>d.follow&&Number.isFinite(d.strength)&&Number.isFinite(d.share)))return null;
 const rows=sessions.map(d=>{
  const support=d.sectors?.support??1;
  const reason=!d.follow.date?'독립된 다음 거래일 미확인':!d.direction?'발표일 방향 중립':
   !d.follow.confirmed?'다음 거래일 방향 미유지':!d.strength?'변동 강도 부족':!support?'업종 확인 부족':'반대 방향 조정 가능';
  const weight=d.follow.confirmed&&d.direction?d.share*d.strength*support:0;
  return {date:d.date,next:d.follow.date,reason,weight};
 });
 return {rows,paired:rows.filter(r=>r.next).length,confirmed:sessions.filter(d=>d.follow.confirmed).length,
  eligible:rows.filter(r=>r.weight>0).length};
}

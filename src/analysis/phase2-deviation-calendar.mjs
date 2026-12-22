// Retrospective date labels only. No economic value or estimated release
// timestamp is supplied to the frozen price path.
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-01'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d);
const bucket=()=>({n:0,above:0,below:0,continued:0,within:0,reversals:0});
export function reviewDeviationCalendar(blocks,archive){
 if(archive?.format!=='INVESTLAB_BLS_ARCHIVE_VINTAGE_REVIEW_V1'||archive.seriesId!=='LNS14000000'||!Array.isArray(archive.rows))throw Error('고용자료 형식 오류');
 const dates=new Set();
 let unpublished=0,reviewed=0;
 for(const r of archive.rows){
  if(r.status==='not-published'&&r.embargoDate===null){unpublished++;continue;}
  if(r.status!=='official-archive-headline-reviewed'||!day(r.embargoDate))throw Error('표기일 오류');
  dates.add(r.embargoDate);reviewed++;
 }
 if(!dates.size)throw Error('대조 표기일 없음');
 const sorted=[...dates].sort(),from=sorted[0],to=sorted.at(-1);
 const strata=new Map();
 const marked=bucket(),other=bucket(),seen=new Set();
 let outside=0,incomplete=0;
 for(const block of blocks){
  if(block.status!=='complete'){incomplete++;continue;}
  let previous=null;
  for(const [index,x] of block.observations.entries()){
   if(!day(x.date)||!['above','below','within'].includes(x.position)||seen.has(x.date)||previous&&previous.date>=x.date)throw Error('관측 중복 또는 순서 오류');
   seen.add(x.date);
   if(x.date<from||x.date>to)outside++;
   else{
    const b=dates.has(x.date)?marked:other;
    b.n++;
    const stratum=index+'|'+new Date(x.date+'T00:00:00Z').getUTCDay();
    if(!strata.has(stratum))strata.set(stratum,{marked:0,other:0,markedStarts:0,otherStarts:0});
    const group=strata.get(stratum),arm=b===marked?'marked':'other';
    group[arm]++;
    if(x.position==='within')b.within++;
    else if(previous?.position===x.position)b.continued++;
    else{
     group[arm+'Starts']++;
     b[x.position]++;
     if(previous&&previous.position!=='within')b.reversals++;
    }
   }
   previous=x;
  }
 }
 for(const b of [marked,other])b.startFraction=b.n?(b.above+b.below)/b.n:null;
 // Direct standardization to the distribution of covered marked dates.
 // Count each distinct control only once even when several marked dates share a stratum.
 const matched={dates:0,starts:0,controls:0,strata:0,otherFraction:null,markedFraction:null};
 let weighted=0;
 for(const [,g] of [...strata].sort(([a],[b])=>a.localeCompare(b))){
  if(!g.marked||!g.other)continue;
  matched.strata++;
  matched.dates+=g.marked;matched.starts+=g.markedStarts;matched.controls+=g.other;
  weighted+=g.marked*(g.otherStarts/g.other);
 }
 if(matched.dates){
  matched.otherFraction=weighted/matched.dates;
  matched.markedFraction=matched.starts/matched.dates;
 }
 return {matched,from,to,reviewed,unique:dates.size,unpublished,unmatched:sorted.filter(d=>!seen.has(d)),
  outside,incomplete,marked,other,causality:null,modelEligible:false,firstAvailableVerified:false};
}

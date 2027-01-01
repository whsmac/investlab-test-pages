import {NASDAQ_NTM,SOX_NTM} from '../market/phase15-use-followup.mjs';
import {validDay} from '../market/phase15-model.mjs';

// A report's own trailing average is the only denominator. The benchmark
// spans differ, so never average the two gaps or use them as price moves.
export function averageGap(row){
 if(!Number.isFinite(row?.value)||row.value<=0||!Number.isFinite(row.average)||row.average<=0)return null;
 return Number(((row.value/row.average-1)*100).toFixed(2));
}

export function dashboardNote(row,index){
 const gap=averageGap(row);
 if(gap===null)return '';
 const years=index==='SOX'?5:10;
 return years+'년 평균 '+row.average.toFixed(2)+'배 대비 '+(gap>0?'+':'')+gap.toFixed(2)+'% (계산)';
}

// Match the valuation day AND edition, not just publication month.
// Unknown dates and linked-article dates remain available as citations only.
function pairedEditions(asOf,{NASDAQ_NTM:ndxRows,SOX_NTM:soxRows}){
 if(!validDay(asOf))return [];
 const matched=[];
 for(const ndx of ndxRows){
  const {date,url,published}=ndx;
  if(!validDay(date)||date>asOf||!url?.startsWith('https://')||averageGap(ndx)===null)continue;
  const same=r=>r.date===date&&r.url===url&&r.published===published;
  const matches=soxRows.filter(same);
  if(matches.length!==1||ndxRows.filter(same).length!==1)continue;
  const [sox]=matches;
  if(averageGap(sox)===null)continue;
  const article=[ndx,sox].some(r=>r.basis?.includes('연결 기사'));
  const known=validDay(published)&&published>=date&&!article&&published<asOf;
  matched.push({date,url,published,article,known,ndx,sox});
 }
 return matched.sort((a,b)=>a.date.localeCompare(b.date));
}

const archive={NASDAQ_NTM,SOX_NTM};
export function dashboardEditions(asOf){
 const pairs=[];
 for(const {date,url,published,article,known,ndx,sox} of pairedEditions(asOf,archive)){
  const previous=pairs.findLast(p=>p.known);
  const quote=(r,last)=>({value:r.value,average:r.average,gap:averageGap(r),
   repeated:known&&r.value===last?.value&&r.average===last.average});
  pairs.push({date,url,published,article,known,ndx:quote(ndx,previous?.ndx),sox:quote(sox,previous?.sox)});
 }
 return pairs;
}

// Use the same visible editions as the chart. Neither a linked article
// nor a same-day release establishes availability before the close.
export function dashboardReports(index,asOf,records=archive){
 const key=index==='NDX'?'ndx':'sox';
 return pairedEditions(asOf,records).filter(p=>p.known).map(p=>p[key]);
}

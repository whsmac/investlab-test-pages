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
export function dashboardEditions(asOf){
 if(!validDay(asOf))return [];
 const pairs=[];
 for(const ndx of NASDAQ_NTM){
  if(!validDay(ndx.date)||ndx.date>asOf||averageGap(ndx)===null)continue;
  const sox=SOX_NTM.find(r=>r.date===ndx.date&&r.url===ndx.url&&r.published===ndx.published);
  if(!sox||averageGap(sox)===null)continue;
  const {date,url,published}=ndx;
  const article=[ndx,sox].some(r=>r.basis?.includes('연결 기사'));
  const known=validDay(published)&&published>=date&&!article&&published<asOf;
  const previous=pairs.at(-1);
  const quote=(r,last)=>({value:r.value,average:r.average,gap:averageGap(r),
   repeated:r.value===last?.value&&r.average===last.average});
  pairs.push({date,url,published,article,known,ndx:quote(ndx,previous?.ndx),sox:quote(sox,previous?.sox)});
 }
 return pairs;
}

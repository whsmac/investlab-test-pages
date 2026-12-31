import {ARCHIVE_KEYS} from '../market/phase15-private-archive-keys.mjs';
import {OFFICIAL_GAP_KEYS} from '../market/phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from '../market/phase15-recurring-receipts.mjs';
import {validDay} from '../market/phase15-model.mjs';

export const treasurySource='U.S. Department of the Treasury';
const textView='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve';
const nominal=r=>r.id==='us2y'&&r.series==='TREASURY_NOMINAL';
const partitions=[
 ...ARCHIVE_KEYS.filter(nominal).map(r=>({...r,url:textView,version:r.key,format:'TextView'})),
 ...[...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS].filter(nominal).map(r=>({...r,version:r.rowsSha,format:'XML'}))
].sort((a,b)=>a.first.localeCompare(b.first));

function nominalRow(row){
 return !row.alternativeDefinition&&(row.unit??'%')==='%'&&
  [row.series,row.seriesId].every(v=>v==null||v==='TREASURY_NOMINAL');
}

// The 1.5 CSV strips the query string. Resolve a path only within its
// own dated partition. A supplied query or version must match exactly.
export function treasuryEdition(row){
 if(!validDay(row?.date)||row.source!==treasurySource||row.estimated||!nominalRow(row))return null;
 const match=partitions.filter(p=>p.first<=row.date&&row.date<=p.last&&
  (row.sourceUrl===p.url||row.sourceUrl===p.url.split('?')[0])&&
  (row.version==null||row.version===p.version));
 if(match.length!==1)return null;
 const {format,first,last,count,url}=match[0];
 return {format,first,last,count,url};
}

// Legacy date-only comparisons have no edition to verify. Never attribute
// those rows to a file, or let an explicit conflicting source pass as one.
export function treasuryCompatible(row){
 return row.sourceUrl==null&&row.version==null?nominalRow(row):!!treasuryEdition(row);
}

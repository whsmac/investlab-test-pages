// Descriptive comparison of successive archive headlines with the later snapshot.
// Not a reconstruction of the complete real-time vintage or an official recession indicator.
export function compareThreeMonthRevision(packet){
 if(packet?.format!=='INVESTLAB_BLS_ARCHIVE_VINTAGE_REVIEW_V1'||!Array.isArray(packet.rows)||packet.rows.length!==35)throw Error('archive scope');
 const rows=packet.rows;
 for(let i=0;i<rows.length;i++){const x=rows[i],month=`${2024+Math.floor(i/12)}-${String(i%12+1).padStart(2,'0')}`;
 if(x.month!==month)throw Error('month coverage');
 if(month==='2025-10'){if(x.headlineTenthsPercent!==null||x.snapshotMinusArchiveTenthsPp!==null)throw Error('missing month');}
 else if(!Number.isSafeInteger(x.headlineTenthsPercent)||x.headlineTenthsPercent<0||x.headlineTenthsPercent>1000||!Number.isSafeInteger(x.snapshotMinusArchiveTenthsPp)||x.headlineTenthsPercent+x.snapshotMinusArchiveTenthsPp<0||x.headlineTenthsPercent+x.snapshotMinusArchiveTenthsPp>1000)throw Error('numeric value');
 }
 const windows=[],excluded=[],pairs=[];
 for(let i=2;i<rows.length;i++){
 const r=rows.slice(i-2,i+1);if(r.some(x=>x.headlineTenthsPercent===null)){excluded.push(rows[i].month);continue;}
 const a=r.reduce((s,x)=>s+x.headlineTenthsPercent,0),b=r.reduce((s,x)=>s+x.headlineTenthsPercent+x.snapshotMinusArchiveTenthsPp,0);
 windows.push({month:rows[i].month,archiveSumTenths:a,snapshotSumTenths:b});
 if(windows.length>1&&windows[windows.length-2].month===rows[i-1].month){const p=windows[windows.length-2];pairs.push({month:rows[i].month,archiveChangeSumTenths:a-p.archiveSumTenths,snapshotChangeSumTenths:b-p.snapshotSumTenths});}
 }
 const max=(k)=>Math.max(...windows.map(x=>x[k]));
 const peak=(k)=>({sumTenths:max(k),months:windows.filter(x=>x[k]===max(k)).map(x=>x.month)});
 return {windows:windows.length,affectedWindows:windows.filter(x=>x.archiveSumTenths!==x.snapshotSumTenths).length,maxAbsDifferenceSumTenths:Math.max(...windows.map(x=>Math.abs(x.snapshotSumTenths-x.archiveSumTenths))),excludedMonths:excluded,pairs:pairs.length,magnitudeDifferences:pairs.filter(x=>x.archiveChangeSumTenths!==x.snapshotChangeSumTenths).length,directionDifferences:pairs.filter(x=>Math.sign(x.archiveChangeSumTenths)!==Math.sign(x.snapshotChangeSumTenths)),archivePeak:peak('archiveSumTenths'),snapshotPeak:peak('snapshotSumTenths'),denominatorForPercent:30};
}

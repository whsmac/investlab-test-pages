// Verified public TrendForce release-table locations only. No price values in
// repository, no image replication, no automatic feed or tracker acceptance.
import {contractTable,contractLabel,contractCoverage} from './phase15-contracts.mjs';
const base='https://www.trendforce.com/presscenter/news/',imageBase='https://img.trendforce.com/EDM/2026/';
const edition=(series,quarter,page,date,image,kind,printed)=>Object.freeze({
 series,quarter,label:contractLabel(series,quarter),source:'TrendForce',sourceDate:date,dateKind:'발표일',
 article:base+page+'.html',image:imageBase+image,kind,printed
});
export const PUBLIC_TABLE_EDITIONS=Object.freeze([
 edition('dram','2026-Q1','20260202-12911','2026-02-02','02/20260202_162846_3.jpg','forecast-range','1Q26E revised · DDR4 & DDR5 blended'),
 edition('dram','2026-Q2','20260709-13140','2026-07-09','07/20260709_094922_3.jpg','reported-range','2Q26 · server DRAM blended'),
 edition('dram','2026-Q3','20260709-13140','2026-07-09','07/20260709_094922_3.jpg','forecast-range','3Q26E · server DRAM blended'),
 edition('dram','2026-Q4','20261127-13327','2026-11-27','11/20261127_151600_3.jpg','forecast-range','4Q26E · Conventional DRAM'),
 edition('dram','2027-Q1','20261127-13327','2026-11-27','11/20261127_151600_3.jpg','forecast-range','1Q27F · Conventional DRAM'),
 edition('ssd_nand','2026-Q1','20260202-12911','2026-02-02','02/20260202_162846_3.jpg','forecast-range','1Q26E revised · Enterprise SSD'),
 edition('ssd_nand','2026-Q2','20260703-13134','2026-07-03','07/20260703_114253_3.jpg','reported-range','2Q26 · Total NAND Flash'),
 edition('ssd_nand','2026-Q3','20260930-13258','2026-09-30','09/20260930_140539_3.jpg','forecast-range','3Q26E · Total NAND Flash'),
 edition('ssd_nand','2026-Q4','20261119-13314','2026-11-19','11/20261119_115353_3.jpg','forecast-range','4Q26E · Total NAND Flash'),
 edition('ssd_nand','2027-Q1','20261119-13314','2026-11-19','11/20261119_115353_3.jpg','forecast-range','1Q27F · Total NAND Flash'),
 edition('ssd_nand','2027-Q2','20261119-13314','2026-11-19','11/20261119_115353_3.jpg','forecast-range','2Q27F · Total NAND Flash')
]);
export function publicTableEvidence(facts){
 const picked=new Map(),coordinates=[];
 for(const e of PUBLIC_TABLE_EDITIONS){
  const candidates=facts.filter(f=>f.id===e.series&&f.target===e.quarter&&f.label===e.label&&f.source===e.source&&f.kind===e.kind&&f.asOf===null&&f.sourceDate===e.sourceDate&&f.dateKind===e.dateKind&&f.url===e.article&&f.unit==='% QoQ'&&Array.isArray(f.values)&&f.values.length===2&&f.values.every(Number.isFinite)&&f.values[0]>=-100&&f.values[0]<=f.values[1]);
  const fact=candidates.length&&new Set(candidates.map(f=>JSON.stringify(f.values))).size===1?candidates[0]:null;
  const newer=facts.filter(f=>f.id===e.series&&f.target===e.quarter&&f.source===e.source&&f.sourceDate>e.sourceDate).map(f=>f.sourceDate).sort().at(-1)||null;
  const entry={...e,fact,newer,status:fact?'공개 발표표 수치 보관':candidates.length?'동일 판본 충돌':'보관 수치 미복원'};
  coordinates.push(entry);if(fact)picked.set(e.series+'@'+e.quarter,fact);
 }
 const table=contractTable().map(row=>({...row,cells:row.cells.map(cell=>{
  const f=picked.get(cell.series+'@'+cell.quarter);if(!f)return cell;
  const e=coordinates.find(c=>c.series===cell.series&&c.quarter===cell.quarter);
  const [lower,upper]=f.values;
  return {...cell,lower,upper,midpoint:(lower+upper)/2,publicationKind:f.kind,forecast:f.kind==='forecast-range',referenceEdition:{source:e.source,sourceDate:e.sourceDate,dateKind:e.dateKind,url:e.article,printed:e.printed}};
 })}));
 return {coordinates,table,coverage:contractCoverage(table),exactTrackerTable:false};
}

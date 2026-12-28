// Source-independent contract-price display model; design b576ad7 only.
// No TrendForce observations are embedded or fetched.
export const QUARTERS=Object.freeze(['2026-Q1','2026-Q2','2026-Q3','2026-Q4','2027-Q1','2027-Q2']);
export const SERIES=Object.freeze(['dram','ssd_nand']);
export function contractLabel(series,quarter){
 if(!SERIES.includes(series)||!QUARTERS.includes(quarter))throw Error('계열/분기 오류');
 return series==='dram'?(quarter<'2026-Q4'?'서버 DRAM':'일반 DRAM'):(quarter==='2026-Q1'?'기업용 SSD':'NAND 전체');
}
const unavailable=(series,quarter)=>series==='dram'&&quarter==='2027-Q2';
export function emptyContractCell(series,quarter){
 return {series,quarter,label:contractLabel(series,quarter),forecast:quarter.startsWith('2027'),
  lower:null,upper:null,midpoint:null,status:unavailable(series,quarter)?'발표된 범위 없음 (설계 기준)':'원문 미확보',source:null,sourceUrl:null,asOf:null,version:null};
}
const isDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
const safeUrl=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
export function validateContractCell(raw){
 const cell=emptyContractCell(raw.series,raw.quarter);
 if(unavailable(raw.series,raw.quarter))throw Error('설계상 발표 범위 없음 — 변경 근거 확인 필요');
 // Calendar horizon is not proof of actual settlement. A published estimate for
 // a 2026 quarter remains a forecast, even if that quarter later ends.
 const publicationKind=raw.publicationKind??(raw.forecast?'forecast-range':'reported-range');
 if(raw.label!==cell.label||typeof raw.forecast!=='boolean'||!['reported-range','forecast-range'].includes(publicationKind)||raw.forecast!==(publicationKind==='forecast-range')||cell.forecast&&!raw.forecast||raw.forecast&&raw.estimated!==true)throw Error('라벨/전망 구분 오류');
 if(!Number.isFinite(raw.lower)||!Number.isFinite(raw.upper)||raw.lower>raw.upper||raw.lower < -100)throw Error('전분기 대비 범위 오류');
 if(!isDate(raw.asOf)||!nonempty(raw.source)||!safeUrl(raw.sourceUrl)||!nonempty(raw.version)||typeof raw.estimated!=='boolean')throw Error('원천/기준일/판본/추정 여부 필요');
 return {...cell,forecast:raw.forecast,publicationKind,lower:raw.lower,upper:raw.upper,midpoint:(raw.lower+raw.upper)/2,status:raw.forecast?'발표 전망 범위':'관측 범위',source:raw.source,sourceUrl:raw.sourceUrl,asOf:raw.asOf,version:raw.version,estimated:raw.estimated};
}
// Inputs must be a chosen single publication version per cell. Do not select by
// array ordering or overwrite a historical version with a newer one here.
export function contractTable(records=[]){
 const map=new Map();
 for(const raw of records){
  const cell=validateContractCell(raw),key=cell.series+'@'+cell.quarter;
  if(map.has(key))throw Error('동일 셀의 복수 판본 — 먼저 선택 필요');
  map.set(key,cell);
 }
 return QUARTERS.map(quarter=>({quarter,forecast:quarter.startsWith('2027'),cells:SERIES.map(series=>map.get(series+'@'+quarter)||emptyContractCell(series,quarter))}));
}
// Split at missing observations, label boundaries, and forecast boundaries.
// No connection between non-equivalent DRAM/SSD series or actual and forecast.
export function bandSegments(table,series){
 const groups=[];let current=null;
 for(const row of table){
  const cell=row.cells.find(c=>c.series===series);
  if(!cell||cell.lower===null||cell.upper===null){current=null;continue;}
  if(!current||current.label!==cell.label||current.forecast!==cell.forecast){
   current={label:cell.label,forecast:cell.forecast,points:[]};groups.push(current);
  }
  current.points.push(cell);
 }
 return groups;
}


// One selected table only. Forecast range coverage is never an actual settled-price count.
export function contractCoverage(rows){
 if(!Array.isArray(rows)||rows.length!==QUARTERS.length||rows.some((r,i)=>r?.quarter!==QUARTERS[i]||!Array.isArray(r.cells)||r.cells.length!==SERIES.length||r.cells.some((c,j)=>c?.series!==SERIES[j]||c.quarter!==r.quarter||c.label!==contractLabel(c.series,c.quarter))))throw Error('계약 범위 좌표 오류');
 const cells=rows.flatMap(r=>r.cells),reported=cells.filter(c=>Number.isFinite(c.lower)&&Number.isFinite(c.upper)&&c.publicationKind==='reported-range'&&c.forecast===false),forecasts=cells.filter(c=>Number.isFinite(c.lower)&&Number.isFinite(c.upper)&&c.publicationKind==='forecast-range'&&c.forecast===true);
 const missing=cells.filter(c=>!unavailable(c.series,c.quarter)&&c.lower===null&&c.upper===null),structural=cells.filter(c=>unavailable(c.series,c.quarter)&&c.lower===null&&c.upper===null);
 if(structural.length!==1||reported.length+forecasts.length+missing.length!==11)throw Error('계약 범위 분류 오류');
 return {expected:11,connected:reported.length+forecasts.length,reported:reported.length,forecast:forecasts.length,missing:missing.length,unannounced:structural.length};
}
export function contractCoverageLabel(coverage){
 return '원표 범위 연결 '+coverage.connected+'/'+coverage.expected+'칸 (보고 관측 '+coverage.reported+' · 전망 '+coverage.forecast+') · 미확보 '+coverage.missing+' · 설계상 미공표 '+coverage.unannounced+'칸 별도';
}

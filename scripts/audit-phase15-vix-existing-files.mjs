// Offline personal-research check of two user-held VIX CSV files, without
// copying raw data into the repository or outputting price observations.
// This does NOT enable a web route, collection, archive write, or acceptance.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {byId,PERIODS} from '../src/market/phase15-registry.mjs';
import {periodView,validDay} from '../src/market/phase15-model.mjs';

const sources={
 cboe:{header:'DATE,OPEN,HIGH,LOW,CLOSE',columns:5},
 fred:{header:'observation_date,VIXCLS',columns:2}
};
const number=s=>{
 if(!/^\d+(?:\.\d+)?$/.test(s)||!Number.isFinite(Number(s))||Number(s)<=0)throw Error('비수치 또는 양수가 아닌 지수값');
 return Number(s);
};
function parse(text,type,asOf){
 const spec=sources[type],lines=text.replace(/^\uFEFF/,'').split(/\r?\n/);
 if(lines.at(-1)==='')lines.pop();
 if(lines.shift()!==spec.header||lines.length===0)throw Error('VIX 보관 파일 헤더 또는 행 확인 실패');
 const rows=new Map();let previous=null,missing=0,ohlcRangeExceptions=0;
 for(const line of lines){
  const cols=line.split(',');if(cols.length!==spec.columns)throw Error('VIX 보관 파일 열 수 오류');
  let date=cols[0];
  if(type==='cboe'){
   const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
   if(!m)throw Error('미국 날짜 표기 확인 실패');date=m[3]+'-'+m[1]+'-'+m[2];
  }
  if(!validDay(date)||date>asOf||previous&&date<=previous)throw Error('관측 날짜 중복·역행·미래 관측 오류');
  previous=date;
  if(type==='fred'&&(cols[1]===''||cols[1]==='.')){rows.set(date,null);missing++;continue;}
  const close=number(cols[spec.columns-1]);
  if(type==='cboe'){
   const [open,high,low]=cols.slice(1,4).map(number);
   if(high<Math.max(open,close,low)||low>Math.min(open,close,high))ohlcRangeExceptions++;
  }
  if([0,6].includes(new Date(date+'T00:00:00Z').getUTCDay()))throw Error('주말 종가 관측 검토 필요');
  rows.set(date,close);
 }
 return {rows,missing,ohlcRangeExceptions};
}
const extent=rows=>({records:rows.size,observed:[...rows.values()].filter(v=>v!==null).length,first:[...rows.keys()][0],last:[...rows.keys()].at(-1)});
export function auditExistingVixFiles(cboeCsv,fredCsv,asOf){
 if(!validDay(asOf))throw Error('오프라인 검토 기준일 오류');
 const cboe=parse(cboeCsv,'cboe',asOf),fred=parse(fredCsv,'fred',asOf);
 const union=[...new Set([...cboe.rows.keys(),...fred.rows.keys()])].sort();
 const joint=[],onlyCboe=[],onlyFred=[],different=[];let matched=0;
 for(const date of union){
  const a=cboe.rows.get(date),b=fred.rows.get(date);
  if(a!=null&&b!=null){joint.push(date);if(a===b)matched++;else different.push(date);}
  else if(a!=null)onlyCboe.push(date);
  else if(b!=null)onlyFred.push(date);
 }
 const first=joint[0]??null,last=joint.at(-1)??null;
 const gaps=new Set([...onlyCboe,...onlyFred,...different].filter(d=>first&&d>=first&&d<=last));
 // Do not bridge an unmatched or conflicting observed date; shared missing dates
 // are not manufactured into prices. Use only matched close, never OHLC or FRED fill.
 let interrupted=false;const common=[];
 for(const date of union){
  if(gaps.has(date)){interrupted=true;continue;}
  if(cboe.rows.get(date)==null||fred.rows.get(date)==null)continue;
  common.push({date,value:cboe.rows.get(date),breakBefore:interrupted&&common.length>0});interrupted=false;
 }
 const periods={};
 for(const {id} of PERIODS){
  const v=last&&common.at(-1)?.date===last?periodView(byId.get('vix'),common,id):null;
  periods[id]={available:!!v?.change&&v.change.unit==='pt',baseline:v?.baseline??null,asOf:v?.latest?.date??null,points:v?.points.length??0,unit:v?.change?.unit??null,status:v?.status??'공통 최종 관측 검증 불가'};
 }
 return {scope:'offline-personal-file-audit-only',reviewOn:asOf,cboeFormat:{...extent(cboe.rows),ohlcRangeExceptions:cboe.ohlcRangeExceptions},fredFormat:{...extent(fred.rows),missing:fred.missing},overlap:{first,last,dates:joint.length,matchingCloses:matched,differentCloses:different.length,cboeOnly:onlyCboe.length,fredOnly:onlyFred.length,interiorUnmatched:gaps.size},periods,webConnected:false,collectionPerformed:false,acceptance:false};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [cboePath,fredPath,asOf]=process.argv.slice(2);
 if(!cboePath||!fredPath||!asOf)throw Error('Usage: node scripts/audit-phase15-vix-existing-files.mjs CBOE_FORMAT_CSV FRED_FORMAT_CSV YYYY-MM-DD');
 console.log(JSON.stringify(auditExistingVixFiles(await readFile(cboePath,'utf8'),await readFile(fredPath,'utf8'),asOf),null,2));
}

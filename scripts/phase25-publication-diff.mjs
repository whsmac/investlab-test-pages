// Compare two already downloaded public snapshots. No fetch or account reads.
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {validDay} from '../src/market/phase15-model.mjs';

const tables={
 'market-index-benchmarks':'observations','market-trends-public-review':'observations',
 'portfolio-public-history':'rows','recent-usdkrw-history':'rows',
 'portfolio-etf-quotes':'quotes','yahoo-public-review':'observations'
};

function index(data,field){
 const rows=new Map();
 if(!Array.isArray(data[field])||!data[field].length)throw Error('게시 관측 자료 누락');
 for(const row of data[field]){
  const day=row.trading_date??row.date;
  const key=row.ticker+'@'+day;
  if(!validDay(day)||typeof row.ticker!=='string'||!row.ticker.trim()||rows.has(key))
   throw Error('게시 종목·일자 누락 또는 중복 '+key);
  rows.set(key,row);
 }
 return rows;
}

export function compareTable(before,after,field){
 const previous=index(before,field),current=index(after,field);
 const metadata=[...new Set([...Object.keys(before),...Object.keys(after)])]
  .filter(key=>key!==field&&!isDeepStrictEqual(before[key],after[key]));
 const changes=[];
 for(const key of new Set([...previous.keys(),...current.keys()])){
  const a=previous.get(key),b=current.get(key);
  if(isDeepStrictEqual(a,b))continue;
  const date=(b??a).trading_date??(b??a).date;
  changes.push({ticker:(b??a).ticker,date,status:!a?'added':!b?'removed':'revised',
   fields:[...new Set([...Object.keys(a??{}),...Object.keys(b??{})])].filter(k=>!isDeepStrictEqual(a?.[k],b?.[k])),
   previous:a?.close_price??a?.close,current:b?.close_price??b?.close});
 }
 return {previousRows:previous.size,currentRows:current.size,metadata,changes};
}

export async function comparePublished(previous,current){
 const result={};
 for(const [name,field] of Object.entries(tables)){
  const file=name+'.json';
  const [a,b]=await Promise.all([previous,current].map(dir=>readFile(join(dir,file))));
  result[file]={identical:a.equals(b),...compareTable(JSON.parse(a),JSON.parse(b),field)};
 }
 return result;
}

// Schedule-only use can change without changing the direct input flag.
export function compareIndicators(previous,current){
 const indexById=rows=>{
  const map=new Map();
  for(const row of rows){
   if(typeof row.id!=='string'||!row.id.trim()||map.has(row.id))
    throw Error('대조 지표 ID 누락 또는 중복');
   map.set(row.id,row);
  }
  return map;
 };
 const before=indexById(previous),after=indexById(current);
 const ids=[...new Set([...before.keys(),...after.keys()])];
 const changed=(...fields)=>ids.filter(id=>!before.has(id)||!after.has(id)||
  fields.some(field=>!isDeepStrictEqual(before.get(id)[field],after.get(id)[field])));
 return {
  matchedIndicators:ids.filter(id=>before.has(id)&&after.has(id)).length,
  changedObservations:changed('observation'),changedComparisons:changed('comparison'),
  changedConnections:changed('connection'),
  changedReferences:changed('reference'),changedInputRoles:changed('used','role'),
  changedSchedules:changed('window','sessions'),changedReasons:changed('reason'),
  comparisonHolds:current.filter(d=>d.comparison?.hold).map(d=>d.id)
 };
}

// Classify revisions against each edition's own cutoff. A change elsewhere
// in history can still affect the case search even if the latest pair agrees.
export function revisionBasis(files,{asOf,definitions}){
 if(!validDay(asOf))throw Error('게시값 대조 기준일 누락');
 const inputs=definitions.filter(d=>d.used&&d.observation?.publishedPair);
 const result={afterCutoff:0,currentPair:0,otherHistory:0,rows:[]};
 for(const [file,table] of Object.entries(files)){
  for(const {date,ticker,status} of table.changes){
   if(!validDay(date))throw Error('게시값 변경일 오류');
   const match=inputs.find(({observation:{publishedPair:p}})=>p.file===file&&p.ticker===ticker);
   const o=match?.observation;
   const side=o?.date===date?'current':o?.previousDate===date?'prior':null;
   if(side&&date>asOf)throw Error(match.id+' 기준일 이후 직접 입력');
   const scope=date>asOf?'afterCutoff':side?'currentPair':'otherHistory';
   result[scope]++;
   result.rows.push({file,ticker,date,status,scope,id:match?.id??null,side});
  }
 }
 return result;
}

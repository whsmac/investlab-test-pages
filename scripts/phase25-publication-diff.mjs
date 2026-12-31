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

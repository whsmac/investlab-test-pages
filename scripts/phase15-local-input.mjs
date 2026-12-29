// Shared bounded local JSON reader for preflight and scheduled execution.
import {open,lstat} from 'node:fs/promises';
import {constants} from 'node:fs';
export const LARGE_COLLECTOR_INPUT=64*1024*1024;
export async function readCollectorText(path,limit=2*1024*1024,{privateFile=false}={}){
 const before=privateFile?await lstat(path):null;
 if(before&&(!before.isFile()||before.isSymbolicLink()))throw Error('invalid-input');
 const handle=await open(path,constants.O_RDONLY|constants.O_NONBLOCK|(privateFile?(constants.O_NOFOLLOW??0):0));
 try{
  const stat=await handle.stat();
  if(before&&(before.dev!==stat.dev||before.ino!==stat.ino))throw Error('changed-input');
  if(!stat.isFile()||stat.size<1||stat.size>limit||privateFile&&((stat.mode&0o077)!==0||(typeof process.getuid==='function'&&stat.uid!==process.getuid())))throw Error('invalid-input');
  const bytes=Buffer.alloc(stat.size+1);let offset=0;
  while(offset<bytes.length){const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}
  if(offset!==stat.size)throw Error('changed-input');
  return new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,offset));
 }finally{await handle.close();}
}

export async function readCollectorJson(path,limit=2*1024*1024,options={}){return JSON.parse(await readCollectorText(path,limit,options));}

export const needsBenchmarkInput=reuse=>['yvix','comp','sox','djia','trader','giwcomp','giwsox','btc','sentiment'].some(k=>!reuse.includes(k));

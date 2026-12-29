// Publish complete review-only candidates without overwriting an existing one.
// A crash before publication leaves no partial file at the public candidate name.
import {mkdtemp,writeFile,link,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
const names=new Set(['cdx','daily','yvix','cdx-note','finra','memory-spot','fng-source']);
export async function writePrivatePendingCandidate(dir,feed,payload){
 if(!names.has(feed)||payload===null||typeof payload!=='object')throw Error('invalid-private-pending-candidate');
 return writePrivateArtifactOnce(dir,feed+'-pending.json',JSON.stringify(payload));
}
// Caller supplies a fixed basename, not a path. The original stays intact.
export async function writePrivateArtifactOnce(dir,name,content){
 await assertPrivateRunDir(dir);
 if(typeof name!=='string'||!/^[-a-z0-9]+\.json$/.test(name)||typeof content!=='string')throw Error('invalid-private-artifact');
 const tmp=await mkdtemp(join(dir,'.pending-stage-'));
 try{
  const path=join(tmp,name);
  await writeFile(path,content,{mode:0o600,flag:'wx'});
  // Atomic no-replace publication, including when the destination is a symlink.
  await link(path,join(dir,name));
 }finally{await rm(tmp,{recursive:true,force:true});}
}

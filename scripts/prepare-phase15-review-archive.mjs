// Explicit offline inspection / extraction. Never executes SQL, calls an
// account, scans folders or updates a pointer, journal or formal decision.
import {mkdtemp,rm,writeFile,realpath} from 'node:fs/promises';
import {join,isAbsolute,relative,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readPendingArchiveRecords} from './phase15-pending-archive.mjs';
const check=x=>{if(!x)throw Error('invalid-review-archive-selection');};
const meta={stored:false,executed:false,formalOutcome:null};
export async function listReviewArchive(dir){
 const records=await readPendingArchiveRecords(dir);
 return {status:records===null?'archive-not-retained':'archive-ready',count:records?.length??0,records:(records??[]).map((r,index)=>({index,feed:r.feed,bytes:Buffer.byteLength(r.body)})),...meta};
}
export async function extractReviewArchive(dir,index,outputParent,{checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 check(Number.isSafeInteger(index)&&index>=0&&isAbsolute(outputParent));
 await assertPrivateRunDir(outputParent);
 const parent=await realpath(outputParent),root=await realpath(checkout),rel=relative(root,parent);
 check(rel&&(rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel)));
 const rows=await readPendingArchiveRecords(dir);check(rows&&index<rows.length);
 const record=rows[index],target=await mkdtemp(join(parent,'p15-review-extract-'));
 try{
  const name=record.feed+'-pending.json';
  await writeFile(join(target,name),record.body,{flag:'wx',mode:0o600});
  return {status:'review-candidate-extracted',index,feed:record.feed,bytes:Buffer.byteLength(record.body),directory:target,name,...meta};
 }catch(e){await rm(target,{recursive:true,force:true}).catch(()=>{});throw e;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [action,dir,index,parent,...rest]=process.argv.slice(2);
  check(!rest.length&&typeof dir==='string'&&isAbsolute(dir));
  let result;
  if(action==='list'){check(index===undefined&&parent===undefined);result=await listReviewArchive(dir);}
  else if(action==='extract'){check(typeof index==='string'&&/^(0|[1-9][0-9]{0,3})$/.test(index)&&typeof parent==='string');result=await extractReviewArchive(dir,Number(index),parent);}
  else throw Error('invalid-review-archive-selection');
  console.log(JSON.stringify(result,null,2));
 }catch{console.error('검토 후보 보관본 또는 명시 선택 확인 필요 · 원본은 변경하지 않음');process.exitCode=1;}
}

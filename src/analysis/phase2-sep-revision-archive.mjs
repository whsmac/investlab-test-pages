// 23-166: separate, typed research archive lane for the approved official SEP source.
// Uses the existing append-only row contract, not an event notebook or user prediction.
import {OFFICIAL_SEP_DATA} from './phase2-official-sep-data.mjs';
import {officialSepTable1} from './phase2-official-sep-table1.mjs';
import {revisionArchiveBodyText} from './phase2-event-revision-archive.mjs';
export const SEP_ARCHIVE_ID='official-sep-table1';
const researchId='official-fomc-sep-table1';
const requireMatch=ok=>{if(!ok)throw Error('보관 SEP 원문 계보·판본·해시 불일치');};
async function sha(text){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
}
export async function approvedSepArchiveRows(){
 // Validate the original snapshots and cross-release prior cells before building the chain.
 officialSepTable1('9999-12-31T23:59:59Z');
 const {releases,...meta}=OFFICIAL_SEP_DATA;
 const idHash=await sha(JSON.stringify(researchId));
 let previousHash=null;
 const rows=[];
 for(const [i,release] of releases.entries()){
  const row={ordinal:i+1,number:'23-166',previousHash,
   entry:{researchId,version:i+1,kind:'official-sep-table1',sourceDocumentKey:'sep_table1_'+release.releaseDate.replaceAll('-',''),payload:{...meta,release}}};
  const hash=await sha(revisionArchiveBodyText(row));
  rows.push({...row,key:'evrev_'+idHash+'_v'+(i+1),hash});
  previousHash=hash;
 }
 return rows;
}
export async function restoreApprovedSepArchive(rows,{owner,asOf}){
 // Compare to the independent preserved-source checkpoint, detecting even valid suffix truncation.
 const expected=await approvedSepArchiveRows();
 requireMatch(typeof owner==='string'&&owner.length>0&&Array.isArray(rows)&&rows.length===expected.length);
 for(const [i,r] of rows.entries()){
  const e=expected[i];
  requireMatch(r?.user_id===owner&&r.archive_id===SEP_ARCHIVE_ID&&r.ordinal===e.ordinal&&
   r.row_key===e.key&&r.previous_hash===e.previousHash&&r.row_hash===e.hash&&
   r.body_text===revisionArchiveBodyText(e));
 }
 // The exact observed database rows equal the original snapshots; display only the cutoff scope.
 return {storedCount:expected.length,headHash:expected.at(-1).hash,
  releases:officialSepTable1(asOf),sourceMatches:true,modelEligible:false,firstAvailableVerified:false};
}

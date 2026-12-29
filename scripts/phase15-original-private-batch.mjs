// Decode a private append only when its exact generated SQL contract agrees.
import {batchId} from './phase15-account-proof.mjs';
import {LARGE_COLLECTOR_INPUT} from './phase15-local-input.mjs';
const check=x=>{if(!x)throw Error('invalid-batch-recovery-evidence');};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function decodeOriginalPrivateBatch(sql,sqlFor){
 check(typeof sql==='string'&&Buffer.byteLength(sql)<=LARGE_COLLECTOR_INPUT);
 const matches=[...sql.matchAll(/convert_from\(decode\('([A-Za-z0-9+/=]+)','base64'\),'UTF8'\)::jsonb/g)];
 check(matches.length===1);
 const encoded=matches[0][1],buf=Buffer.from(encoded,'base64');
 check(buf.length>0&&buf.toString('base64')===encoded);
 const docs=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buf));
 check(Array.isArray(docs)&&docs.length>=1&&docs.length<=50&&docs.every(d=>exact(d,['document_key','payload'])));
 // Regenerate from the same private payload. Reject arbitrary SQL or a
 // modified owner guard. The old append contract remains unchanged.
 const pair=sqlFor(docs);
 check(sql===pair.append||sql===pair.append+'\n'||sql===pair.append+'\r\n');
 return {docs,pair,tag:batchId(docs)};
}

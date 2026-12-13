// Authorized local descriptive use only; personal use alone does not authorize software/AI development.
// No server write or publishing. Preserve original CSV separately.
import {readFile,writeFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {parseCoreFredCsv} from '../src/analysis/phase2-source-collection.mjs';
export async function importLocalCoreFred({indicatorId,input,output,collectedAt,rightsConfirmed}){
 if(rightsConfirmed!==true||!input||!output||input===output)throw Error('source/purpose rights and distinct input/output required');
 if((await stat(input)).size>4000000)throw Error('CSV size limit');
 const bytes=await readFile(input);
 if(bytes.length>4000000)throw Error('CSV size limit');
 const raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 const packet=parseCoreFredCsv(raw,indicatorId,{collectedAt,evidenceRef:'sha256:'+createHash('sha256').update(bytes).digest('hex')});
 await writeFile(output,JSON.stringify({format:'INVESTLAB_CORE_FRED_SNAPSHOT_V1',...packet},null,2),{flag:'wx',mode:0o600});
 return {indicatorId,usableCount:packet.usableCount,missing:packet.missing,first:packet.firstObservationDate,last:packet.lastObservationDate,modelEligible:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [indicatorId,input,output,collectedAt,confirmation,...extra]=process.argv.slice(2);
 if(extra.length||confirmation!=='--confirm-source-and-purpose-rights')throw Error('usage: node scripts/import-phase2-core-fred-csv.mjs I01 input.csv output.json collectedAt --confirm-source-and-purpose-rights');
 const summary=await importLocalCoreFred({indicatorId,input,output,collectedAt,rightsConfirmed:true});console.log(JSON.stringify(summary));
}

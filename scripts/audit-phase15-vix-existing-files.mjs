// Offline personal-research check of two user-held VIX CSV files, without
// copying raw data into the repository or outputting price observations.
// This does NOT enable a web route, collection, archive write, or acceptance.
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {projectExistingVixFiles} from '../src/market/phase15-vix-local-files.mjs';
export function auditExistingVixFiles(cboeCsv,fredCsv,asOf){return projectExistingVixFiles(cboeCsv,fredCsv,asOf).audit;}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const [cboePath,fredPath,asOf]=process.argv.slice(2);
 if(!cboePath||!fredPath||!asOf)throw Error('Usage: node scripts/audit-phase15-vix-existing-files.mjs CBOE_FORMAT_CSV FRED_FORMAT_CSV YYYY-MM-DD');
 console.log(JSON.stringify(auditExistingVixFiles(await readFile(cboePath,'utf8'),await readFile(fredPath,'utf8'),asOf),null,2));
}

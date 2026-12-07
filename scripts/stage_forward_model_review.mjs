import {readFile,writeFile,readdir} from 'node:fs/promises';
import {buildForwardReview} from './forward-model-review.mjs';
const [archive,output,...additionalAllowed]=process.argv.slice(2);
async function load(folder){const out={};let files=[];try{files=await readdir(folder);}catch(e){if(e.code!=='ENOENT')throw e;}
 for(const f of files){if(!/^\d{4}-\d{2}-\d{2}\.json$/.test(f))throw Error('unexpected archive entry');out[f.slice(0,10)]=JSON.parse(await readFile(folder+'/'+f,'utf8'));}return out;}
const records=await load(archive+'/records'),outcomes=await load(archive+'/outcomes');
if(!Object.keys(records).length)throw Error('no records');
const result=buildForwardReview(records,outcomes,{additionalAllowed});
await writeFile(output,JSON.stringify(result,null,2)+'\n');
console.log('FORWARD_REVIEW',result.latestSession,result.recordCount,JSON.stringify(Object.fromEntries(Object.entries(result.series).map(([k,s])=>[k,s.n]))));

import {projectIndexForwardHistory} from './project_index_forward_history.mjs';
import {readFile,writeFile,readdir,lstat} from 'node:fs/promises';
import path from 'node:path';
import {summarizeIndexForward} from './index-forward-protocol.mjs';
import {validDay,validateIndexForwardSummary} from '../src/analysis/index-forward-summary.mjs';
const [archive,output,...pins]=process.argv.slice(2);
if(!pins.length||pins.some(p=>!/^[a-f0-9]{40}$/.test(p)))throw Error('required reviewed code pin');
const root=path.join(archive,'index-forward-v1'),records={},outcomes={};
async function load(folder,re,dest,format){const dir=path.join(root,folder);let files;try{files=await readdir(dir);}catch(e){if(folder==='outcomes'&&e.code==='ENOENT')return;throw e;}for(const f of files){if(!re.test(f))throw Error('unexpected archive file');const p=path.join(dir,f),st=await lstat(p);if(!st.isFile()||st.size>500000)throw Error('unsafe archive entry');const v=JSON.parse(await readFile(p,'utf8'));if(v.format!==format||v.notificationsEnabled!==false||!pins.includes(v.modelCommit)||!validDay(v.session)||!f.startsWith(v.session))throw Error('archive provenance mismatch');dest[f.slice(0,-5)]=v;}}
await load('records',/^\d{4}-\d{2}-\d{2}\.json$/,records,'INVESTLAB_INDEX_FORWARD_V1');
await load('outcomes',/^\d{4}-\d{2}-\d{2}-(5|10|20)\.json$/,outcomes,'INVESTLAB_INDEX_FORWARD_OUTCOME_V1');
for(const [key,o] of Object.entries(outcomes))if(key!==o.session+'-'+o.horizon||records[o.session]?.modelCommit!==o.modelCommit)throw Error('outcome without original');
const summary=validateIndexForwardSummary(summarizeIndexForward(records,outcomes));await writeFile(output,JSON.stringify(summary)+'\n');console.log('PUBLIC_INDEX_FORWARD',summary.recordCount,summary.latestSession);

const history=projectIndexForwardHistory(records,outcomes);await writeFile(path.join(path.dirname(output),'index-forward-history.json'),JSON.stringify(history)+'\n');

import {readFile,readdir,lstat,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {buildOperations,validateAttempt} from '../src/analysis/index-operations.mjs';
const [archive,chartFile,output,...pins]=process.argv.slice(2);if(!pins.length||pins.some(p=>!/^[a-f0-9]{40}$/.test(p)))throw Error('required model pin');
const read=async p=>JSON.parse(await readFile(p,'utf8'));
async function load(dir,re,optional,limit){let files;try{files=await readdir(dir);}catch(e){if(optional&&e.code==='ENOENT')return {};throw e;}const result={};for(const f of files){if(!re.test(f))throw Error('invalid filename');const p=path.join(dir,f),st=await lstat(p);if(!st.isFile()||st.size>limit)throw Error('invalid file');result[f.slice(0,-5)]=await read(p);}return result;}
const records=await load(path.join(archive,'index-forward-v1','records'),/^\d{4}-\d{2}-\d{2}\.json$/,false,500000),outcomes=await load(path.join(archive,'index-forward-v1','outcomes'),/^\d{4}-\d{2}-\d{2}-(5|10|20)\.json$/,true,500000),attempts=await load(path.join(archive,'index-operations-v1'),/^\d+-\d+\.json$/,true,10000);
for(const [k,v] of Object.entries(records))if(v.format!=='INVESTLAB_INDEX_FORWARD_V1'||v.session!==k||v.notificationsEnabled!==false||!pins.includes(v.modelCommit))throw Error('invalid record');
for(const [k,v] of Object.entries(outcomes))if(v.format!=='INVESTLAB_INDEX_FORWARD_OUTCOME_V1'||k!==v.session+'-'+v.horizon||records[v.session]?.modelCommit!==v.modelCommit||v.notificationsEnabled!==false)throw Error('invalid outcome');
for(const [k,v] of Object.entries(attempts)){validateAttempt(v);if(k!==v.runId+'-'+v.attempt)throw Error('attempt identity');}
const d=buildOperations({records,outcomes,attempts:Object.values(attempts),chart:validateResearchDataset(await read(chartFile)),snapshotAt:new Date().toISOString()});
await writeFile(output,JSON.stringify(d)+'\n');console.log('PUBLIC_INDEX_OPERATIONS',d.coverage,d.missingTotal,d.latestAttempt?.runId??'no telemetry');

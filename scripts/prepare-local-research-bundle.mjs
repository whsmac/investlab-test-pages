// Native authorized index/daily files + prepared local M2 JSON -> one local bundle.
import {readFile,writeFile,stat} from 'node:fs/promises';
import {prepareWaveInput} from './prepare-local-wave-input.mjs';
import {prepareDailyEnvironment} from './prepare-local-daily-environment.mjs';
import {readResearchBundle,BUNDLE_FORMAT,MAX_BUNDLE_BYTES} from '../src/analysis/local-research-bundle.mjs';
const [ticker,price,yieldPath,vix,calendarPath,m2Path,asOf,regime,output,confirm,sourceFlag]=process.argv.slice(2);
if(!output||confirm!=='--confirm-local-research'||![undefined,'--treasury-yield'].includes(sourceFlag))throw Error('usage: prepare-local-research-bundle.mjs NDX|SPX price DGS10.csv VIXCLS.csv calendar.json m2.json asOf pre_break|post_break output.json --confirm-local-research [--treasury-yield]');
async function bounded(path){const s=await stat(path);if(!s.isFile()||s.size>4_000_000)throw Error('file scope');return readFile(path,'utf8');}
const calendar=JSON.parse(await bounded(calendarPath)),opts={localResearchConfirmed:true};
const packet=prepareWaveInput(await bounded(price),ticker,calendar,asOf,opts);
const daily=prepareDailyEnvironment(await bounded(yieldPath),await bounded(vix),calendar,asOf,{...opts,yieldSource:sourceFlag==='--treasury-yield'?'treasury':'fred'});
const m2=JSON.parse(await bounded(m2Path));
const b={format:BUNDLE_FORMAT,packet,daily,m2,regime};
readResearchBundle(b,{consent:true});
const raw=JSON.stringify(b);if(Buffer.byteLength(raw)>MAX_BUNDLE_BYTES)throw Error('bundle size');
await writeFile(output,raw,{flag:'wx',mode:0o600});
console.log('Local research bundle written; no verified rights/availability or upload.');

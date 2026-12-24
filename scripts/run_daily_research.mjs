import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {runDailyArchive} from './daily-research-store.mjs';
const [historyFile,baselineFile,archiveDir,modelCommit,runId]=process.argv.slice(2);
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const result=await runDailyArchive(path.resolve(archiveDir),await read(historyFile),await read(baselineFile),
 {modelCommit,runId:Number(runId),recordedAt:new Date().toISOString()});
console.log(JSON.stringify({session:result.monitoring.latestSession,records:result.monitoring.recordCount,appended:result.appended,byTicker:result.monitoring.byTicker,notificationsEnabled:false}));

// Offline worker. Reads only the existing 1.5 public file. No account, network,
// messaging, deployment, or data acquisition. Run once or keep a local timer.
import {readFile,mkdir,writeFile,link,unlink} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {validateMarketBenchmarkReport} from '../src/market/market-index-validation.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {report} from '../src/phase25/library.mjs';

const day=86400000;
const iso=d=>new Date(d).toISOString().slice(0,10);
export function periods(now){
 // Proposed KST schedule. Tuesday morning and the 3rd allow a publication delay.
 const local=new Date(+now+9*3600000);
 const midnight=Date.parse(iso(local));
 const monday=midnight-((local.getUTCDay()+6)%7)*day;
 const month=Date.UTC(local.getUTCFullYear(),local.getUTCMonth(),1);
 const previousMonth=Date.UTC(local.getUTCFullYear(),local.getUTCMonth()-1,1);
 const plans=[['weekly',monday-7*day,monday,1],['monthly',previousMonth,month,2]];
 return plans.filter(([, ,end,delay])=>+local>=end+day*delay+9*3600000)
  .map(([kind,start,end])=>({kind,from:iso(start),until:iso(end)}));
}
export async function runDue(dataDir,outDir,now=new Date()){
 const due=periods(now);
 if(!due.length)return [];
 const payload=JSON.parse(await readFile(join(dataDir,'market-index-benchmarks.json'),'utf8'));
 if(!validDay(payload.generated_on)||payload.generated_on>iso(now))throw Error('게시 생성일 오류');
 const series=validateMarketBenchmarkReport(payload,{today:now});
 const results=[];
 for(const {kind,from,until} of due){
  const indices=new Map();
  for(const [symbol,rows] of series){
   const history=rows.filter(r=>r.date<until);
   const period=history.filter(r=>r.date>=from);
   const base=history.filter(r=>r.date<from).at(-1);
   const complete=rows.at(-1).date>=until&&base&&period.length&&
    Date.parse(from)-Date.parse(base.date)<=7*day&&
    Date.parse(until)-Date.parse(period.at(-1).date)<=5*day&&
    period.every((r,i)=>Date.parse(r.date)-Date.parse((period[i-1]||base).date)<=7*day);
   if(complete)indices.set(symbol,history);
  }
  const name=kind+'-'+from+'.txt';
  if(indices.size!==2||indices.get('NDX').at(-1).date!==indices.get('SPX').at(-1).date){
   results.push({name,status:'waiting'});continue;
  }
  const text=report({indices},[],kind==='monthly')+'\n1.5 게시 파일 생성일 '+payload.generated_on+' · 자동 작성 초안 · 미발송\n';
  await mkdir(outDir,{recursive:true,mode:0o700});
  const temp=join(outDir,'.'+randomUUID());
  await writeFile(temp,text,{flag:'wx',mode:0o600});
  try{
   // Atomic no-overwrite publication, including concurrent timer invocations.
   await link(temp,join(outDir,name));
   results.push({name,status:'created'});
  }catch(e){
   if(e.code!=='EEXIST')throw e;
   results.push({name,status:'exists'});
  }finally{await unlink(temp);}
 }
 return results;
}
export function schedule(task,interval=3600000){
 let busy=false;
 async function tick(){
  if(busy)return;
  busy=true;
  try{await task();}catch(e){console.error('레포트 재시도 대기',e.code||e.message);}
  finally{busy=false;}
 }
 const timer=setInterval(tick,interval);
 void tick();
 return ()=>clearInterval(timer);
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [, ,dataDir,outDir,flag]=process.argv;
 if(!dataDir||!outDir||(flag&&flag!=='--watch'))throw Error('사용법: node scripts/phase25-report-schedule.mjs DATA_DIR OUTPUT_DIR [--watch]');
 const task=async()=>console.log(await runDue(dataDir,outDir));
 if(flag==='--watch')schedule(task);else await task();
}

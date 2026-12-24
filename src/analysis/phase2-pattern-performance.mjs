// Local, retrospective comparison only. Never substitute later search results.
import {validatePatternArchive,comparePatternSnapshots,changedPath} from './phase2-pattern-tracking.mjs';

export const MAX_PATTERN_REVIEWS=30;
export const MAX_REVIEW_BYTES=12000000;
const requireValue=(condition,message)=>{if(!condition)throw Error(message);};

// Compare only fields of the supplied local archive, never a refreshed series.
function checkFrozenSummary(b){
 if(!b.summaryPath)return;
 const valid=x=>Number.isFinite(x)&&x>=-100;
 const same=(x,y)=>valid(x)&&valid(y)&&Math.abs(x-y)<=1e-7;
 for(const m of b.cases){
  requireValue(m.futurePathPct.every(valid)&&same(m.forwardReturnPct,m.futurePathPct.at(-1)),
   b.queryEnd+' · 과거 사례의 후속 경로와 종료 수익률 확인 필요');
 }
 for(let i=1;i<b.summaryPath.length;i++){
  const values=b.cases.map(m=>m.futurePathPct[i-1]).sort((a,b)=>a-b);
  const summary=b.summaryPath[i];
  for(const [key,p] of [['p10',0.1],['median',0.5],['p90',0.9]]){
   const at=(values.length-1)*p,lo=Math.floor(at);
   const expected=values[lo]+(values[Math.ceil(at)]-values[lo])*(at-lo);
   requireValue(same(summary[key],expected),b.queryEnd+' · '+i+'번째 관측의 최초 요약과 사례별 경로 불일치');
  }
 }
}

// A user may save the same frozen study repeatedly while following its path.
// Accept only a strict append-only chain of already validated local archives.
// Never union divergent histories, rewrite prior observations, or count versions
// as separate performance samples. JSON property order is not record identity.
const stable=x=>JSON.stringify(x,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)
 ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const historyKeys=['checkpoints','fixedHistory','episodeHistory','replayHistory'];
const history=(archive,key)=>archive[key]??[];
const entryCount=archive=>historyKeys.reduce((n,key)=>n+history(archive,key).length,0);
function selectStudyChains(archives){
 const groups=new Map();
 for(const item of archives){
  const key=item.baseline.queryEnd;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(item);
 }
 return [...groups.values()].map(group=>{
  group.sort((a,b)=>entryCount(a)-entryCount(b));
  for(let i=1;i<group.length;i++){
   const older=group[i-1],newer=group[i];
   const strict=entryCount(older)<entryCount(newer);
   requireValue(strict&&stable(older.baseline)===stable(newer.baseline)&&historyKeys.every(key=>{
    const old=history(older,key),next=history(newer,key);
    return old.length<=next.length&&stable(old)===stable(next.slice(0,old.length));
   }),'같은 연구 기준일 · 최초 연구 또는 이전 이력이 다른 파일, 중복 파일은 함께 평가할 수 없습니다.');
  }
  return {archive:group.at(-1),versions:group.length};
 }).sort((a,b)=>a.archive.baseline.queryEnd.localeCompare(b.archive.baseline.queryEnd));
}

export function reviewSavedPatterns(packets,{consent=false,through}={}){
 requireValue(consent===true&&Array.isArray(packets)&&packets.length&&packets.length<=MAX_PATTERN_REVIEWS,'개인 연구기록 1~30개와 이용 확인 필요');
 requireValue(typeof through==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(through)&&Number.isFinite(Date.parse(through))&&new Date(through).toISOString().slice(0,10)===through,'조회 종료일 확인 필요');
 const archives=selectStudyChains(packets.map(validatePatternArchive));
 // Check only endpoints actually selected for scoring. A later file with no
 // eligible outcome must not change the result at an earlier review cutoff.
 const rows=[],conflicts=[],byCase=new Map();
 let previous=null,until='',mae=0,flat=0,n=0,matched=0;
 for(const {archive:{baseline:b,episodeHistory=[]},versions} of archives){
  requireValue(b.queryEnd<=through,'조회 종료일 이후의 연구 기준일이 있습니다.');
  if(previous)comparePatternSnapshots(previous,b);
  checkFrozenSummary(b);
  previous=b;
  // A prefix saved later is not evidence at an earlier cutoff.
  const entry=episodeHistory.filter(x=>x.asOf<=through).at(-1);
  const row={anchor:b.queryEnd,start:b.queryStart,count:b.cases.length,archiveVersions:versions,asOf:entry?.asOf??null,
   trajectory:entry?.observations.map(({date,step,actual,median,p10,p90,position})=>({date,step,actual,median,p10,p90,position}))??[],
   observed:entry?.observations.length??0,through:entry?.observations.at(-1)?.date??null,score:null};
  rows.push(row);
  if(!row.count){row.status='none';continue;}
  if(row.count<3){row.status='few';continue;}
  if(!b.summaryPath){row.status='no-path';continue;}
  if(!entry){row.status='missing';continue;}
  if(entry.status!=='complete'){row.status=entry.status;continue;}
  if(row.anchor<until){row.status='overlap';continue;}
  for(const current of b.cases){
   const key=current.start+'|'+current.end;
   const prior=byCase.get(key)??[];
   for(const old of prior){
    const reason=changedPath(old.item,current);
    if(reason){
     conflicts.push({anchor:row.anchor,previous:old.anchor,start:current.start,end:current.end,reason});
     break;
    }
   }
   prior.push({anchor:row.anchor,item:current});
   byCase.set(key,prior);
  }
  const last=entry.observations.at(-1);
  const error=Math.abs(last.actual-last.median),flatError=Math.abs(last.actual);
  requireValue([error,flatError,mae+error,flat+flatError].every(Number.isFinite),'종료일 오차 계산 범위 초과');
  const direction=Math.sign(last.actual)===Math.sign(last.median);
  row.status='included';
  row.score={median:last.median,actual:last.actual,error,flatError,direction};
  until=last.date;n++;mae+=error;flat+=flatError;matched+=Number(direction);
 }
 const config=archives[0].archive.baseline.config;
 const comparable=n>0&&!conflicts.length;
 return {rows,config,conflicts,archiveFiles:packets.length,eligible:n,matched:conflicts.length?null:matched,mae:comparable?mae/n:null,flatMae:comparable?flat/n:null,
  comparison:!comparable?'unavailable':Math.abs(mae/n-flat/n)<=1e-9?'equal':mae<flat?'lower':'higher',
  modelEligible:false,firstAvailableVerified:false,alertEnabled:false,independentlyVerified:false};
}

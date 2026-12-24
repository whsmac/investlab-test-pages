// Local, retrospective comparison only. Never substitute later search results.
import {validatePatternArchive,comparePatternSnapshots} from './phase2-pattern-tracking.mjs';

export const MAX_PATTERN_REVIEWS=30;
export const MAX_REVIEW_BYTES=12000000;
const requireValue=(condition,message)=>{if(!condition)throw Error(message);};

export function reviewSavedPatterns(packets,{consent=false,through}={}){
 requireValue(consent===true&&Array.isArray(packets)&&packets.length&&packets.length<=MAX_PATTERN_REVIEWS,'개인 연구기록 1~30개와 이용 확인 필요');
 requireValue(typeof through==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(through)&&Number.isFinite(Date.parse(through))&&new Date(through).toISOString().slice(0,10)===through,'조회 종료일 확인 필요');
 const archives=packets.map(validatePatternArchive).sort((a,b)=>a.baseline.queryEnd.localeCompare(b.baseline.queryEnd));
 const rows=[];
 let previous=null,until='',mae=0,flat=0,n=0,matched=0;
 for(const {baseline:b,episodeHistory=[]} of archives){
  requireValue(b.queryEnd<=through,'조회 종료일 이후의 연구 기준일이 있습니다.');
  requireValue(previous?.queryEnd!==b.queryEnd,'같은 연구 기준일은 한 파일만 선택하세요.');
  if(previous)comparePatternSnapshots(previous,b);
  previous=b;
  // A prefix saved later is not evidence at an earlier cutoff.
  const entry=episodeHistory.filter(x=>x.asOf<=through).at(-1);
  const row={anchor:b.queryEnd,start:b.queryStart,count:b.cases.length,asOf:entry?.asOf??null,
   trajectory:entry?.observations.map(({date,step,actual,median,p10,p90,position})=>({date,step,actual,median,p10,p90,position}))??[],
   observed:entry?.observations.length??0,through:entry?.observations.at(-1)?.date??null,score:null};
  rows.push(row);
  if(!row.count){row.status='none';continue;}
  if(row.count<3){row.status='few';continue;}
  if(!b.summaryPath){row.status='no-path';continue;}
  if(!entry){row.status='missing';continue;}
  if(entry.status!=='complete'){row.status=entry.status;continue;}
  if(row.anchor<until){row.status='overlap';continue;}
  const last=entry.observations.at(-1);
  const error=Math.abs(last.actual-last.median),flatError=Math.abs(last.actual);
  requireValue([error,flatError,mae+error,flat+flatError].every(Number.isFinite),'종료일 오차 계산 범위 초과');
  const direction=Math.sign(last.actual)===Math.sign(last.median);
  row.status='included';
  row.score={median:last.median,actual:last.actual,error,flatError,direction};
  until=last.date;n++;mae+=error;flat+=flatError;matched+=Number(direction);
 }
 const config=archives[0].baseline.config;
 return {rows,config,eligible:n,matched,mae:n?mae/n:null,flatMae:n?flat/n:null,
  comparison:!n?'unavailable':Math.abs(mae/n-flat/n)<=1e-9?'equal':mae<flat?'lower':'higher',
  modelEligible:false,firstAvailableVerified:false,alertEnabled:false,independentlyVerified:false};
}

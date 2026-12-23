// Offline one-shot update for a supplied private archive. Never overwrite prior files.
import {readFileSync,statSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {prepareResearchView,validateResearchDataset} from '../src/analysis/pattern-research-view.mjs';
import {buildTechnicalFeatures,MA_PERIODS,REQUESTED_MA_PERIODS,RESEARCH_MA_PERIODS} from '../src/analysis/technical-patterns.mjs';
import {patternSearchFrom} from '../src/analysis/phase2-pattern-window.mjs';
import {validatePatternArchive,freezePatternSnapshot,PATTERN_ARCHIVE_MAX_BYTES} from '../src/analysis/phase2-pattern-tracking.mjs';
import {comparePatternInputs,replayPatternDates} from '../src/analysis/phase2-pattern-replay.mjs';

export async function advancePatternArchive(packet,previous,current){
 const archive=validatePatternArchive(packet);
 for(const input of [previous,current])validateResearchDataset(input,{maxRows:12000});
 const {baseline,checkpoints}=archive,c=baseline.config;
 const through=(checkpoints.at(-1)??baseline).queryEnd;
 const diff=comparePatternInputs(previous,current,c.ticker,through);
 if(diff.differences.length)throw Error('기존 기간의 시세 변경으로 추적 보류');
 const {rows,last}=current.series[c.ticker];
 if(last===through)return {archive,added:0};
 const features=buildTechnicalFeatures(rows,{includeVolume:c.priceBasis!=='index_close',maPeriods:RESEARCH_MA_PERIODS});
 const result=prepareResearchView(current,c.ticker,{asOf:last,queryEnd:last,features,window:c.window,horizon:c.horizon,
  method:c.method,displayCount:c.caseCount,searchFrom:patternSearchFrom(last,c.lookback),crashThresholdPct:c.threshold,
  maPeriods:c.maProfile==='requested'?REQUESTED_MA_PERIODS:MA_PERIODS});
 const updated=await replayPatternDates(current,archive,freezePatternSnapshot(result,c));
 return {archive:updated,added:updated.checkpoints.length-checkpoints.length};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const [packet,previous,current,destination]=process.argv.slice(2);
  if(!destination||process.argv.length!==6)throw Error('입력 이력, 이전 시세, 현재 시세, 새 이력 파일 경로가 필요합니다.');
  const read=(file,limit=5000000)=>{
   const info=statSync(file);
   if(!info.isFile()||info.size>limit)throw Error('파일 용량 또는 형식 오류');
   return JSON.parse(readFileSync(file,'utf8'));
  };
  const {archive,added}=await advancePatternArchive(read(packet,PATTERN_ARCHIVE_MAX_BYTES),read(previous),read(current));
  if(added){
   const text=JSON.stringify(archive);
   if(Buffer.byteLength(text)>PATTERN_ARCHIVE_MAX_BYTES)throw Error('이력 파일 크기 초과');
   writeFileSync(destination,text,{flag:'wx',mode:0o600});
  }
  console.log(JSON.stringify({added,written:added>0,firstAvailableVerified:false,modelEligible:false}));
 }catch(e){
  console.error(e.code==='EEXIST'?'기존 파일에 덮어쓸 수 없습니다.':e.code||e instanceof SyntaxError?'입력 또는 출력 파일 확인 필요':e.message);
  process.exitCode=1;
 }
}

// Offline descriptive comparison; no deployment, historical availability proof or model approval.
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
import {readFile,writeFile,stat} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {auditIndexHistory,parseIndexCsv,MAX_BYTES} from './audit-index-history.mjs';
import {planAnchors} from './plan-short-profile-anchors.mjs';
import {attachShortEnvironment,matchShortEnvironment,ENV_POLICY} from '../src/analysis/short-environment-matching.mjs';
import {compareTechnicalPatterns,REQUESTED_MA_PERIODS} from '../src/analysis/technical-patterns.mjs';
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null,ratio=(a,b)=>b?a/b:null;
const quantile=(a,p)=>{const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*p,k=Math.floor(i);return s[k]+(s[Math.min(k+1,s.length-1)]-s[k])*(i-k);};
const ids=['technicalUnrestricted','technicalSamePool','combined'];
function metrics(points,id){
 const a=points.map(p=>({...p.scores[id],event:p.event,flat:p.flatPathMAE})),events=a.filter(p=>p.event).length,tp=a.filter(p=>p.alert&&p.event).length,fp=a.filter(p=>p.alert&&!p.event).length;
 const pathMAE=mean(a.map(p=>p.pathMAE)),flat=mean(a.map(p=>p.flat));
 return {id,n:a.length,events,pathMAE,terminalMAE:mean(a.map(p=>p.terminalMAE)),directionAccuracy:mean(a.map(p=>p.directionHit)),pointwiseCoverage:mean(a.map(p=>p.pointCoverage)),brier:mean(a.map(p=>p.brier)),flatPathMAE:flat,improvementVsFlat:flat===null?null:flat-pathMAE,tp,fp,fn:events-tp,tn:a.length-events-fp,recall:ratio(tp,events),precision:ratio(tp,tp+fp),falsePositiveRate:ratio(fp,a.length-events)};
}
function score(model,actual,event,alertThresholdPct){
 const end=actual.at(-1),terminal=model.medianPath.at(-1),frequency=model.thresholdHitCount/model.matchCount;
 return {pathMAE:mean(actual.map((v,i)=>Math.abs(v-model.medianPath[i]))),terminalMAE:Math.abs(end-terminal),directionHit:Number(Math.sign(end)===Math.sign(terminal)),pointCoverage:mean(actual.map((v,i)=>Number(v>=model.p10Path[i]&&v<=model.p90Path[i]))),brier:(frequency-event)**2,alert:frequency>=alertThresholdPct/100};
}
export function reviewShortEnvironment(calendar,inputs,envelope,daily,m2,{localResearchConfirmed=false}={}){
 req(envelope?.plan,'fixed plan required');
 const {ticker,window,horizon,thresholdPct,alertThresholdPct}=envelope.plan;
 const expected=planAnchors(calendar,{ticker,window,horizon,thresholdPct,alertThresholdPct,startDate:envelope.startDate,endDate:envelope.endDate});
 req(isDeepStrictEqual(expected,envelope),'calendar plan mismatch');
 const coverage=auditIndexHistory(calendar,inputs,{localResearchConfirmed});
 req(!coverage.series.NDX.extra.length&&!coverage.series.SPX.extra.length,'price dates outside supplied session sequence');
 const prices=parseIndexCsv(inputs[ticker].csv),sessions=calendar.sessions,ci=new Map(sessions.map((d,i)=>[d,i]));
 const rows=sessions.filter(d=>prices.get(d)>0).map(date=>({date,close:prices.get(date)})),features=attachShortEnvironment(rows,sessions,daily,m2),idx=new Map(features.map((r,i)=>[r.date,i]));
 const audit=[],points=[];
 for(const slot of envelope.slots){
  const date=slot.anchor,a=ci.get(date),i=idx.get(date),query=sessions.slice(Math.max(0,a-window+1),a+1),future=slot.expectedOutcomeSessions;
  const item={date,status:null,environmentStatus:i===undefined?'NO_INDEX_CLOSE':features[i].environmentMissing??'AVAILABLE_DESCRIPTIVE',candidateCount:null,matchCounts:null};
  const finish=status=>{item.status=status;audit.push(item);};
  if(slot.pendingCalendarTail){finish('PENDING_CALENDAR_TAIL');continue;}
  if(i===undefined){finish('MISSING_ANCHOR');continue;}
  if(query.length!==window||query.some(d=>!idx.has(d))){finish('MISSING_QUERY_SESSIONS');continue;}
  if(future.length!==horizon||future.some(d=>!idx.has(d))){finish('MISSING_OUTCOME_SESSIONS');continue;}
  req(query.every((d,j)=>features[i-window+1+j]?.date===d)&&future.every((d,j)=>features[i+1+j]?.date===d),'exact session mismatch');
  if(features[i-window+1].segment!==features[i+horizon].segment){finish('GAP_OR_SHORT_QUERY');continue;}
  const o={ticker,asOf:date,window,horizon,thresholdPct};
  const result=matchShortEnvironment(features,o);item.candidateCount=result.candidateCount;
  const unrestricted=compareTechnicalPatterns(features,{asOf:date,priceBasis:'index_close',window,horizon,crashThresholdPct:thresholdPct,maPeriods:REQUESTED_MA_PERIODS});
  item.matchCounts={technicalUnrestricted:unrestricted.matchCount,technicalSamePool:result.models?.technical.matchCount??null,combined:result.models?.combined.matchCount??null};
  if(result.status!=='RESEARCH_ONLY'){finish(result.status);continue;}
  if(!unrestricted.statistics||unrestricted.periods.length!==REQUESTED_MA_PERIODS.length){finish('UNPAIRED_UNRESTRICTED');continue;}
  const baseline={medianPath:unrestricted.statistics.medianPathPct,p10Path:Array.from({length:horizon},(_,j)=>quantile(unrestricted.matches.map(m=>m.futurePathPct[j]),.1)),p90Path:Array.from({length:horizon},(_,j)=>quantile(unrestricted.matches.map(m=>m.futurePathPct[j]),.9)),thresholdHitCount:unrestricted.statistics.crashCount,matchCount:unrestricted.matchCount};
  const actual=future.map(d=>100*(prices.get(d)/prices.get(date)-1)),event=Number(actual.some(v=>v<=-thresholdPct));
  const models={technicalUnrestricted:baseline,technicalSamePool:result.models.technical,combined:result.models.combined};
  points.push({date,outcomeEnd:future.at(-1),event,flatPathMAE:mean(actual.map(Math.abs)),scores:Object.fromEntries(ids.map(id=>[id,score(models[id],actual,event,alertThresholdPct)]))});finish('PAIRED');
 }
 const counts=key=>Object.fromEntries([...new Set(audit.map(a=>a[key]))].map(s=>[s,audit.filter(a=>a[key]===s).length]));
 const m=ids.map(id=>metrics(points,id));
 return {format:'INVESTLAB_SHORT_ENVIRONMENT_REVIEW_V1',ticker,window,horizon,thresholdPct,alertThresholdPct,calendarHash:envelope.calendarHash,planHash:envelope.planHash,sourceHashes:coverage.sourceHashes,environmentInputHashes:{daily:hash(daily),m2:hash(m2),policy:hash(ENV_POLICY)},planned:audit.length,paired:points.length,pairedCoverage:ratio(points.length,audit.length),statusCounts:counts('status'),environmentStatusCounts:counts('environmentStatus'),audit,points,metrics:m,combinedVsSamePoolPathImprovement:points.length?m[1].pathMAE-m[2].pathMAE:null,samePoolVsUnrestrictedPathDifference:points.length?m[1].pathMAE-m[0].pathMAE:null,calendarVerified:false,rightsVerified:false,firstAvailableVerified:false,preregistrationVerified:false,independentSamplesVerified:false,prospectiveVerified:false,backtestEligible:false,modelPromotionAllowed:false,publicReleaseAllowed:false,actualAlertsEnabled:false,requests:0,databaseWrites:0};
}
async function read(p){req((await stat(p)).size<=MAX_BYTES,'local file size');return readFile(p,'utf8');}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [c,m,n,s,p,d,e,o,confirm]=process.argv.slice(2);
 req(c&&m&&n&&s&&p&&d&&e&&o&&confirm==='--confirm-local-research','usage: review-short-environment.mjs calendar.json metadata.json ndx.csv spx.csv plan.json daily.json m2.json result.json --confirm-local-research');
 const calendar=JSON.parse(await read(c)),metadata=JSON.parse(await read(m));
 req(Object.keys(metadata).sort().join('|')==='NDX|SPX','metadata scope');
 const r=reviewShortEnvironment(calendar,{NDX:{metadata:metadata.NDX,csv:await read(n)},SPX:{metadata:metadata.SPX,csv:await read(s)}},JSON.parse(await read(p)),JSON.parse(await read(d)),JSON.parse(await read(e)),{localResearchConfirmed:true});
 await writeFile(o,JSON.stringify(r,null,2)+'\n',{flag:'wx',mode:0o600});
}

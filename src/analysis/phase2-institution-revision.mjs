// Explicit forecast of next institutional statement, not inference from a market forecast.
import {readInstitutionPacket,premiseWording} from './phase2-institution-outlook.mjs';
import {readForecastReview} from './phase2-forecast-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const DAY=86400000,req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const text=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v;
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const directions=['up','down','unchanged'];
const mean=a=>a.length?a.reduce((n,x)=>n+x,0)/a.length:null;
export function reviewRevisionPredictions(forecast,institution,packet,{consent=false,asOf}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&exact(packet,['format','plan','predictions'])&&packet.format==='INVESTLAB_REVISION_LOCAL_V1','수정방향 예측 자료 형식 확인');
 const p=packet.plan;
 req(exact(p,['ticker','groupId','institution','scenario','horizonDays','models','windows'])&&['NDX','SPX'].includes(p.ticker)&&[p.groupId,p.institution,p.scenario].every(text)&&[1,7,30].includes(p.horizonDays),'수정방향 연구 기준 오류');
 req(Array.isArray(p.models)&&p.models.length>=1&&p.models.length<=6&&p.models.every(m=>exact(m,['id','version','parametersHash'])&&text(m.id)&&text(m.version)&&hash(m.parametersHash))&&new Set(p.models.map(m=>m.id)).size===p.models.length,'모델 정의 오류');
 req(Array.isArray(p.windows)&&p.windows.length<=1000&&Array.isArray(packet.predictions)&&packet.predictions.length<=6000,'수정방향 연구 자료 범위 초과');
 const d=readForecastReview(forecast,{consent,asOf}),fmap=new Map(d.series.flatMap(a=>a.map(f=>[f.seriesId+'|'+f.version,f])));
 const records=readInstitutionPacket(institution,{consent}).filter(x=>x.ticker===p.ticker&&x.groupId===p.groupId&&x.institution===p.institution&&x.scenario===p.scenario);
 const byId=new Map(records.map(x=>[x.id,x])),windows=new Map(),models=new Map(p.models.map(x=>[x.id,x]));let prev=-Infinity;
 for(const w of p.windows){
  req(exact(w,['id','referenceId','issuedAt','inputAvailableThrough'])&&text(w.id)&&text(w.referenceId)&&!windows.has(w.id)&&instant(w.issuedAt)!==null&&instant(w.inputAvailableThrough)!==null,'평가 계획 오류');
  const issue=instant(w.issuedAt),input=instant(w.inputAvailableThrough);
  req(issue>prev&&issue<=now&&input<=issue,'평가 시점 순서 오류');
  windows.set(w.id,w);prev=issue;
 }
 const pred=new Map(),predictionKey=(windowId,modelId)=>JSON.stringify([windowId,modelId]);
 for(const x of packet.predictions){
  req(exact(x,['windowId','modelId','seriesId','version','direction','recordedAt'])&&windows.has(x.windowId)&&models.has(x.modelId)&&text(x.seriesId)&&Number.isInteger(x.version)&&directions.includes(x.direction)&&instant(x.recordedAt)!==null,'명시적 수정방향 예측 오류');
  const w=windows.get(x.windowId),m=models.get(x.modelId),f=fmap.get(x.seriesId+'|'+x.version),key=predictionKey(x.windowId,x.modelId);
  req(!pred.has(key)&&f&&f.ticker===p.ticker&&f.mode==='declared-issued'&&f.modelId===m.id&&f.modelVersion===m.version&&f.parametersHash===m.parametersHash&&instant(f.issuedAt)===instant(w.issuedAt)&&instant(f.inputAvailableThrough)===instant(w.inputAvailableThrough),'연결 모델/버전/시점 불일치');
  req(instant(x.recordedAt)>=instant(w.issuedAt)&&instant(x.recordedAt)>=instant(f.recordedAt)&&instant(x.recordedAt)<=now&&new Date(instant(x.recordedAt)).toISOString().slice(0,10)===new Date(instant(w.issuedAt)).toISOString().slice(0,10),'예측 기록은 발행일 내 필요');
  pred.set(key,{...x,forecast:f});
 }
 const audit=[],paired=[];let reservedEnd=-Infinity;
 for(const w of p.windows){
  const issue=instant(w.issuedAt),deadline=issue+p.horizonDays*DAY,ref=byId.get(w.referenceId);
  const a={windowId:w.id,referenceId:w.referenceId,issuedAt:w.issuedAt,deadline:new Date(deadline).toISOString(),status:null,actual:null};
  const add=status=>{a.status=status;audit.push(a);};
  if(issue<reservedEnd){add('overlap');continue;}reservedEnd=deadline;
  if(!ref||ref.precision!=='day'||ref.unit!=='index_points'||instant(ref.publishedAt)>instant(w.inputAvailableThrough)||Date.parse(ref.target+'T00:00:00Z')<=deadline){add('reference-unconfirmed');continue;}
  const comparable=records.filter(x=>x.precision==='day'&&x.target===ref.target);
  const before=comparable.filter(x=>instant(x.publishedAt)<=issue).sort((a,b)=>instant(b.publishedAt)-instant(a.publishedAt));
  if(!before.length||before[0].id!==ref.id||before.filter(x=>instant(x.publishedAt)===instant(before[0].publishedAt)).length!==1){add('reference-not-unique-latest');continue;}
  if(deadline>now){add('pending');continue;}
  const group=p.models.map(m=>pred.get(predictionKey(w.id,m.id)));
  if(group.some(x=>!x)){add('missing-prediction');continue;}
  if(group.some(x=>x.forecast.targetDate!==ref.target)){add('target-mismatch');continue;}
  const after=comparable.filter(x=>instant(x.publishedAt)>issue&&instant(x.publishedAt)<=deadline).sort((a,b)=>instant(a.publishedAt)-instant(b.publishedAt));
  if(!after.length){add('no-statement-observed');continue;}
  const next=after[0],nextTime=instant(next.publishedAt);
  if(after.filter(x=>instant(x.publishedAt)===nextTime).length!==1||next.unit!=='index_points'){add('next-statement-unconfirmed');continue;}
  if(group.some(x=>instant(x.recordedAt)>=nextTime)){add('recorded-after-statement');continue;}
  a.wording=premiseWording([ref,next]);
  const actual=next.value>ref.value?'up':next.value<ref.value?'down':'unchanged';
  Object.assign(a,{actual,target:ref.target,referenceValue:ref.value,nextValue:next.value,nextId:next.id,nextPublishedAt:next.publishedAt,sourceUrl:next.sourceUrl,leadHours:(nextTime-issue)/3600000,issueLeadHours:(nextTime-issue)/3600000,models:group.map(x=>({modelId:x.modelId,direction:x.direction,seriesId:x.seriesId,version:x.version,recordedAt:x.recordedAt,recordedLeadHours:(nextTime-instant(x.recordedAt))/3600000,correct:x.direction===actual}))});
  a.recordedAtIssue=a.models.every(x=>instant(x.recordedAt)===issue);
  a.commonLeadHours=Math.min(...a.models.map(x=>x.recordedLeadHours));
  add('paired');paired.push(a);
 }
 // Preserve window exclusions before deriving the all-model issue-time subset.
 function score(sample){
 return p.models.map(m=>{
  const a=sample.map(r=>({r,x:r.models.find(x=>x.modelId===m.id)})),hits=a.filter(z=>z.x.correct),changes=a.filter(z=>z.r.actual!=='unchanged'),changeHits=changes.filter(z=>z.x.correct);
  const maintainCorrect=a.length-changes.length;
  const onlyModel=changeHits.length,onlyMaintain=maintainCorrect-(hits.length-onlyModel);
  return {outcomes:revisionOutcomes(a),maintainCorrect,onlyModel,onlyMaintain,bothCorrect:maintainCorrect-onlyMaintain,
   bothWrong:changes.length-onlyModel,accuracyDeltaPP:a.length?100*(onlyModel-onlyMaintain)/a.length:null,
   modelId:m.id,version:m.version,n:a.length,correct:hits.length,accuracy:a.length?hits.length/a.length:null,changedCount:changes.length,changedCorrect:changeHits.length,changedAccuracy:changes.length?changeHits.length/changes.length:null,meanCorrectChangeLeadHours:mean(changeHits.map(z=>z.x.recordedLeadHours)),meanCorrectChangeIssueLeadHours:mean(changeHits.map(z=>z.r.issueLeadHours)),byDirection:directions.map(direction=>({direction,n:a.filter(z=>z.r.actual===direction).length,correct:a.filter(z=>z.r.actual===direction&&z.x.correct).length}))};
 });
 }
 const timely=paired.filter(row=>row.recordedAtIssue);
 const atIssue={pairs:revisionPairs(p.models,timely),n:timely.length,delayed:paired.length-timely.length,metrics:score(timely)};
 const leads=[24,72,168].filter(hours=>hours<=24*p.horizonDays).map(hours=>{
  const eligible=paired.filter(row=>row.commonLeadHours>=hours);
  return {hours,n:eligible.length,excluded:paired.length-eligible.length,metrics:score(eligible)};
 });
 const bounds=[0,...leads.map(x=>x.hours)];
 const leadBands=bounds.map((lower,i)=>{
  const upper=bounds[i+1]??null;
  const sample=paired.filter(row=>row.commonLeadHours>=lower&&(upper===null||row.commonLeadHours<upper));
  return {lower,upper,n:sample.length,metrics:score(sample),
   pairs:revisionPairs(p.models,sample),windowIds:sample.map(x=>x.windowId)};
 });
 const same=paired.filter(x=>x.wording==='same');
 const wording={same:same.length,different:paired.filter(x=>x.wording==='different').length,
  missing:paired.filter(x=>x.wording==='missing').length,metrics:score(same)};
 return {pairs:revisionPairs(p.models,paired),wording,leadBands,leads,metrics:score(paired),atIssue,ticker:p.ticker,institution:p.institution,groupId:p.groupId,scenario:p.scenario,horizonDays:p.horizonDays,plannedCount:p.windows.length,pairedCount:paired.length,observedNoStatementCount:audit.filter(a=>a.status==='no-statement-observed').length,audit,independentlyVerified:false,planPreregistrationVerified:false,publicationCoverageVerified:false,actualEvaluatedPairs:0,modelPromotionAllowed:false};
}

// Classify errors in the next *observed* statement, not the index return.
// Use a common lead cutoff across all models so a late record cannot give
// a different evaluation sample to each model.
function revisionOutcomes(entries){
 const counts={correctChange:0,opposite:0,missed:0,falseChange:0,correctHold:0};
 const matrix=directions.map(actual=>({actual,...Object.fromEntries(directions.map(k=>[k,0]))}));
 for(const {r,x} of entries){
  matrix.find(row=>row.actual===r.actual)[x.direction]++;
  if(r.actual==='unchanged')counts[x.correct?'correctHold':'falseChange']++;
  else counts[x.correct?'correctChange':x.direction==='unchanged'?'missed':'opposite']++;
 }
 const expected=counts.correctChange+counts.opposite+counts.falseChange;
 const changed=counts.correctChange+counts.opposite+counts.missed;
 return {n:entries.length,counts,matrix,expected,changed,
  precision:expected?counts.correctChange/expected:null,
  recall:changed?counts.correctChange/changed:null};
}


// Compare only the common reserved windows. A missing follow-up never
// becomes a hold and two wrong directions need not be the same forecast.
function revisionPairs(models,sample){
 const pairs=[];
 for(let i=0;i<models.length;i++)for(let j=i+1;j<models.length;j++){
  const counts={both:0,leftOnly:0,rightOnly:0,neither:0};
  const conflicts={opposite:0,changeVsHold:0};
  const falseAlarms={both:0,leftOnly:0,rightOnly:0,neither:0};
  const outcome=(a,b)=>a?(b?'both':'leftOnly'):(b?'rightOnly':'neither');
  let unchanged=0;
  for(const row of sample){
   const a=row.models[i],b=row.models[j];
   counts[outcome(a.correct,b.correct)]++;
   if(a.direction!==b.direction){
    if(a.direction==='unchanged'||b.direction==='unchanged')conflicts.changeVsHold++;
    else conflicts.opposite++;
   }
   if(row.actual==='unchanged'){
    unchanged++;
    falseAlarms[outcome(!a.correct,!b.correct)]++;
   }
  }
  const falseRate=side=>unchanged?100*(falseAlarms[side]+falseAlarms.both)/unchanged:null;
  pairs.push({leftFalsePct:falseRate('leftOnly'),rightFalsePct:falseRate('rightOnly'),left:models[i].id,right:models[j].id,n:sample.length,counts,conflicts,unchanged,falseAlarms,
   differencePP:sample.length?100*(counts.leftOnly-counts.rightOnly)/sample.length:null});
 }
 return pairs;
}

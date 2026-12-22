// Descriptive local macro forecast vs declared first/revised releases. No data acquisition.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const text=(v,n=160)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=n;
const val=v=>Number.isFinite(v)&&Math.abs(v)<=1e12;
const url=v=>{try{const u=new URL(v);return text(v,2048)&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash;}catch{return false;}};
const key=(...x)=>JSON.stringify(x);
const mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null;
function period(p,f){return typeof p==='string'&&(f==='monthly'?/^\d{4}-(0[1-9]|1[0-2])$/.test(p):f==='quarterly'?/^\d{4}-Q[1-4]$/.test(p):/^\d{4}$/.test(p))&&Number(p.slice(0,4))>=1900;}
function time(r){const pub=instant(r.publishedAt),av=instant(r.availableAt);req(pub!==null&&(r.availableAt===null||av!==null&&av>=pub),'발표/가용시각 오류');return {pub,av};}
export function reviewInstitutionMacro(raw,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(raw,['format','classification','series','windows','forecasts','releases'])&&raw.format==='INVESTLAB_INSTITUTION_MACRO_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(raw.classification),'로컬 연구 형식/이용조건 오류');
 const series=new Map(),windows=new Map(),ids=new Set(),forecasts=new Map(),releases=new Map();
 for(const [a,limit] of [[raw.series,100],[raw.windows,2000],[raw.forecasts,10000],[raw.releases,10000]])req(Array.isArray(a)&&a.length<=limit,'자료 범위 오류');
 for(const s of raw.series){req(exact(s,['id','provider','metric','frequency','unit','basis','seasonalAdjustment'])&&[s.id,s.provider,s.metric,s.basis].every(x=>text(x))&&['monthly','quarterly','annual'].includes(s.frequency)&&['percent','index-points','count','currency','annualized-percent'].includes(s.unit)&&['SA','NSA','not-applicable'].includes(s.seasonalAdjustment)&&!series.has(s.id),'지표 정의 오류');series.set(s.id,s);}
 for(const w of raw.windows){const s=series.get(w.seriesId),cut=instant(w.cutoffAt),k=key(w.institution,w.seriesId,w.period,w.scenario,cut);req(exact(w,['id','institution','seriesId','period','scenario','cutoffAt'])&&[w.id,w.institution,w.scenario].every(x=>text(x))&&s&&period(w.period,s.frequency)&&cut!==null&&cut<=now&&!windows.has(w.id)&&!ids.has(k),'사전 비교창 정의 오류');windows.set(w.id,w);ids.add(k);}
 ids.clear();
 for(const f of raw.forecasts){const s=series.get(f.seriesId);req(exact(f,['id','institution','seriesId','period','scenario','value','publishedAt','availableAt','sourceUrl','sourceVersion'])&&[f.id,f.institution,f.scenario,f.sourceVersion].every(x=>text(x))&&s&&period(f.period,s.frequency)&&val(f.value)&&url(f.sourceUrl)&&!ids.has(f.id),'전망 선언 오류');ids.add(f.id);const k=key(f.institution,f.seriesId,f.period,f.scenario),a=forecasts.get(k)??[];a.push({...f,...time(f)});forecasts.set(k,a);}
 for(const r of raw.releases){const s=series.get(r.seriesId);req(exact(r,['id','seriesId','period','edition','value','publishedAt','availableAt','sourceUrl','sourceVersion'])&&[r.id,r.sourceVersion].every(x=>text(x))&&s&&period(r.period,s.frequency)&&Number.isInteger(r.edition)&&r.edition>=1&&r.edition<=1000&&(r.value===null||val(r.value))&&url(r.sourceUrl)&&!ids.has(r.id),'실측 발표본 선언 오류');ids.add(r.id);const k=key(r.seriesId,r.period),a=releases.get(k)??[];a.push({...r,...time(r)});releases.set(k,a);}
 // Resolve release identities once per series and period at this review time.
 const editions=new Map();
 for(const [id,records] of releases){
  const rows=records.filter(x=>x.pub<=now).sort((a,b)=>a.edition-b.edition);
  const versions=new Map();
  let issue=null;
  for(const x of rows){
   if(x.av===null||x.av>now)continue;
   const doc=key(new URL(x.sourceUrl).href,x.sourceVersion);
   if(versions.has(doc)){
    if(versions.get(doc)!==x.value)issue='conflict';
    else issue??='repeat';
   }else versions.set(doc,x.value);
  }
  editions.set(id,{rows,issue});
 }
 const audit=[],paired=[],trails=new Map();
 for(const w of windows.values()){
   const cut=instant(w.cutoffAt),a={...w,status:null,forecastId:null,first:null,latest:null,latestStatus:null};
   const finish=status=>{a.status=status;audit.push(a);};
   const {rows:rs,issue}=editions.get(key(w.seriesId,w.period))??{rows:[]};
   if(!rs.length){finish('no-release');continue;}
   if(rs[0].edition!==1){finish('first-edition-missing');continue;}
   if(rs.some((x,i)=>x.edition!==i+1||i>0&&(x.pub<=rs[i-1].pub||x.av!==null&&rs[i-1].av!==null&&x.av<rs[i-1].av))){finish('ambiguous-or-incomplete-editions');continue;}
   const first=rs[0];
   if(first.pub<=cut){finish('cutoff-not-before-first-release');continue;}
   if(first.av===null||first.av>now||first.value===null){finish('first-release-unavailable');continue;}
   const fs=(forecasts.get(key(w.institution,w.seriesId,w.period,w.scenario))??[]).filter(x=>x.pub<=cut);
   if(fs.some(x=>x.av===null)){finish('forecast-availability-unknown');continue;}
   const eligible=fs.filter(x=>x.av<=cut).sort((a,b)=>b.pub-a.pub);
   if(!eligible.length){finish('no-prior-forecast');continue;}
   if(eligible.length>1&&eligible[0].pub===eligible[1].pub){finish('ambiguous-forecast');continue;}
   const f=eligible[0];a.forecastId=f.id;a.forecastValue=f.value;a.forecastPublishedAt=f.publishedAt;a.forecastAvailableAt=f.availableAt;a.forecastSourceUrl=f.sourceUrl;a.forecastSourceVersion=f.sourceVersion;
   const observe=x=>({releaseId:x.id,edition:x.edition,publishedAt:x.publishedAt,availableAt:x.availableAt,sourceUrl:x.sourceUrl,sourceVersion:x.sourceVersion,value:x.value,signedError:f.value-x.value,absoluteError:Math.abs(f.value-x.value)});
   a.first=observe(first);
   const last=rs.at(-1);
   // Do not silently fall back to older numeric observations if latest declared edition is unavailable.
   if(rs.every(x=>x.av!==null&&x.av<=now)){
     if(issue){
       a.releaseVersionIssue=issue;
       a.latestDeclaredReleaseId=last.id;
     }else if(last.value!==null)a.latest=observe(last);
   }
   a.latestStatus=a.latest?(a.latest.edition===1?'first-only':'revised'):'latest-unavailable';
   a.revisionDelta=a.latest?a.latest.value-a.first.value:null;
   // Keep the declared initial issue fixed even if it arrived out of order.
   const earliest=Math.min(...fs.map(x=>x.pub));
   const initial=fs.filter(x=>x.pub===earliest);
   a.changeStatus=initial.length!==1?'ambiguous-initial':initial[0].av>cut?'initial-unavailable':
     initial[0].id===f.id?'single-issue':'reissued';
   if(a.changeStatus==='reissued'){
     const old=initial[0];
     const gain=y=>Math.abs(old.value-y.value)-y.absoluteError;
     a.change={id:old.id,value:old.value,publishedAt:old.publishedAt,availableAt:old.availableAt,
       sourceVersion:old.sourceVersion,sourceUrl:old.sourceUrl,delta:f.value-old.value,
       firstGain:gain(a.first),revisedGain:a.latestStatus==='revised'?gain(a.latest):null};
   }
   if(a.change){
    // A selected issue fixes its baseline and release sequence at this asOf.
    if(!trails.has(f.id))trails.set(f.id,reviewEditionTrail(rs,a));
    a.editionTrail=trails.get(f.id);
   }
   finish('paired-first');paired.push(a);
 }
 const groups=new Map();
 for(const w of windows.values()){const k=key(w.institution,w.seriesId,w.scenario),g=groups.get(k)??{institution:w.institution,seriesId:w.seriesId,scenario:w.scenario,planned:0,rows:[]};g.planned++;groups.set(k,g);}
 for(const a of paired)groups.get(key(a.institution,a.seriesId,a.scenario)).rows.push(a);
 const summaries=[...groups.values()].map(g=>{const same=g.rows.filter(x=>x.latest),unique=new Set(g.rows.map(x=>x.period));
   const changes=g.rows.filter(x=>x.change),matched=changes.filter(x=>x.change.revisedGain!==null);
   return {reissued:changes.length,matchedReissued:matched.length,
     firstGain:mean(changes.map(x=>x.change.firstGain)),
     matchedFirstGain:mean(matched.map(x=>x.change.firstGain)),
     matchedRevisedGain:mean(matched.map(x=>x.change.revisedGain)),institution:g.institution,seriesId:g.seriesId,scenario:g.scenario,unit:series.get(g.seriesId).unit,planned:g.planned,pairedFirst:g.rows.length,pairedBoth:same.length,firstOnly:same.filter(x=>x.latestStatus==='first-only').length,revised:same.filter(x=>x.latestStatus==='revised').length,latestUnavailable:g.rows.length-same.length,uniquePeriods:unique.size,repeatedPeriodWindows:g.rows.length-unique.size,firstMae:mean(g.rows.map(x=>x.first.absoluteError)),matchedFirstMae:mean(same.map(x=>x.first.absoluteError)),matchedLatestMae:mean(same.map(x=>x.latest.absoluteError)),matchedMeanRevision:mean(same.map(x=>x.revisionDelta))};});
 return {classification:raw.classification,asOf,planned:windows.size,pairedFirst:paired.length,pairedBoth:paired.filter(x=>x.latest).length,audit,summaries,sourceVerified:false,firstAvailableVerified:false,releaseCoverageVerified:false,planPreregistrationVerified:false,actualEvaluatedPairs:0,aggregateRankingAllowed:false,modelEligible:false,operationalAlert:false,requests:0,databaseWrites:0};
}


// Compare two explicitly named supplied participants on the union of planned
// windows, with no source authentication or assumption that either is a model.
// Average absolute errors within each target period before averaging periods.
// Repeated cutoffs for one target do not add independent outcome periods.
function periodWeighted(rows){
 const periods=new Map();
 for(const row of rows){
  if(!periods.has(row.period))periods.set(row.period,[]);
  periods.get(row.period).push(row);
 }
 const groups=[...periods.values()];
 return {count:groups.length,mae:(i,k)=>mean(groups.map(period=>mean(period.map(r=>Math.abs(r.participants[i][k])))))};
}

// Hold both forecasts and cutoffs fixed. A first-only release cannot show a revision effect.
function revisionSensitivity(rows){
 const byPeriod=new Map();
 for(const row of rows){
  if(row.latestStatus!=='paired-latest'||!(row.latestEdition>1))continue;
  if(!byPeriod.has(row.period))byPeriod.set(row.period,[]);
  byPeriod.get(row.period).push(row);
 }
 const periods=[];
 for(const [period,windows] of byPeriod){
  const gap=field=>{
   const mae=i=>mean(windows.map(w=>Math.abs(w.participants[i][field])));
   const a=mae(0),b=mae(1);
   return Math.abs(a-b)<=Number.EPSILON*8*Math.max(1,a,b)?0:a-b;
  };
  const first=gap('firstError'),revised=gap('latestError');
  const change=first===0||revised===0?'tie':Math.sign(first)===Math.sign(revised)?'stable':'reversed';
  periods.push({period,windows:windows.length,first,revised,change});
 }
 return {periods,firstGap:mean(periods.map(p=>p.first)),revisedGap:mean(periods.map(p=>p.revised)),
  reversed:periods.filter(p=>p.change==='reversed').length,tied:periods.filter(p=>p.change==='tie').length};
}
export function compareMacroCommonWindows(result,participants){
 req(Array.isArray(participants)&&participants.length===2&&participants.every(x=>text(x))&&new Set(participants).size===2&&result?.sourceVerified===false&&Array.isArray(result.audit),'공통 비교 참여자 오류');
 const known=new Set(result.audit.map(x=>x.institution));
 req(participants.every(x=>known.has(x)),'선택한 참여자의 계획 자료 없음');
 const groups=new Map(),unitBySeries=new Map(result.summaries.map(x=>[x.seriesId,x.unit]));
 for(const a of result.audit){
  const slot=participants.indexOf(a.institution);if(slot<0)continue;
  const gkey=key(a.seriesId,a.scenario),g=groups.get(gkey)??{seriesId:a.seriesId,scenario:a.scenario,unit:unitBySeries.get(a.seriesId),windows:new Map()};
  const k=key(a.period,instant(a.cutoffAt)),w=g.windows.get(k)??{period:a.period,cutoffAt:new Date(instant(a.cutoffAt)).toISOString(),sides:[null,null]};
  req(w.sides[slot]===null,'중복 비교창');w.sides[slot]=a;g.windows.set(k,w);groups.set(gkey,g);
 }
 const sameRelease=(a,b)=>a&&b&&a.releaseId===b.releaseId&&a.edition===b.edition&&a.value===b.value&&a.publishedAt===b.publishedAt&&a.availableAt===b.availableAt&&a.sourceUrl===b.sourceUrl&&a.sourceVersion===b.sourceVersion;
 const summaries=[...groups.values()].map(g=>{
  const rows=[...g.windows.values()].sort((a,b)=>a.period.localeCompare(b.period)||a.cutoffAt.localeCompare(b.cutoffAt)).map(w=>{
   const [a,b]=w.sides,first=!!(a&&b&&a.status==='paired-first'&&b.status==='paired-first'&&sameRelease(a.first,b.first));
   const latest=first&&sameRelease(a.latest,b.latest);
   const status=!a||!b?'missing-planned-window':a.status!=='paired-first'||b.status!=='paired-first'?'unpaired-first':!first?'release-mismatch':'paired-first';
   return {period:w.period,cutoffAt:w.cutoffAt,status,sideStatuses:w.sides.map(x=>x?.status??'missing-planned-window'),latestStatus:!first?'not-paired':latest?'paired-latest':'latest-unavailable-or-mismatch',
    latestEdition:latest?a.latest.edition:null,firstReleaseId:first?a.first.releaseId:null,latestReleaseId:latest?a.latest.releaseId:null,
    participants:w.sides.map((x,i)=>({name:participants[i],forecastId:first?x.forecastId:null,firstError:first?x.first.signedError:null,latestError:latest?x.latest.signedError:null}))};
  });
  const first=rows.filter(x=>x.status==='paired-first'),both=first.filter(x=>x.latestStatus==='paired-latest');
  const allPeriods=periodWeighted(first),matchedPeriods=periodWeighted(both);
  const unique=allPeriods.count;
  return {seriesId:g.seriesId,scenario:g.scenario,unit:g.unit,planned:rows.length,pairedFirst:first.length,pairedBoth:both.length,uniquePeriods:unique,repeatedPeriodWindows:first.length-unique,
   matchedPeriods:matchedPeriods.count,sensitivity:revisionSensitivity(both),
   metrics:participants.map((name,i)=>({name,periodFirstMae:allPeriods.mae(i,'firstError'),
    periodMatchedFirstMae:matchedPeriods.mae(i,'firstError'),periodMatchedLatestMae:matchedPeriods.mae(i,'latestError'),
    firstMae:mean(first.map(x=>Math.abs(x.participants[i].firstError))),matchedFirstMae:mean(both.map(x=>Math.abs(x.participants[i].firstError))),matchedLatestMae:mean(both.map(x=>Math.abs(x.participants[i].latestError)))})),rows};
 });
 return {participants:[...participants],summaries,independentlyVerified:false,actualEvaluatedPairs:0,rankingAllowed:false,modelEligible:false,operationalAlert:false};
}


// No interpolation over unpublished, unavailable, missing or conflicting observations.
function reviewEditionTrail(rows,a){
 if(a.latestStatus!=='revised')return {status:a.latestStatus};
 if(rows.some(r=>r.value===null))return {status:'missing-intermediate'};
 const old=a.change.value,selected=a.forecastValue;
 let reversals=0,ties=0,previous=0;
 const steps=rows.map(x=>{
  const before=Math.abs(old-x.value),after=Math.abs(selected-x.value);
  const scale=Math.max(Math.abs(old),Math.abs(selected),Math.abs(x.value));
  const gain=Math.abs(before-after)<=4*Number.EPSILON*scale?0:before-after;
  const sign=Math.sign(gain),reversal=previous*sign<0;
  if(reversal)reversals++;
  if(!sign)ties++;
  previous=sign;
  return {edition:x.edition,releaseId:x.id,sourceVersion:x.sourceVersion,availableAt:x.availableAt,
   actual:x.value,initialError:before,selectedError:after,gain,reversal};
 });
 return {status:'compared',steps,reversals,ties};
}

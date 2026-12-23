// Read-only, date-specific matching. No grades, model weights or presumed market direction.
import {readPatternFlow} from './phase2-pattern-institution-flow.mjs';
import {readDerivativePacket} from './phase2-derivative-evidence.mjs';
import {readEventRiskPacket} from './phase2-event-risk-study.mjs';
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
import {selectObservationVintages} from './phase2-vintage-selection.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';

const macroIds=new Map(CORE_INDICATORS.filter(i=>['R01','R02','R04'].includes(i.domainId)).map(i=>[i.id,i.label]));
const utc=date=>Date.parse(date+'T00:00:00Z');
const valid=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=500;

// Sweep available releases once. A stale, null or ambiguous latest value cannot be
// replaced by a usable older observation. Revisions become visible only upon release.
function snapshots(records,dates,maxAgeDays,strict=false){
 const known=records.filter(r=>r.observationDate>='2000-01-01'&&
  /^\d{4}-\d{2}-\d{2}$/.test(r.observationDate)&&instant(r.observationDate+'T00:00:00Z')!==null&&
  instant(r.publishedAt)!==null&&instant(r.availableAt)!==null&&utc(r.observationDate)<=instant(r.publishedAt)&&
  instant(r.publishedAt)<=instant(r.availableAt)).sort((a,b)=>instant(a.availableAt)-instant(b.availableAt));
 const byDay=new Map();
 let j=0,latest='',versions=[],value=null,issue='absent',unverified=false;
 for(const date of dates){
  const cutoff=utc(date)-1;
  let changed=false;
  while(j<known.length&&instant(known[j].availableAt)<=cutoff){
   const r=known[j++];
   if(r.firstAvailableVerified!==true){unverified=true;if(!strict)continue;}
   if(r.observationDate<latest)continue;
   if(r.observationDate>latest){latest=r.observationDate;versions=[];}
   versions.push(r);changed=true;
  }
  if(changed){
   const result=versions.every(r=>valid(r.versionId)&&valid(r.evidenceRef))?
    selectObservationVintages(versions,new Date(cutoff).toISOString()):null;
   value=result?.selected[0]??null;
   issue=result?.reviewGroups[0]?.status??'invalid-identity';
  }
  const ageDays=Math.floor((cutoff-utc(latest))/86400000);
  if(strict&&versions.some(r=>!r.firstAvailableVerified))byDay.set(date,{issue:'unverified'});
  else if(!value)byDay.set(date,{issue:!latest&&unverified?'unverified':issue});
  else if(maxAgeDays!==null&&ageDays>maxAgeDays)byDay.set(date,{issue:'stale',ageDays,maxAgeDays});
  else byDay.set(date,value);
 }
 return byDay;
}

export function macroChoices(bindings){
 return bindings.filter(x=>macroIds.has(x.seriesId)).map(x=>({id:x.seriesId,label:macroIds.get(x.seriesId),source:x.sourceId,unit:x.unit}));
}
export function patternEvidenceFilter(features,selected,{risk,derivatives,consent=false,macroSelection,flow,ticker,ratio=null,position}={}){
 if(!consent)throw Error('자료 이용 동의 필요');
 const dates=features.map(x=>x.date),series=[];
 if(selected.includes('macro')){
  const p=readEventRiskPacket(risk,{consent:true});
  let bindings=p.bindings.filter(b=>macroIds.has(b.seriesId));
  if(!bindings.length||new Set(bindings.map(b=>b.seriesId)).size!==bindings.length)throw Error('금리·유동성·신용 지표 출처 연결 필요');
  if(macroSelection!==undefined){
   if(!Array.isArray(macroSelection)||!macroSelection.length||new Set(macroSelection).size!==macroSelection.length||
      macroSelection.some(id=>!bindings.some(b=>b.seriesId===id)))throw Error('연결된 경제지표를 한 개 이상 선택하세요.');
   bindings=bindings.filter(b=>macroSelection.includes(b.seriesId));
  }
  for(const b of bindings){
   if(!valid(b.unit)||!valid(b.sourceId)||!Number.isInteger(b.maxAgeDays)||b.maxAgeDays<0||b.maxAgeDays>1000)throw Error('경제지표의 단위·출처·유효기간 필요');
   series.push({label:macroIds.get(b.seriesId),source:b.sourceId,unit:b.unit,
    values:snapshots(p.records.filter(x=>x.seriesId===b.seriesId&&x.sourceId===b.sourceId),dates,b.maxAgeDays)});
  }
 }
 if(selected.includes('derivatives')&&ratio!==null){
  const f=readPatternFlow(position,{ticker,consent,ratio});
  series.push({...f,institution:true,values:snapshots(f.records,dates,f.maxAgeDays,true)});
 }else if(selected.includes('derivatives')){
  const {positions}=readDerivativePacket(derivatives,{consent:true});
  for(const root of ['ES','NQ']){
   const net=positions.filter(x=>x.root===root&&x.sourceId==='CFTC'&&x.scope==='futures-only'&&x.category==='asset-manager')
    .map(x=>({...x,seriesId:root,versionId:x.observationDate,value:Number.isSafeInteger(x.long)&&Number.isSafeInteger(x.short)?x.long-x.short:null}));
   series.push({label:root,source:'CFTC',unit:'계약',values:snapshots(net,dates,null)});
  }
 }
 if(selected.includes('institution-flow')){
  const f=readPatternFlow(flow,{ticker,consent});
  series.push({...f,institution:true,values:snapshots(f.records,dates,f.maxAgeDays,true)});
 }
 if(!series.length)throw Error('연결할 비교 조건 필요');
 return (start,end)=>{
  let pair=null;
  const items=[];
  for(const s of series){
   const a=s.values.get(start),b=s.values.get(end);
   for(const [endpoint,row] of [['start',a],['end',b]]){
    if(!row||row.issue)return {reason:'missing',detail:{label:s.label,endpoint,issue:row?.issue??'absent',ageDays:row?.ageDays,maxAgeDays:row?.maxAgeDays}};
   }
   if(a.observationDate>=b.observationDate)return {reason:'reused',detail:{label:s.label,issue:a.versionId===b.versionId?'same':'revision'}};
   if(s.institution&&b.observationDate<start)return {reason:'missing',detail:{label:s.label,endpoint:'end',issue:'pre-window'}};
   if(s.label==='ES'||s.label==='NQ'){
    if(b.observationDate<start)return {reason:'missing',detail:{label:s.label,endpoint:'end',issue:'pre-window'}};
    const dates=a.observationDate+'|'+b.observationDate;
    if(pair&&dates!==pair)return {reason:'asynchronous'};
    pair=dates;
   }
   items.push({label:s.label,source:s.source,unit:s.unit,from:a.observationDate,to:b.observationDate,
    fromPublished:a.publishedAt,toPublished:b.publishedAt,fromAvailable:a.availableAt,toAvailable:b.availableAt,fromVersion:a.versionId,toVersion:b.versionId,
    ...(s.institution?{fromValue:a.value,toValue:b.value,fromRef:a.evidenceRef,toRef:b.evidenceRef}:{}),
    direction:Math.sign(b.value-a.value)});
  }
  return {items,key:items.map(x=>x.direction).join('|')};
 };
}

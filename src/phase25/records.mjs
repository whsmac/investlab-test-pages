import {baselinePath} from './leader-dip.mjs';
import {inputDepth} from './input-depth.mjs';
import {weightWarning,caseWeights} from './weighted-cases.mjs';
import {freezeBlockRank} from './block-rank.mjs';
import {freezeStartRisk,startWarning} from './start-risk.mjs';
import {closeBoundaryDay,timestampDay} from './observation-status.mjs';
import {rankWindow} from './rank-window.mjs';
import {validBalance} from './case-balance.mjs';
import {freezeRank} from './period-rank.mjs';
import {holdLoss,overshoot} from './hold-loss.mjs';
import {interimLow,recoveredSummary} from './interim-loss.mjs';
import {downside} from './downside.mjs';
import {trendAnchor} from './issue-trend.mjs';
import {worstMiss} from './direction-balance.mjs';
import {modelRoles,inputEvidence,freezeRoles,issuedRoles} from './model-roles.mjs';
import {consecutiveIndexCloses,nextIndexSession} from './index-sessions.mjs';
import {issuedValue} from './public-inputs.mjs';
import {validStability} from './year-stability.mjs';
import {dramAvailableAt} from './dram-confirmation.mjs';
import {valuationWindow,valuationAvailableAt} from './valuation-signal.mjs';
import {trackerDefinitions} from './tracker-model.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {models,forecast,horizons,researchIds,candidates} from '../analysis/phase25-market-forecast.mjs';
export const alertKey='investlab.25.marketConditions';
export const archiveKey='investlab.25.issued.v1';
const price=v=>Number.isFinite(v)&&v>0;
function reviewStart(model){
 return [models.memoryConfirmation,models.jointDecline].includes(model)?dramAvailableAt:model===models.datedValuation?valuationAvailableAt:null;
}
// Records predating the horizon selector belonged to the ten-session study.
export const issueHorizon=r=>r.horizon??10;
function validIssue(r){
 if(!r||!validDay(r.date)||typeof r.created!=='string'||!Number.isFinite(Date.parse(r.created))||
    new Date(r.created).toISOString()!==r.created||r.created.slice(0,10)<r.date||
    !Array.isArray(r.values)||r.values.length<2||!r.values.every(price))return false;
 if(r.horizon!=null&&(![10,30,...horizons].includes(r.horizon)||r.values.length!==r.horizon+1))return false;
 if([models.yearReview,models.yearFollow].includes(r.model)&&
    (!validStability(r.stability,r.cross?.cases)||r.values.length!==11||!r.publicationDay))return false;
 if(r.model===models.yearReview&&(r.rolling!=='reviewed'||r.date!=='2026-12-28'||r.reviewed!=='2026-12-29'))return false;
 if([models.jointDecline,models.rollingDecline,models.yearFollow].includes(r.model)&&!r.cross?.downside)return false;
 if([models.rollingDecline,models.yearFollow].includes(r.model)&&(r.rolling!=='history'||r.date<='2026-12-28'||!r.publicationDay||r.reviewed))return false;
 const start=reviewStart(r.model);
 if(start&&(!valuationWindow(new Date(r.created))||r.availableAt!==start||
    r.date!=='2026-12-28'||!Array.isArray(r.inputs)||!r.inputs.includes('nasdaq100_forward_pe')))return false;
 if([models.memoryConfirmation,models.jointDecline].includes(r.model)&&!r.inputs.includes('dram_price'))return false;
 if(r.publicationDay!=null&&r.publicationDay!==r.created.slice(0,10))return false;
 if(r.reviewed!=null&&r.reviewed!==r.created.slice(0,10))return false;
 return r.availableAt==null||Date.parse(r.availableAt)<=Date.parse(r.created);
}
export function readIssues(raw){
 let data;
 try{data=JSON.parse(raw??'[]');}catch{return {records:[],rejected:1};}
 return resolveIssues(data);
}
function receiptId(r){
 return JSON.stringify([r.symbol,r.model,r.date,r.horizon,r.created]);
}
// A restored timestamp must not open a second settlement for one forecast.
const issueGroup=r=>JSON.stringify([r.symbol,r.model,r.date,r.horizon]);
function receiptIndex(saved){
 const times=new Map(),damaged=new Set();
 let unidentified=0;
 for(const key of Object.keys(saved)){
  let fields;
  try{fields=JSON.parse(key);}catch{unidentified++;continue;}
  if(!Array.isArray(fields)||fields.length<4||!['NDX','SPX'].includes(fields[0])||
     typeof fields[1]!=='string'||!fields[1].trim()||!validDay(fields[2])||
     ![10,30,...horizons].includes(fields[3])){unidentified++;continue;}
  const group=JSON.stringify(fields.slice(0,4));
  const value=saved[key];
  // A malformed or re-encoded key can hide an existing first settlement.
  // Never write a replacement under the canonical key for this group.
  if(fields.length!==5||!timestampDay(fields[4])||JSON.stringify(fields)!==key||
     !value||typeof value!=='object'||Array.isArray(value)||!price(value.close)||
     !validDay(value.date)||!timestampDay(value.checked)){
   damaged.add(group);
   continue;
  }
  if(!times.has(group))times.set(group,new Set());
  times.get(group).add(fields[4]);
 }
 return {times,damaged,unidentified};
}
// Freeze one role per stable tracker id. No reconstruction from current inputs.
// Sorting makes display order and the order of restored groups irrelevant.
const roleIds=trackerDefinitions.map(v=>v.id).sort();
const roleCode={'직접 입력':'D','참고':'R','보류':'H'};
function issuedRoleCode(r){
 const rows=issuedRoles(r);
 if(!rows)return null;
 const byId=new Map(rows.map(v=>[v.id,roleCode[v.role]]));
 return roleIds.map(id=>byId.get(id)).join('');
}
// CRC-32 detects accidental changes in restored paths without duplicating up
// to 241 prices in localStorage. It is not an authenticity check.
function pathCheck(values){
 let crc=0xffffffff;
 for(const byte of new TextEncoder().encode(JSON.stringify(values))){
  crc^=byte;
  for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
 }
 return (crc^0xffffffff)>>>0;
}
// Roles alone cannot detect a changed report date, source or estimate label.
// Include auxiliary sources such as GC=F without counting them as tracker ids.
function evidenceCheck(r){
 const roles=issuedRoles(r);
 if(!roles)return null;
 const sources=r.roleSnapshot.sources;
 return pathCheck([roles.map(v=>[v.id,v.role,v.reason]).sort(([a],[b])=>a<b?-1:a>b?1:0),
  Object.keys(sources).sort().map(id=>[id,sources[id]]),
  Array.isArray(r.evidence)?r.evidence.map(v=>[v.id,v.date,v.previousDate,v.source,v.estimated,
   v.reportEstimate,v.scenario,v.sign,v.strength,v.display,v.description]):null]);
}
// Each bit position refers to the same historical case for all inputs.
// Counts alone cannot detect a changed intersection of comparable cases.
function comparisonStamp(r){
 if(r.model!==models.consensus||!Array.isArray(r.caseMasks)||!r.caseMasks.length)return {};
 const b=r.caseBalance;
 return {comparisonCheck:pathCheck([r.inputs,r.comparisons,r.caseMasks,b?.n,b?.up,b?.down,r.downsideWeight])};
}
function windowStamp(r){
 if(r.model!==models.consensus||!Array.isArray(r.caseWindows)||!r.caseWindows.length)return {};
 return {windowCheck:pathCheck([r.symbol,r.date,r.horizon,r.queryStart,r.caseWindows])};
}
// Anchor the first post-close observation, independent of later revisions.
function maturityCheck(r,v){
 return pathCheck([receiptId(r),v.date,v.close,v.checked]);
}
// Bind the order as well as the quotes. Older logs remain unverified
// until a new quote is observed, never on a read-only restore.
function revisionCheck(r,v){
 if(!Array.isArray(v.revisions))return;
 return pathCheck([maturityCheck(r,v),v.revisions.map(x=>[x?.checked,x?.close])]);
}
// Store only closes. Dates follow the same exchange calendar as evaluate().
function pathSnapshotCheck(r,closes){
 return pathCheck([receiptId(r),closes]);
}
function receiptDifferences(r,receipt,times,damaged){
 const differences=[];
 if(damaged?.has(issueGroup(r)))differences.push({label:'최초 만기 기록 형식 손상 · 원본 확인 필요'});
 if(receipt?.maturityCheck===undefined&&receipt&&validDay(receipt.date)){
  const due=maturityDay(r);
  if(due&&receipt.date!==due)differences.push({label:'이전 기록의 만기 거래일 불일치',saved:receipt.date,current:due});
 }
 if(receipt?.maturityCheck!==undefined&&receipt.maturityCheck!==maturityCheck(r,receipt))
  differences.push({label:'최초 만기일·종가·확인 시각 불일치'});
 else if(receipt?.revisionCheck!==undefined&&receipt.revisionCheck!==revisionCheck(r,receipt))
  differences.push({label:'만기 정정 이력 불일치'});
 if(receipt?.observedCloses!==undefined||receipt?.snapshotCheck!==undefined){
  const closes=receipt.observedCloses;
  if(!Array.isArray(closes)||closes.length!==r.horizon-1||!closes.every(price)||
     receipt.snapshotCheck!==pathSnapshotCheck(r,closes))
   differences.push({label:'최초 중간 종가 저장값 불일치'});
 }
 if(r.pathCheck!==undefined||receipt?.pathCheck!==undefined){
  const current=pathCheck(r.values);
  if(r.pathCheck!==undefined&&r.pathCheck!==current)
   differences.push({label:'발행 당시 전망 경로 불일치'});
  else if(receipt?.pathCheck!==undefined&&receipt.pathCheck!==current&&
          receipt.issuePrices?.[0]===r.values[0]&&receipt.issuePrices?.[1]===r.values.at(-1))
   differences.push({label:'최초 만기 대조 이후 중간 전망 경로 변경'});
 }
 for(const time of times.get(issueGroup(r))??[]){
  if(time!==r.created)differences.push({label:'발행 시각',saved:time,current:r.created});
 }
 // Older receipts have no independent copy. Never reconstruct it on restore.
 if(receipt?.issueRoles!==undefined){
  const prior=receipt.issueRoles,current=issuedRoleCode(r);
  if(typeof prior!=='string'||prior.length!==roleIds.length||/[^DRH]/.test(prior))
   differences.push({label:'최초 지표 역할 형식 확인 필요'});
  else if(!current)differences.push({label:'발행 당시 47개 지표 역할 확인 필요'});
  else if(prior!==current){
   const name={D:'직접 입력',R:'참고',H:'보류'};
   roleIds.forEach((id,i)=>{
    if(prior[i]===current[i])return;
    const label=trackerDefinitions.find(d=>d.id===id).label;
    differences.push({label:'발행 지표 역할 변경 · '+label,saved:name[prior[i]],current:name[current[i]]});
   });
  }
 }
 if(r.evidenceCheck!==undefined||receipt?.evidenceCheck!==undefined){
  const current=evidenceCheck(r);
  if(current===null||r.evidenceCheck!==undefined&&current!==r.evidenceCheck||
     receipt?.evidenceCheck!==undefined&&current!==receipt.evidenceCheck)
   differences.push({label:'발행 당시 지표 출처·근거 불일치'});
 }
 if(r.comparisonCheck!==undefined||receipt?.comparisonCheck!==undefined){
  const {comparisonCheck}=comparisonStamp(r);
  if(r.comparisonCheck!==undefined&&r.comparisonCheck!==comparisonCheck||
     receipt?.comparisonCheck!==undefined&&receipt.comparisonCheck!==comparisonCheck)
   differences.push({label:'발행 당시 지표별 비교 사례 불일치'});
 }
 if(r.windowCheck!==undefined||receipt?.windowCheck!==undefined||r.caseWindows!==undefined){
  const {windowCheck}=windowStamp(r);
  if(windowCheck===undefined||r.windowCheck!==windowCheck||
     receipt?.windowCheck!==undefined&&receipt.windowCheck!==windowCheck)
   differences.push({label:'발행 당시 유사사례 기간 불일치'});
 }
 // Check identity before the first maturity receipt exists, too.
 if(r.identityCheck!==undefined&&r.identityCheck!==pathCheck([receiptId(r)]))
  differences.push({label:'발행 시각·지수·모델·기간 저장값 불일치'});
 const pair=receipt?.issuePrices;
 if(pair!==undefined){
  if(!Array.isArray(pair)||pair.length!==2||!pair.every(price))differences.push({label:'발행값 형식 확인 필요'});
  else for(const [i,label,current] of [[0,'기준 종가',r.values[0]],[1,'만기 전망값',r.values.at(-1)]]){
   if(pair[i]!==current)differences.push({label,saved:pair[i],current});
  }
 }
 return differences;
}
export function readStoredIssues(store){
 const parsed=readIssues(store.getItem(archiveKey));
 let saved;
 try{saved=JSON.parse(store.getItem(archiveKey+'.maturity')??'{}');}catch{saved=null;}
 if(!saved||typeof saved!=='object'||Array.isArray(saved))
  return {...parsed,records:[],conflicts:[],receiptError:true};
 const conflicts=[],records=[],{times,damaged,unidentified}=receiptIndex(saved);
 let legacyReceipts=0;
 for(const r of parsed.records){
  const receipt=saved[receiptId(r)],differences=receiptDifferences(r,receipt,times,damaged);
  if(differences.length)conflicts.push({...r,differences});
  else{
   if(receipt&&receipt.issuePrices===undefined)legacyReceipts++;
   records.push(r);
  }
 }
 // Missing issues cannot be reconstructed from the outcome alone.
 const known=new Set(parsed.records.map(issueGroup)),unmatched=[];
 for(const [group,dates] of times){
  if(known.has(group))continue;
  const [symbol,model,date,horizon]=JSON.parse(group);
  if(!['NDX','SPX'].includes(symbol)||!Object.values(models).includes(model)||
     typeof date!=='string'||!validDay(date)||!horizons.includes(horizon))continue;
  for(const created of dates)unmatched.push({symbol,model,date,horizon,created});
 }
 return {...parsed,records,conflicts,legacyReceipts,...(unidentified?{unidentified}:{}),...(unmatched.length?{unmatched}:{})};
}

// JSON object key order can change on backup. Preserve array order, since
// positions bind the tracker inputs to their comparison counts and masks.
function snapshotText(value){
 return JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)
  ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
}
function resolveIssues(data){
 if(!Array.isArray(data))return {records:[],rejected:1};
 const eligible=data.filter(r=>validIssue(r)&&['NDX','SPX'].includes(r.symbol)&&
  typeof r.model==='string'&&r.model.trim()&&
  (r.evidence==null||Array.isArray(r.evidence)&&r.evidence.every(v=>v&&typeof v==='object')));
 // A restored archive can contain multiple copies or recalculations.
 // Never replace an ambiguous first issue with a later, more convenient one.
 const first=new Map();
 for(const r of eligible){
  const key=JSON.stringify([r.symbol,r.model,r.date,issueHorizon(r)]);
  const entry=first.get(key);
  if(!entry||r.created<entry.record.created)first.set(key,{record:r,conflict:false});
  else if(r.created===entry.record.created&&
   (r.values.length!==entry.record.values.length||r.values.some((v,i)=>v!==entry.record.values[i])))entry.conflict=true;
  // An identical forecast can have conflicting inputs in restored copies.
  // Keep prices for settlement, but never select one copy's rationale by order.
  if(entry&&horizons.includes(r.horizon)&&r.created===entry.record.created&&['directIds','roleSnapshot','inputs','evidence'].some(
   key=>snapshotText(r[key])!==snapshotText(entry.record[key]))){
   entry.record={...entry.record,directIds:undefined,roleSnapshot:undefined,inputs:undefined,evidence:undefined,inputConflict:true};
  }
  if(entry&&r.created===entry.record.created&&JSON.stringify(r.previousIssue)!==JSON.stringify(entry.record.previousIssue))
   entry.record={...entry.record,previousIssue:null,previousConflict:true};
  if(entry&&r.created===entry.record.created&&(r.queryStart!==entry.record.queryStart||
     JSON.stringify(r.caseWindows)!==JSON.stringify(entry.record.caseWindows)))
   entry.record={...entry.record,caseWindows:undefined,queryStart:undefined,windowCheck:r.windowCheck??entry.record.windowCheck};
  if(entry&&r.created===entry.record.created&&JSON.stringify(r.caseMasks)!==JSON.stringify(entry.record.caseMasks))
   entry.record={...entry.record,caseMasks:undefined};
  if(entry&&r.created===entry.record.created&&JSON.stringify(r.comparisons)!==JSON.stringify(entry.record.comparisons))
   entry.record={...entry.record,comparisons:undefined};
  if(entry&&r.created===entry.record.created&&JSON.stringify(r.blockRank)!==JSON.stringify(entry.record.blockRank))
   entry.record={...entry.record,blockRank:undefined};
  if(entry&&r.created===entry.record.created&&JSON.stringify(r.startRisk)!==JSON.stringify(entry.record.startRisk))
   entry.record={...entry.record,startRisk:undefined};
  if(entry&&r.created===entry.record.created&&JSON.stringify(r.rankWindow)!==JSON.stringify(entry.record.rankWindow))
   entry.record={...entry.record,rankWindow:undefined};
  if(entry&&r.created===entry.record.created&&r.downsideWeight!==entry.record.downsideWeight)
   entry.record={...entry.record,downsideWeight:undefined};
  if(entry&&r.created===entry.record.created&&snapshotText(r.caseBalance)!==snapshotText(entry.record.caseBalance))
   entry.record={...entry.record,caseBalance:undefined};
  if(entry&&r.created===entry.record.created&&JSON.stringify(r.periodRank)!==JSON.stringify(entry.record.periodRank)){
   // Keep an unambiguous forecast even if restored copies disagree on its rank.
   entry.record={...entry.record,periodRank:undefined};
  }
 }
 const records=[...first.values()].filter(v=>!v.conflict).map(v=>v.record);
 const duplicates=eligible.length-records.length;
 return {records,rejected:data.length-eligible.length,...(duplicates?{duplicates}:{})};
}
export function reviewCandidates(records){
 const stored=new Set(records.filter(r=>horizons.includes(r.horizon)&&!lateIssue(r)).map(r=>r.model));
 return [...candidates,...researchIds.filter(id=>id!=='institution'&&!candidates.includes(id)&&stored.has(models[id]))];
}

export function record(symbol,rows,now=new Date(),result=forecast(rows),inputIssues={},items){
 return recordBatch(symbol,rows,now,[result],inputIssues,items)[0];
}

function eligibleEdition(result,now){
 const {estimates}=result;
 if(!estimates.length)return false;
 const start=reviewStart(models[result.model]);
 if(start&&(!valuationWindow(now)||+now<Date.parse(start)||result.coverage?.adjustment?.availableAt!==start||
    !result.coverage.used.some(r=>r.valuationProxy)))return false;
 const edition=result.coverage?.adjustment;
 if(result.coverage?.publicationDay&&result.coverage.publicationDay!==now.toISOString().slice(0,10))return false;
 if(edition&&(edition.reviewed!==now.toISOString().slice(0,10)||!(Date.parse(edition.availableAt)<=now.getTime())))return false;
 if(['memoryConfirmation','jointDecline'].includes(result.model)&&!result.coverage.used.some(r=>r.id==='dram_price'&&r.confirmation?.pairs?.length===2))return false;
 return true;
}

// Save one index refresh atomically. A storage failure must not leave a
// partial set of candidates when their common performance is compared.
export function recordBatch(symbol,rows,now,projections,inputIssues={},items,pairedSeconds=false){
 const eligible=projections.map(result=>eligibleEdition(result,now));
 if(!eligible.some(Boolean))return projections.map(()=>undefined);
 const raw=localStorage.getItem(archiveKey)??'[]';
 const records=JSON.parse(raw);
 if(!Array.isArray(records))throw Error('발행 기록 형식 확인 필요');
 const previous=records.length;
 const originals=resolveIssues(records).records;
 const statuses=projections.map((result,i)=>{
  if(!eligible[i])return;
  // In comparison mode the winners arrive first. If the winner was already
  // issued or failed validation, do not create an orphan runner-up.
  if(pairedSeconds){
   const h=result.estimates.length;
   const rank=freezeRank(symbol,h,result.model,rows.at(-1).date);
   if(rank?.rank===2&&!records.slice(previous).some(r=>r.horizon===h&&r.periodRank?.rank===1))return 'unpaired';
  }
  return appendIssue(records,symbol,rows,now,result,inputIssues,items);
 });
 // Preserve the displayed lineup only for a complete new issue at one instant.
 const lineup=candidates.map(id=>models[id]);
 const fresh=records.slice(previous);
 let rules=[];
 try{
  const data=JSON.parse(localStorage.getItem(alertKey)??'[]');
  if(Array.isArray(data))rules=data.filter(c=>['pathFloor','pathFloor2','reboundDrop'].includes(c?.kind)&&!c.paused&&c.symbol===symbol&&
   Number.isFinite(c.threshold)&&c.threshold>0);
 }catch{ /* Damaged alert settings must not prevent recording a forecast. */ }
 for(const r of fresh){
  if(horizons.includes(r.horizon))r.identityCheck=pathCheck([receiptId(r)]);
  if(r.roleSnapshot&&!lateIssue(r)){
   const prior=previousIssue(originals,r);
   r.previousIssue=prior?{date:prior.date,created:prior.created}:null;
  }
  const limits=[...new Set(rules.filter(c=>c.kind==='reboundDrop'&&c.horizon===r.horizon&&c.model===r.model).map(c=>c.threshold))];
  if(limits.length)r.reboundThresholds=limits;
 }
 for(const h of horizons){
  const batch=fresh.filter(r=>r.horizon===h&&lineup.includes(r.model));
  if(batch.length===3&&new Set(batch.map(r=>r.model)).size===3)
   for(const r of batch){
    r.lineup=lineup;
    for(const [kind,key] of [['pathFloor','floorThresholds'],['pathFloor2','confirmedThresholds']]){
     const thresholds=[...new Set(rules.filter(c=>c.kind===kind&&c.horizon===h).map(c=>c.threshold))];
     if(thresholds.length)r[key]=thresholds;
    }
   }
 }
 if(records.length!==previous)localStorage.setItem(archiveKey,JSON.stringify(records));
 return statuses;
}

function appendIssue(records,symbol,rows,now,result,inputIssues,items){
 const {actual,estimates}=result;
 const edition=result.coverage?.adjustment;
 const base=actual.at(-1);
 if(!base||base.date!==rows.at(-1)?.date||base.close!==rows.at(-1)?.close||
    !price(base.close)||!estimates.every(v=>price(v.close))||now.toISOString().slice(0,10)<base.date)return;

 const model=models[result.model];
 const values=[base.close,...estimates.map(p=>p.close)];
 const horizon=estimates.length;
 const original=records.find(r=>validIssue(r)&&issueHorizon(r)===(horizons.includes(horizon)?horizon:10)&&r.model===model&&r.symbol===symbol&&r.date===base.date);
 if(original){
  if(original.values.length!==values.length||values.some((v,i)=>v!==original.values[i]))return 'recalculated';
  return;
 }
 if(horizons.includes(horizon)){
  if(!closedBy(base.date,now.toISOString()))return 'beforeClose';
  const next=nextIndexSession(base.date);
  if(!next||now.toISOString()>=next+'T17:00:00.000Z')return 'expired';
 }
 // Freeze only the public display value, never the history or account rows.
 const evidence=result.coverage?.used.map(input=>{
  const {id,label,date,previousDate,source,estimated,description,scenario,reportEstimate,partial,mix,valuationProxy,sign,strength,firstOnly}=input;
  const display=result.model==='consensus'?issuedValue(input):'';
  return {id,label,date,previousDate,source,estimated,description,scenario,reportEstimate,partial,mix,valuationProxy,sign,strength,firstOnly,...(display?{display}:{})};
 });
 const warnings=result.model==='consensus'?[...new Set(Object.values(inputIssues))]:[];
 const roles=horizons.includes(horizon)?modelRoles(symbol,result.model,result):undefined;
 const directIds=roles?.filter(v=>v.role==='직접 입력').map(v=>v.id);
 const roleSnapshot=roles&&items?freezeRoles(roles,inputEvidence(symbol,result,items)):undefined;
 const check=roleSnapshot?evidenceCheck({roleSnapshot,directIds,evidence}):null;
 const periodRank=freezeRank(symbol,horizon,result.model,base.date);
 const comparisons=result.model==='consensus'?result.coverage?.used.map(v=>v.comparable):undefined;
 const inputs=result.coverage?.used.map(r=>r.id);
 const caseMasks=comparisons?result.coverage.caseMasks:undefined;
 const stamp=comparisonStamp({model,inputs,comparisons,caseMasks,caseBalance:result.caseBalance,downsideWeight:result.downsideWeight});
 const windows=result.coverage?.caseWindows;
 const period=windows?{caseWindows:windows,queryStart:actual[0].date}:{};
 records.push({symbol,model,periodRank,comparisons,caseMasks,...stamp,...period,...windowStamp({symbol,model,horizon,date:base.date,...period}),blockRank:freezeBlockRank(symbol,horizon,result.model,base.date),startRisk:freezeStartRisk(symbol,horizon,model,base.date),rankWindow:rankWindow(symbol,horizon,result.model,base.date),caseBalance:result.caseBalance,downsideWeight:result.downsideWeight,directIds,roleSnapshot,...(check!=null?{evidenceCheck:check}:{}),trend20:trendAnchor(rows),...(horizons.includes(horizon)?{horizon,pathCheck:pathCheck(values)}:{}),inputSchema:1,evidence,...(warnings.length?{warnings}:{}),stability:result.coverage?.stability,cross:result.coverage?.cross,events:result.coverage?.events,rolling:result.coverage?.rolling,availableAt:edition?.availableAt,reviewed:edition?.reviewed,publicationDay:result.coverage?.publicationDay,inputs,date:base.date,created:now.toISOString(),values});
}
// Pin the comparison to the preceding issue known at save time. Restoring
// an older archive must not silently move the baseline of an existing alert.
export function previousIssue(records,current){
 const pinned=current.previousIssue;
 if(pinned===null||current.previousConflict)return;
 const prior=records.filter(r=>r.symbol===current.symbol&&r.model===current.model&&
  r.horizon===current.horizon&&r.date<current.date&&!lateIssue(r)&&
  (pinned===undefined||r.date===pinned.date&&r.created===pinned.created))
  .sort((a,b)=>b.date.localeCompare(a.date))[0];
 if(prior&&prior.created<current.created)return prior;
}

export function beforeCloseIssues(records){
 return records.filter(r=>horizons.includes(r.horizon)&&!closedBy(r.date,r.created));
}

export function lateIssue(record,next){
 const date=nextIndexSession(record.date)??next?.date;
 return horizons.includes(record.horizon)&&(!closedBy(record.date,record.created)||
  !!date&&record.created>=date+'T17:00:00.000Z');
}

export function evaluate(record,rows){
 if(!validIssue(record)||record.pathCheck!==undefined&&record.pathCheck!==pathCheck(record.values))return [];
 const start=rows.findIndex(r=>r.date===record.date);
 if(start<0||rows[start].close!==record.values[0])return [];
 // A delayed reconstruction is not a full-horizon forecast.
 if(lateIssue(record,rows[start+1]))return [];
 const results=[];
 for(let i=1;i<record.values.length&&rows[start+i];i++){
  const {date,close}=rows[start+i];
  if(!consecutiveIndexCloses(rows[start+i-1],rows[start+i],7))break;
  if(horizons.includes(record.horizon)&&nextIndexSession(rows[start+i-1].date)!==date)break;
  // Only score closes still in the future at issue. A conservative cutoff
  // precedes both standard-time and daylight-time US regular closes.
  if(record.created>=date+'T17:00:00.000Z')continue;
  const predicted=record.values[i],base=record.values[0];
  const direction=Math.sign(predicted-base),actual=Math.sign(close-base);
  results.push({i,date,close,predicted,direction,actual,correct:direction===actual,error:100*(predicted/close-1)});
 }
 return results;
}

const knownIds=new Set(trackerDefinitions.map(d=>d.id));
// This compares the frozen input list and edition metadata only. It does
// not certify identical numeric values or equal times of issue.
function inputKey(r){
 const {inputs,evidence}=r;
 if(!Array.isArray(inputs)||!inputs.length||!Array.isArray(evidence)||inputs.length!==evidence.length||
    new Set(inputs).size!==inputs.length||!inputs.every(id=>knownIds.has(id)))return null;
 const byId=new Map(evidence.map(v=>[v?.id,v]));
 const values=[];
 for(const id of [...inputs].sort()){
  const e=byId.get(id);
  if(!e?.source||typeof e.source!=='string'||typeof e.estimated!=='boolean'||!e.date||typeof e.date!=='string')return null;
  values.push([id,e.source,e.date,e.previousDate,e.estimated,!!e.mix,!!e.scenario,!!e.reportEstimate]);
 }
 return JSON.stringify([r.publicationDay,r.reviewed,r.rolling,values]);
}

// Compare only issued predictions with an observable close on both sides.
// The trend filter describes the published history through the base close.
export function issuedBins(archive,history,{symbol,model,peer=null,horizon=10,trend='all',paired=false,sameInputs=false,compareHold=false}){
 const bins=new Map(),observed=new Map(),seen=new Set();
 const dates=new Map(history.map((r,i)=>[r.date,i]));
 for(const r of archive){
  if(issueHorizon(r)!==horizon||r.symbol!==symbol||!(r.model===model||r.model===peer))continue;
  const i=dates.get(r.date);
  if(i==null)continue;
  if(trend!=='all'){
   if(i<20)continue;
   const rows=history.slice(i-20,i+1);
   if(rows.some((v,j)=>!price(v.close)||!validDay(v.date)||j&&
     (v.breakBefore||v.date<=rows[j-1].date||Date.parse(v.date)-Date.parse(rows[j-1].date)>7*86400000)))continue;
   if(String(Math.sign(rows[20].close-rows[0].close))!==trend)continue;
  }
  const key=JSON.stringify([r.model,r.date]);
  if(seen.has(key))continue;
  seen.add(key);
  const input=peer&&sameInputs?inputKey(r):null;
  if(peer&&sameInputs&&!input)continue;
  const results=evaluate(r,history);
  for(const v of results){
   const key=JSON.stringify([r.date,v.date,v.i,input]);
   const pair=observed.get(key)??{};
   if(r.model===model){
    pair.selected=v;
    if(compareHold)pair.hold=100*Math.abs(r.values[0]/v.close-1);
   }
   if(r.model===peer)pair.other=v;
   observed.set(key,pair);
  }
 }
 for(const {selected:v,other,hold} of observed.values()){
  if(!v||peer&&!other)continue;
  const b=bins.get(v.i)??{count:0,hits:0,error:0};
  b.count++;b.hits+=Number(v.correct);b.error+=Math.abs(v.error);
  if(compareHold)b.holdError=(b.holdError??0)+hold;
  if(paired&&peer){
   const comparison=b.comparison??={wins:0,losses:0,ties:0,peerHits:0,peerError:0};
   const difference=Math.abs(v.error)-Math.abs(other.error);
   comparison[Math.abs(difference)<1e-10?'ties':difference<0?'wins':'losses']++;
   comparison.peerHits+=Number(other.correct);
   comparison.peerError+=Math.abs(other.error);
  }
  bins.set(v.i,b);
 }
 return [...bins].sort(([a],[b])=>a-b);
}

// Calendar estimate only. Scoring requires observed consecutive closes.
export function maturityDay(record){
 if(!horizons.includes(record.horizon))return null;
 let day=record.date;
 for(let i=0;i<record.horizon&&day;i++)day=nextIndexSession(day);
 return day;
}

export function approachingMaturity(record,rows){
 if(!rows?.length||!validIssue(record)||!horizons.includes(record.horizon))return false;
 const next=nextIndexSession(rows.at(-1).date);
 return !!next&&next===maturityDay(record)&&evaluate(record,rows).at(-1)?.i===record.horizon-1;
}

// Group forecasts only when the entire observed path reaches the latest close.
export function pendingMaturities(records,indices){
 const groups=new Map();
 for(const r of records){
  const rows=indices.get(r.symbol);
  if(!rows?.length||!validIssue(r)||!horizons.includes(r.horizon)||lateIssue(r))continue;
  const latest=rows.at(-1);
  if(r.date>latest.date||r.date===latest.date&&r.values[0]!==latest.close)continue;
  const last=r.date===latest.date?{i:0,date:r.date}:evaluate(r,rows).at(-1);
  if(last?.date!==latest.date||last.i>=r.horizon)continue;
  const key=[r.symbol,r.date,r.horizon].join('/');
  if(!groups.has(key)){
   const due=maturityDay(r);
   if(!due||due<=latest.date)continue;
   groups.set(key,{symbol:r.symbol,date:r.date,horizon:r.horizon,due,remaining:r.horizon-last.i,models:new Set()});
  }
  groups.get(key).models.add(r.model);
 }
 return [...groups.values()].sort((a,b)=>a.due.localeCompare(b.due));
}

// Only flag a gap after a later published close demonstrates that a
// scheduled session is missing. Never infer a price from the calendar.
// Report a missing or revised base separately from a gap after issuance.
// Never substitute a new base into the original path.
export function issueBlock(r,rows,now=new Date()){
 const last=rows?.at(-1);
 if(!last||!validIssue(r)||!horizons.includes(r.horizon)||lateIssue(r)||
    r.created>now.toISOString()||last.date<r.date||last.date>now.toISOString().slice(0,10))return null;
 const base=rows.find(v=>v.date===r.date);
 if(!base)return r.date+' 발행 기준 종가가 현재 게시 구간에 없음';
 if(base.close!==r.values[0])return r.date+' 기준 종가 불일치 · 발행 '+r.values[0]+' / 현재 '+base.close;
 const gap=maturityGap(r,rows);
 return gap?gap+'부터 연속 종가 확인 필요':null;
}

export function maturityGap(r,rows,results){
 const latest=rows?.at(-1)?.date;
 if(!latest||!validIssue(r)||!horizons.includes(r.horizon)||lateIssue(r))return null;
 const base=rows.find(v=>v.date===r.date);
 if(!base||base.close!==r.values[0])return null;
 const last=(results??evaluate(r,rows)).at(-1);
 if(last?.i===r.horizon)return null;
 const expected=nextIndexSession(last?.date??r.date);
 return expected&&expected<=latest?expected:null;
}

// A date-stamped intraday row is not a maturity close. Reuse the
// publication calendar including early closes and NY daylight saving.
export function closedBy(date,stamp){
 const day=timestampDay(stamp);
 if(!day||!validDay(date))return false;
 if(day!==date)return day>date;
 return closeBoundaryDay(new Date(Date.parse(stamp)+1).toISOString())>date;
}

// Only completed intermediate sessions, excluding both base and maturity.
function interimErrors(r,points){
 if(points.length!==r.horizon||points.at(-1).date!==maturityDay(r))return null;
 const path=points.slice(0,-1);
 let total=0,hold=0,worst=path[0];
 for(const v of path){
  total+=Math.abs(v.error);
  hold+=100*Math.abs(r.values[0]/v.close-1);
  if(Math.abs(v.error)>Math.abs(worst.error))worst=v;
 }
 return {n:path.length,observedCheck:pathCheck(path.map(v=>[v.date,v.close])),...baselinePath(r.values[0],path),
  error:total/path.length,hold:hold/path.length,
  date:worst.date,close:worst.close,predicted:worst.predicted};
}
function validInterim(r,v){
 if(v?.observedCheck!==undefined&&(!Number.isInteger(v.observedCheck)||v.observedCheck<0||v.observedCheck>0xffffffff))return false;
 if(v&&v.belowDays!==undefined){
  if(!Number.isInteger(v.belowDays)||v.belowDays<0||v.belowDays>r.horizon-1||
     (v.belowDays===0?v.firstBelow!==null:!validDay(v.firstBelow)))return false;
  const end=maturityDay(r);
  if(v.firstRecovery!==null&&!(v.firstBelow&&validDay(v.firstRecovery)&&v.firstRecovery>v.firstBelow&&v.firstRecovery<end))return false;
  if(v.firstRelapse!==null&&!(v.firstRecovery&&validDay(v.firstRelapse)&&v.firstRelapse>v.firstRecovery&&v.firstRelapse<end&&v.belowDays>=2))return false;
 }
 return v&&(v.firstBelow==null||validDay(v.firstBelow)&&v.firstBelow>r.date&&v.firstBelow<maturityDay(r))&&v.n===r.horizon-1&&price(v.close)&&price(v.predicted)&&
  validDay(v.date)&&v.date>r.date&&v.date<maturityDay(r)&&
  [v.error,v.hold].every(x=>Number.isFinite(x)&&x>=0);
}

// Retain the first reported maturity even after price corrections.
export function settleIssues(store,records,indices,now=new Date(),{readOnly=false}={}){
 const key=archiveKey+'.maturity';
 const results=JSON.parse(store.getItem(key)??'{}');
 if(!results||Array.isArray(results)||typeof results!=='object')throw Error('만기 기록 형식 확인 필요');
 const list=[],{times,damaged,unidentified}=receiptIndex(results);
 let changed=false;
 for(const r of records){
  if(!horizons.includes(r.horizon)||!validIssue(r)||lateIssue(r)||r.created>now.toISOString())continue;
  const id=receiptId(r);
  // An unreadable key may already hold the first close for this issue.
  // Keep readable receipts usable, without replacing unlinked outcomes.
  if((readOnly||unidentified)&&!results[id])continue;
  const points=evaluate(r,indices.get(r.symbol)??[]),last=points.at(-1);
  const old=results[id];
  if(receiptDifferences(r,old,times,damaged).length)continue;
  // Legacy saves could capture an intraday quote. Preserve that record
  // intact and prefer its first genuine post-close correction if present.
  if(old&&old.date===maturityDay(r)&&price(old.close)&&timestampDay(old.checked)===old.date&&
     !closedBy(old.date,old.checked)&&closedBy(old.date,now.toISOString())){
   const edits=old.revisions??[];
   if(!Array.isArray(edits)||edits.some((v,i)=>!price(v?.close)||!timestampDay(v.checked)||
      Date.parse(v.checked)<Date.parse((edits[i-1]??old).checked)))throw Error('만기 변경 이력 확인 필요');
   const index=edits.findIndex(v=>closedBy(old.date,v.checked));
   if(index>=0){
    const first=edits[index];
    if(Date.parse(first.checked)>+now)continue;
    results[id]={date:old.date,close:first.close,checked:first.checked,revisions:edits.slice(index+1),beforeClose:old};
   }else if(last?.i===r.horizon&&last.date===old.date){
    results[id]={date:last.date,close:last.close,checked:now.toISOString(),beforeClose:old};
   }else continue;
   if(old.pathCheck!==undefined)results[id].pathCheck=old.pathCheck;
   if(old.windowCheck!==undefined)results[id].windowCheck=old.windowCheck;
   if(old.comparisonCheck!==undefined)results[id].comparisonCheck=old.comparisonCheck;
   if(old.evidenceCheck!==undefined)results[id].evidenceCheck=old.evidenceCheck;
   if(old.issueRoles!==undefined)results[id].issueRoles=old.issueRoles;
   if(old.issuePrices)results[id].issuePrices=old.issuePrices;
   results[id].maturityCheck=maturityCheck(r,results[id]);
   changed=true;
  }
  if(!results[id]&&last?.i===r.horizon&&closedBy(last.date,now.toISOString())){
   const low=interimLow(r.values[0],points.slice(0,-1));
   times.set(issueGroup(r),new Set([r.created]));
   const issueRoles=issuedRoleCode(r);
   const observedCloses=points.slice(0,-1).map(v=>v.close);
   results[id]={observedCloses,snapshotCheck:pathSnapshotCheck(r,observedCloses),...windowStamp(r),...comparisonStamp(r),pathCheck:pathCheck(r.values),...(issueRoles?{issueRoles,evidenceCheck:evidenceCheck(r)}:{}),interim:interimErrors(r,points),issuePrices:[r.values[0],r.values.at(-1)],date:last.date,close:last.close,checked:now.toISOString(),low:{date:low.date,close:low.close}};
   results[id].maturityCheck=maturityCheck(r,results[id]);
   changed=true;
  }
  const frozen=results[id];
  if(!frozen||!validReceipt({...frozen,record:r})||
     Date.parse(frozen.checked)>+now)continue;
  // Keep the first receipt immutable. Only record a change observed at the
  // same maturity, including a return to the original quote.
  const revisions=frozen.revisions??[];
  if(!Array.isArray(revisions))throw Error('만기 변경 이력 확인 필요');
  let previous=frozen;
  for(const revision of revisions){
   if(!price(revision?.close)||typeof revision.checked!=='string'||
      !timestampDay(revision.checked)||Date.parse(revision.checked)<Date.parse(previous.checked))
    throw Error('만기 변경 시각·종가 확인 필요');
   previous=revision;
  }
  if(last?.i===r.horizon&&last.date===frozen.date&&last.close!==previous.close&&
     +now>=Date.parse(previous.checked)){
   revisions.push({close:last.close,checked:now.toISOString()});
   frozen.revisions=revisions;
   frozen.revisionCheck=revisionCheck(r,frozen);
   changed=true;
  }
  const saved=frozen.low;
  const low=saved&&validDay(saved.date)&&saved.date>r.date&&saved.date<frozen.date&&price(saved.close)
   ?interimLow(r.values[0],[saved]):null;
  // Recheck the path separately: a revised low need not change the maturity.
  const currentLow=low&&last?.i===r.horizon&&last.date===frozen.date
   ?interimLow(r.values[0],points.slice(0,-1)):null;
  const changedLow=currentLow&&(low.date!==currentLow.date||low.close!==currentLow.close)?currentLow:null;
  const interim=validInterim(r,frozen.interim)?frozen.interim:null;
  const current=interim&&interimErrors(r,points);
  const changedInterim=current&&Object.keys(current).some(k=>Object.hasOwn(interim,k)&&current[k]!==interim[k])?current:null;
  const observedChanged=interim?.observedCheck!==undefined&&!!current&&current.observedCheck!==interim.observedCheck;
  const pathEdits=current&&frozen.observedCloses?frozen.observedCloses.flatMap((initial,i)=>{
   const {date,close}=points[i];
   return initial===close?[]:[{date,initial,close}];
  }):null;
  list.push({record:r,pathEdits,revisionsChecked:frozen.revisionCheck!==undefined,maturityCheck:frozen.maturityCheck,interimPending:!!interim&&!current,observedChanged,rolesChecked:frozen.issueRoles!==undefined,interim,changedInterim,beforeClose:frozen.beforeClose?.checked,revisions:revisions.filter(v=>Date.parse(v.checked)<=+now),low,changedLow,date:frozen.date,close:frozen.close,checked:frozen.checked,predicted:r.values.at(-1),
   status:last?.i!==r.horizon?'재대조 보류':last.date!==frozen.date||last.close!==frozen.close?'게시값 변경':'일치'});
 }
 if(changed&&!readOnly)store.setItem(key,JSON.stringify(results));
 return list;
}

export function validReceipt(receipt){
 const {record:r,date,close,checked}=receipt;
 return validIssue(r)&&(receipt.maturityCheck===undefined||receipt.maturityCheck===maturityCheck(r,receipt))&&!receiptDifferences(r,null,new Map()).length&&price(close)&&!lateIssue(r)&&validDay(date)&&date===maturityDay(r)&&
  closedBy(date,checked);
}

// One observation per dated issue, using the first recorded maturity only.
export function maturitySummary(list,{nonOverlapping=false}={}){
 const groups=new Map(),seen=new Set();
 const through=new Map(),samples=new Map();
 const ordered=list.slice().sort((a,b)=>a.record.created.localeCompare(b.record.created));
 for(const receipt of ordered){
  if(!validReceipt(receipt))continue;
  const {record:r,date,close,status,checked,low}=receipt;
  const key=JSON.stringify([r.symbol,r.model,r.horizon]);
  const issue=key+r.date;
  if(seen.has(issue)||nonOverlapping&&r.date<through.get(key))continue;
  through.set(key,date);
  seen.add(issue);
  if(!samples.has(key))samples.set(key,[]);
  samples.get(key).push({asOf:r.date,date,base:r.values[0],predicted:r.values.at(-1),actual:close,low,status});
  const g=groups.get(key)??{symbol:r.symbol,model:r.model,horizon:r.horizon,n:0,hits:0,better:0,tied:0,up:0,upHits:0,predictedDown:0,down:0,downHits:0,downError:0,downHold:0,error:0,hold:0,changes:0};
  const base=r.values[0],predicted=r.values.at(-1);
  g.n++;
  g.up+=Number(close>base);
  const difference=Math.abs(predicted-close)-Math.abs(base-close);
  const depth=inputDepth(r);
  if(depth){
   g.depthN=(g.depthN??0)+1;
   if(depth.joint){
    g.jointN=(g.jointN??0)+1;
    g.jointShort=(g.jointShort??0)+Number(depth.joint.complete<depth.minimum);
    g.thinCases=(g.thinCases??0)+Number(depth.joint.thin>0);
   }
   if(depth.partial.length){
    g.depthPartial=(g.depthPartial??0)+1;
    g.depthLoss=(g.depthLoss??0)+Number(difference>0);
   }
  }
  if(caseWeights(r)&&predicted>base){
   g.riseWeighted=(g.riseWeighted??0)+1;
   g.riseFalls=(g.riseFalls??0)+Number(close<base);
   if(weightWarning(r)){
    g.heavier=(g.heavier??0)+1;
    g.heavierFalls=(g.heavierFalls??0)+Number(close<base);
    g.heavierLoss=(g.heavierLoss??0)+Number(difference>0);
   }
  }
  if(startWarning(r)){
   g.warned=(g.warned??0)+1;
   if(close<base){
    g.warnedFalls=(g.warnedFalls??0)+1;
    g.warnedLoss=(g.warnedLoss??0)+Number(difference>0);
   }
  }
  g.overshoots=(g.overshoots??0)+Number(overshoot(base,predicted,close).lost);
  g.worst=worstMiss(g.worst,r.date,date,base,predicted,close);
  g.better+=Number(difference<0);
  g.tied+=Number(difference===0);
  g.upHits+=Number(close>base&&predicted>base);
  g.predictedDown+=Number(predicted<base);
  if(validBalance(r)){
   g.documented=(g.documented??0)+1;
   if(!r.caseBalance.down&&predicted>base){
    g.noFallRise=(g.noFallRise??0)+1;
    g.noFallMiss=(g.noFallMiss??0)+Number(close<base);
   }
  }
  if(close<base){
   g.down++;
   g.downHits+=Number(predicted<base);
   g.downError+=100*Math.abs(predicted/close-1);
   g.downHold+=100*Math.abs(base/close-1);
  }
  g.hits+=Number(Math.sign(predicted-base)===Math.sign(close-base));
  g.error+=100*Math.abs(predicted/close-1);
  g.hold+=100*Math.abs(base/close-1);
  g.changes+=Number(status!=='일치');
  groups.set(key,g);
 }
 return [...groups].map(([key,g])=>({...g,loss:nonOverlapping?holdLoss(samples.get(key)):null,risk:downside(samples.get(key)),recovered:recoveredSummary(samples.get(key)),error:g.error/g.n,hold:g.hold/g.n,
  downError:g.down?g.downError/g.down:null,downHold:g.down?g.downHold/g.down:null}));
}

// Restrict comparison to origins where all selected models had the same
// base and first recorded close. Do not cherry-pick one of several revisions.
export function commonMaturities(list,names){
 const members=new Set(names),origins=new Map();
 if(members.size<2)return [];
 for(const receipt of list){
  const r=receipt.record;
  if(!members.has(r.model)||!validReceipt(receipt))continue;
  const key=JSON.stringify([r.symbol,r.horizon,r.date]);
  if(!origins.has(key))origins.set(key,new Map());
  const group=origins.get(key);
  const prior=group.get(r.model);
  if(!prior||prior.record.created>r.created)group.set(r.model,receipt);
 }
 const matched=[];
 for(const group of origins.values()){
  if(group.size!==members.size)continue;
  const batch=[...group.values()];
  if(batch.every(v=>v.record.values[0]===batch[0].record.values[0]&&v.close===batch[0].close))
   matched.push(...names.map(name=>group.get(name)));
 }
 return maturitySummary(matched,{nonOverlapping:true});
}

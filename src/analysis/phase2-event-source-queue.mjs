// Prior inventory metadata projection only; no source rights, local existence or present coverage inferred.
import {COLLECTION_ROUTES} from './phase2-source-collection.mjs';
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
export const PRIOR_INVENTORY_REFERENCE='docs/phase2/real-data-inventory-20261215.json';
export const RECOVERED_INDEX_REFERENCE='docs/phase2/recovered-index-evidence-20261215.json';
export const PRIOR_ORIGINAL_CANDIDATES=Object.freeze([{"name":"FRB_H6.csv","indicators":["I01"],"location":"prior_audit_only","source":"Federal Reserve H.6"},{"name":"FRB_H41.csv","indicators":["I02","I05"],"location":"prior_audit_only","source":"Federal Reserve H.4.1"},{"name":"FRB_H41_1.csv","indicators":["I03"],"location":"prior_audit_only","source":"Federal Reserve H.4.1"},{"name":"FRB_H41_2.csv","indicators":["I03"],"location":"prior_audit_only","source":"Federal Reserve H.4.1"},{"name":"par-yield-curve-rates-1990-2023.csv","indicators":["I07","I08"],"location":"prior_audit_only","source":"US Treasury nominal"},{"name":"par-real-yield-curve-rates-2003-2023.csv","indicators":["I09"],"location":"prior_audit_only","source":"US Treasury real"},{"name":"FRB_G17.csv","indicators":["I20"],"location":"prior_audit_only","source":"Federal Reserve G.17"},{"name":"FRB_H8 (1).csv","indicators":["I32"],"location":"prior_audit_only","source":"Federal Reserve H.8"},{"name":"VIX_History.csv","indicators":["I10"],"location":"library_metadata_only","source":"Cboe"},{"name":"VXN_History.csv","indicators":["I11"],"location":"library_metadata_only","source":"Cboe"},{"name":"ebp_csv.csv","indicators":["I15"],"location":"prior_audit_only","source":"Federal Reserve EBP"},{"name":"FRB_H10.zip","indicators":["I28","I29"],"location":"prior_audit_only","source":"Federal Reserve H.10"}].map(x=>Object.freeze({...x,indicators:Object.freeze(x.indicators)})));
export const PRIOR_INDEX_COVERAGE=Object.freeze(Object.fromEntries(Object.entries({"NDX":{"first":"2006-12-04","last":"2026-12-04","count":5032},"SPX":{"first":"2006-12-04","last":"2026-12-04","count":5032}}).map(([k,v])=>[k,Object.freeze(v)])));
const ranks={'resolve-link':1,'define-original':2,'investigate-mismatch':3,'reuse-local-bytes':4,'locate-prior-original':5,'locate-original':6,'review-rights':7,'review-authenticity':8,'synthetic-only':9};
const req=(v,m)=>{if(!v)throw Error(m);};
// Consumes only rows derived from validated original intake, not a submitted queue or invented importance score.
export function buildEventSourceQueue(rows,{signalId,ticker}={}){
 req(Array.isArray(rows)&&rows.length<=2000&&['NDX','SPX'].includes(ticker),'수집 후보 범위 오류');
 const known=new Map(),groups=new Map();
 const identity=r=>r.sourceRef&&r.expectedSha256?JSON.stringify([r.role,r.sourceRef,r.expectedSha256,r.classification,r.rights]):null;
 for(const r of rows){const k=identity(r);if(k&&r.byteMatch&&!known.has(k))known.set(k,r.filename);}
 for(const r of rows){
  const k=identity(r),key=k??JSON.stringify([r.role,r.baseDate,r.targetDate]);
  const indicator=CORE_INDICATORS.find(x=>x.id===signalId),route=COLLECTION_ROUTES.find(x=>x.indicatorId===signalId);
  const prior=r.role==='indicator'?PRIOR_ORIGINAL_CANDIDATES.filter(x=>x.indicators.includes(signalId)):[],indexPrior=r.role==='observation'?PRIOR_INDEX_COVERAGE[ticker]:null;
  const indexIntersects=!!indexPrior&&r.baseDate<=indexPrior.last&&r.targetDate>=indexPrior.first;
  const indexCovers=!!indexPrior&&r.baseDate>=indexPrior.first&&r.targetDate<=indexPrior.last;
  let action=r.linkStatus!=='linked-local'?'resolve-link':r.status==='manifest-missing'?'define-original':r.status==='hash-mismatch'?'investigate-mismatch':r.classification==='synthetic'?'synthetic-only':r.status==='file-missing'?(k&&known.has(k)?'reuse-local-bytes':prior.length||indexCovers?'locate-prior-original':'locate-original'):r.status==='rights-unconfirmed'?'review-rights':'review-authenticity';
  // Exact identity may group windows; unresolved link or mismatch is never suppressed by a matching alias.
  const groupKey=JSON.stringify([key,action]),old=groups.get(groupKey);
  if(old){old.windows.push({baseDate:r.baseDate,targetDate:r.targetDate});if(old.indexPrior){old.indexPrior.intersects=old.indexPrior.intersects||indexIntersects;old.indexPrior.covers=old.indexPrior.covers&&indexCovers;}continue;}
  groups.set(groupKey,{role:r.role,seriesId:r.role==='indicator'?signalId:ticker,seriesLabel:r.role==='indicator'?(indicator?.label??signalId):ticker,sourceRef:r.sourceRef,expectedSha256:r.expectedSha256??null,classification:r.classification,rights:r.rights??null,action,priority:ranks[action],candidateFiles:prior.map(x=>({...x,indicators:[...x.indicators]})),sourceDefinition:r.role==='indicator'?indicator?.source??null:'index provider / exchange calendar',candidatePage:r.role==='indicator'?route?.sourcePage??null:null,indexPrior:indexPrior?{...indexPrior,intersects:indexIntersects,covers:indexCovers,rightsVerified:false,persistentBackupVerified:false}:null,reuseCandidate:action==='reuse-local-bytes'?known.get(k):null,windows:[{baseDate:r.baseDate,targetDate:r.targetDate}],actualAcquisitionApproved:false});
 }
 const tasks=[...groups.values()].map(x=>({...x,affectedWindows:x.windows.length})).sort((a,b)=>a.priority-b.priority||b.affectedWindows-a.affectedWindows||a.windows[0].baseDate.localeCompare(b.windows[0].baseDate)||a.role.localeCompare(b.role));
 return {requiredRoles:rows.length,taskCount:tasks.length,groupedRoleCount:rows.length-tasks.length,tasks,inventoryReference:PRIOR_INVENTORY_REFERENCE,recoveredIndexReference:RECOVERED_INDEX_REFERENCE,automaticCollectionAllowed:false,actualSourceVerified:false,modelEligible:false};
}

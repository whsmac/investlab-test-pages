import {reviewDeclaredRapidRule} from './shared-compound-risk-candidate.mjs';
import {reviewRiskChangeCandidate} from './shared-risk-change-candidate.mjs';
// D9-A5: reuse module 08 risk review; no new risk score, live data, alert or model input.
import {reviewOverviewRisk} from './overview-risk-review.mjs';
import {readSharedDemoPacket,lookupSharedDemo} from './shared-knowledge-lookup.mjs';
import {assessResearchPriority} from './shared-research-priority-review.mjs';
import {RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const ids=new Set(RISK_DOMAINS.map(d=>d.id));
export function linkResearchToRisk({researchPacket,riskPacket,entryId,domainIds,reviewer,activity=null,rapidRule=null},{asOf,consent=false,maxSnapshotAgeDays=7}={}){
 req(consent===true&&instant(asOf)!==null&&Number.isInteger(maxSnapshotAgeDays)&&maxSnapshotAgeDays>=0&&maxSnapshotAgeDays<=30,'합성 자료 확인 및 기준 시점 필요');
 req(Array.isArray(domainIds)&&domainIds.length>=1&&domainIds.length<=16&&domainIds.every(x=>ids.has(x))&&new Set(domainIds).size===domainIds.length,'위험분야 연결 오류');
 const reviewerFields=['sourceQuality','verification','independence','counterarguments','rationale'];
 req(exact(reviewer,reviewerFields)||exact(reviewer,[...reviewerFields,'potentialImpact']),'검토자 평가 규격 오류');
 const risk=reviewOverviewRisk(riskPacket,{consent:true,now:asOf});
 const records=readSharedDemoPacket(researchPacket,{consent:true});
 // Preserve existing point-in-time filtering, including all ancestors. Search by exact ID, no limit truncation.
 const cutoff=instant(asOf),eligible=[];
 for(const r of records)if(instant(r.created_at)<=cutoff&&(!r.published_date||instant(r.published_date+'T00:00:00Z')<=cutoff)&&r.parent_ids.every(id=>eligible.some(x=>x.id===id)))eligible.push(r);
 const row=eligible.find(r=>r.id===entryId);
 req(row&&(row.ticker===null||row.ticker===risk.ticker),'기준 시점에 이용 가능한 동일 지수 연구자료 필요');
 // Existing lookup returns the genealogy; use only this entry's ancestors plus entry to avoid pagination.
 const byId=new Map(eligible.map(r=>[r.id,r])),ancestors=new Set();
 function visit(id){if(ancestors.has(id))return;ancestors.add(id);for(const p of byId.get(id).parent_ids)visit(p);}
 visit(entryId);
 const hit=lookupSharedDemo(eligible.filter(r=>ancestors.has(r.id)),{asOf,limit:50}).hits.find(h=>h.record.id===entryId);
 req(hit,'원본 계보 조회 실패');
 const fresh=(cutoff-instant(risk.asOf))/86400000<=maxSnapshotAgeDays;
 const point=risk.reviewPoints.at(-1);
 const current=point.delayed?null:risk.current.assessment,previous=risk.history.at(-2);
 const change=reviewRiskChangeCandidate(riskPacket,{asOf,consent:true,maxAgeDays:maxSnapshotAgeDays});
 const rapid=reviewDeclaredRapidRule(change,rapidRule);
 const delta=change.declaredScoreChange;
 const support=new Map((current?.support||[]).map(x=>[x.indicatorId,x.note]));
 const counter=new Map((current?.counter||[]).map(x=>[x.indicatorId,x.note]));
 const domains=risk.latest.domains.filter(d=>domainIds.includes(d.id)).map(d=>({id:d.id,label:d.label,expected:d.expected,availableForReview:d.availableForReview,stale:d.stale,unavailable:d.unavailable,riskScore:null}));
 const indicators=risk.latest.indicators.filter(i=>domainIds.includes(i.domainId)).map(i=>({id:i.id,domainId:i.domainId,label:i.label,status:i.status,observationDate:i.latestObservationDate??null,sourceId:i.sourceId,evidenceRef:i.latest?.evidenceRef??null,rawDirection:i.rawDirection,change:i.change,changePerCalendarDay:i.changePerCalendarDay,riskDirection:null,supportNote:support.get(i.id)??null,counterNote:counter.get(i.id)??null}));
 const related=indicators.filter(i=>i.status==='available-for-review'&&(i.supportNote!==null||i.counterNote!==null));
 const matched=fresh&&!!current&&related.length>0;
 // Overall score is NOT a domain score. A counter-only match does not imply urgent risk.
 const urgency=!matched?'unknown':related.some(i=>i.supportNote!==null)&&(['경고','심각'].includes(point.level)||rapid.match===true)?'high':'medium';
 const priority=assessResearchPriority({entryId,rootIds:hit.rootIds,activity,assessment:{...reviewer,relevance:matched?'high':'unknown',urgency,marketReference:matched?'08:'+risk.ticker+':'+risk.asOf:null}});
 return {priority,market:{module:'08',ticker:risk.ticker,asOf:risk.asOf,snapshotFresh:fresh,maxSnapshotAgeDays,declaredOverallLevel:point.level,declaredOverallScore:point.score,rapidRule:structuredClone(rapidRule),rapid,rate:change.scoreChangePerCalendarDay,changeFromPreviousRecordedCheck:delta,previousCheckAt:previous?.asOf??null,domains,indicators,relatedIndicatorIds:related.map(i=>i.id),linkStatus:matched?'linked-review':'needs-context',actualLevel:risk.actualLevel,sourceVerified:false,modelEligible:false,alertEligible:false},reviewStatus:'unverified',modelEligible:false,alertEligible:false};
}

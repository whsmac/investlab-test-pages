import {normalizeResearchCompose} from './shared-compose-context.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {readTargetDisplayPacket,afterInstitutionTarget} from './phase2-institution-outlook.mjs';
import {buildInstitutionTargetTimeline} from './phase2-institution-target-timeline.mjs';
// Separate historical replay of the currently supplied originals. The saved
// declaration has no institution/record identity, underlying packet or observed
// close: never assume an identical group selection, forecast or PIT provenance.
export function buildInstitutionPublicReturn(rows,declared,now){
 const x=normalizeResearchCompose('14',declared),clock=instant(now);
 if(!x||clock===null||instant(x.cutoff)>clock)throw Error('과거 발표 마감 조건 확인 필요');
 const {display}=readTargetDisplayPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:rows},{consent:true,asOf:x.cutoff});
 const lower=x.since?instant(x.since):null;
 const scoped=display.filter(r=>r.ticker===x.ticker&&r.unit===x.unit&&(!x.target||r.target===x.target)&&(lower===null||instant(r.publishedAt)>=lower));
 let eligible,excluded=[];
 if(x.mode==='target'){
  const view=buildInstitutionTargetTimeline(display,{asOf:x.cutoff,ticker:x.ticker,target:x.target,since:x.since||null,selectedGroups:[...new Set(scoped.map(r=>r.groupId))]});
  eligible=view.points;excluded=view.excluded;
 }else{
  // Original declared publication rows, including prior revisions and ties;
  // do not convert a qualitative or ranged statement to a numeric estimate.
  eligible=scoped.slice().sort((a,b)=>instant(b.publishedAt)-instant(a.publishedAt)||a.id.localeCompare(b.id));
 }
 const selected=x.selectedTarget?eligible.filter(r=>r.target===x.selectedTarget&&r.publishedAt===x.published):[];
 return {context:x,eligible,selected,excluded,requestedPoint:!!x.selectedTarget,
  selectedState:!x.selectedTarget?'not-requested':selected.length===1?'one':selected.length>1?'multiple':'missing',
  afterTargetIds:eligible.filter(afterInstitutionTarget).map(r=>r.id),sourceVerified:false,modelEligible:false};
}

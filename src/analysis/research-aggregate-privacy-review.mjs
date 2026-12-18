// Synthetic-only privacy review. No member IDs, activity history, disclosure decision or production threshold.
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const integer=(n,lo,hi)=>Number.isSafeInteger(n)&&n>=lo&&n<=hi;
function choose(n,k){let c=1;for(let i=1;i<=k;i++)c=c*(n-i+1)/i;return c;}
export function reviewSyntheticAggregatePrivacy(input,{consent=false}={}){
 req(consent===true&&exact(input,['synthetic','groupSize','uniqueReaders','ownRead','discussionParticipants','ownParticipated'])&&input.synthetic===true&&integer(input.groupSize,1,6),'합성 소규모 집단 검토 조건 확인');
 const {groupSize,uniqueReaders,ownRead,discussionParticipants,ownParticipated}=input;
 function membership(total,own){
  req(integer(total,0,groupSize)&&typeof own==='boolean','합계 및 자신의 활동 선언 오류');
  const others=groupSize-1,remaining=total-Number(own);
  req(integer(remaining,0,others),'집단 크기와 활동 합계 불일치');
  const combinations=choose(others,remaining);
  // If the complete roster and own membership were known, all/none is identifiable.
  return {otherCount:others,remainingActive:remaining,possibleMembershipSets:combinations,
   assumptionStatus:others===0?'no-others':remaining===0?'all-inactive':remaining===others?'all-active':'ambiguous',
   guaranteedPrivate:false};
 }
 return {synthetic:true,groupSize,readership:membership(uniqueReaders,ownRead),discussion:membership(discussionParticipants,ownParticipated),rosterAndOwnStateAssumedKnown:true,actualIdentityVerified:false,productionThreshold:null,productionDisclosureAllowed:null,modelEligible:false};
}
// Separate hypothetical monotonic unique-member snapshots, same entry/scope and unchanged group.
// A changed count cannot attribute any member without extra knowledge; never treat views as new members.
export function reviewSyntheticAggregateChange(input,{consent=false}={}){
 req(consent===true&&exact(input,['synthetic','sameScope','sameGroup','before','after'])&&input.synthetic===true&&input.sameScope===true&&input.sameGroup===true,'동일 합성 범위 및 집단 확인');
 const a=reviewSyntheticAggregatePrivacy(input.before,{consent:true}),b=reviewSyntheticAggregatePrivacy(input.after,{consent:true});
 req(a.groupSize===b.groupSize,'집단 크기 변경');
 function change(x,y){const newlyActive=y.remainingActive-x.remainingActive;req(newlyActive>=0,'단조 누적 합계 조건 불일치');const previouslyInactive=x.otherCount-x.remainingActive;req(newlyActive<=previouslyInactive,'활동 증가 범위 오류');return {newlyActive,previouslyInactive,possibleNewMemberSetsIfPriorKnown:choose(previouslyInactive,newlyActive),allRemainingActivated:previouslyInactive>0&&newlyActive===previouslyInactive,actualIdentityVerified:false};}
 req(!input.before.ownRead||input.after.ownRead,'열람 상태 역전');req(!input.before.ownParticipated||input.after.ownParticipated,'참여 상태 역전');
 return {synthetic:true,readership:change(a.readership,b.readership),discussion:change(a.discussion,b.discussion),productionThreshold:null,productionDisclosureAllowed:null,actualIdentityVerified:false};
}

export function patternLink(ref,start,end,outcomeEnd,queryStart){
 return {format:'INVESTLAB_POLICY_PATTERN_LOCAL_V1',researchId:ref.researchId,dataVersion:ref.dataVersion,eventId:ref.caseIds[0],
  pattern:{format:'INVESTLAB_PATTERN_CASE_LOCAL_V1',case:{ticker:ref.ticker,searchFrom:'2000-01-01',queryStart,queryEnd:ref.baseDate,horizon:5,matchCount:5,
   selected:{rank:1,start,end,outcomeEnd,distancePct:2,forwardReturnPct:-3,maxDrawdownPct:-5},context:null,
   calendar:['month-start','month-end','quarter-end','year-end'].map(id=>({id,referenceCount:0,currentCount:0,medianDifferencePctPoints:null}))}}};
}

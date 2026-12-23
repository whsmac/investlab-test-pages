import {eventRiskCheckpointScope} from '../../src/analysis/phase2-event-risk-study.mjs';
export function scoredEvent(eventDate){
 const risk={format:'INVESTLAB_EVENT_RISK_LOCAL_V1',bindings:[],records:[]};
 for(const seriesId of ['I40','I36']){
  risk.bindings.push({seriesId,sourceId:'fixture',unit:'points',maxAgeDays:120});
  for(const value of [1,2,3]){
   const observationDate=new Date(Date.parse(eventDate)-(94-value)*86400000).toISOString().slice(0,10);
   const publishedAt=observationDate+'T12:00:00Z';
   risk.records.push({seriesId,sourceId:'fixture',versionId:'v1',observationDate,value,publishedAt,availableAt:publishedAt,evidenceRef:'synthetic',firstAvailableVerified:true});
  }
 }
 const reviews=eventRiskCheckpointScope(eventDate).map(({asOf},i)=>{
  const n=[0,30,60,50,60,100][i];
  return {format:'INVESTLAB_DECLARED_DOMAIN_COMPONENTS_V1',ticker:'NDX',asOf,recordedAt:asOf,method:'가상 기준',
   domains:['R16','R14'].map((domainId,j)=>{
    const indicatorId=j?'I36':'I40';
    return {domainId,components:{level:n,speed:n,acceleration:n,duration:n,cooccurrence:n},
     support:[{indicatorId,note:'가상 지지'}],counter:[{indicatorId,note:'가상 반대'}]};
   })};
 });
 return {format:'INVESTLAB_EVENT_RISK_LOCAL_V2',risk,reviews};
}

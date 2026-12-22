import {CORE_INDICATORS,RISK_DOMAINS} from '../src/analysis/phase2-core-indicators.mjs';
const h='a'.repeat(64),j='b'.repeat(64),day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
export function packet(){
 const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h})),windows=[],observations=[],issues=[],evidence=[],forecasts=[];
 for(const [k,i] of [1,8,15,22].entries()){
  const anchor=day(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=[1,2,3,4,5].map(n=>day(i+n)),targetDate=sessions.at(-1),event=k%2===0;
  windows.push({anchor,issuedAt,inputAvailableThrough,sessions});observations.push(...[anchor,...sessions].map((date,n)=>({date,close:event&&n>=2?89:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'})));
  for(const m of models){const inputHash=m.id==='A'?h:j;issues.push({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:m.id==='A'?.4:event?.8:.1});forecasts.push({seriesId:m.id+k,version:1,revisionOf:null,ticker:'NDX',modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash,mode:'historical-simulation',baseDate:anchor,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough,points:[{date:targetDate,value:m.id==='A'?100:event?89:100}]})}
  evidence.push({anchor,definitionHash:h,availableAt:inputAvailableThrough,evidenceHash:h,sourceRef:'fixture',baselineInputHash:h,augmentedInputHash:j,commonInputHash:h,state:event});
 }
 const variant=(id,features)=>({id,version:'v1',parametersHash:h,recipeHash:h,trainingDataHash:h,trainingAvailableThrough:'2023-12-01T00:00:00Z',features});
 return {format:'INVESTLAB_SIGNAL_HOLDOUT_LOCAL_V1',classification:'synthetic',design:{developmentFrom:day(1),developmentTo:day(13),holdoutFrom:day(15),holdoutTo:day(27),lockedAt:day(14)+'T00:00:00Z',designHash:h,registryIds:CORE_INDICATORS.map(x=>x.id),domainIds:RISK_DOMAINS.map(x=>x.id),minimumWindows:2,minimumEvents:1},warning:{format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'historical-simulation',horizon:5,dropPct:10,decisionThreshold:.5,models,windows},observations,issues},ablation:{format:'INVESTLAB_SIGNAL_ABLATION_LOCAL_V1',signal:{id:'candidate',label:'fixture',definitionHash:h},baseline:variant('A',['price']),augmented:variant('B',['price','candidate']),evidence},forecast:{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts,observations:observations.map(x=>({...x,ticker:'NDX'}))}}
}

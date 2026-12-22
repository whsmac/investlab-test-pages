import {COMPOUND_GROUPS as groups} from '../src/analysis/phase2-compound-feature-contribution.mjs';
const h='a'.repeat(64),j='b'.repeat(64),day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),names=['baseline',...Object.keys(groups),'compound'],features=Object.values(groups).flat();
function packet(){
 const models=Object.fromEntries(names.map((k,i)=>[k,{id:'m'+i,version:'v1',parametersHash:h,recipeHash:h,trainingDataHash:h,trainingAvailableThrough:'2023-12-01T00:00:00Z',features:['price',...(k==='baseline'?[]:k==='compound'?features:groups[k])]}]));
 const windows=[],observations=[],issues=[],forecasts=[],evidence=[],links=[];
 for(const [k,i] of [1,8,15,22].entries()){
  const anchor=day(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=[1,2,3,4,5].map(n=>day(i+n)),targetDate=sessions.at(-1),event=k%2===0;
  windows.push({anchor,issuedAt,inputAvailableThrough,sessions});observations.push(...[anchor,...sessions].map((date,n)=>({date,close:event&&n>=2?89:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'})));
  for(const [n,name] of names.entries()){const m=models[name],inputHash=n===0?h:j;issues.push({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:n===0?.4:n===5?(event?.8:.1):.5});forecasts.push({seriesId:m.id+k,version:1,revisionOf:null,ticker:'NDX',modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash,mode:'historical-simulation',baseDate:anchor,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough,points:[{date:targetDate,value:n===0?100:n===5?(event?89:100):95}]})}
  evidence.push(...features.map(feature=>({anchor,feature,definitionHash:h,evidenceHash:h,availableAt:inputAvailableThrough,sourceUrl:'https://example.org/'+feature})));
  links.push({anchor,commonInputHash:h,inputHashes:Object.fromEntries(names.map((n,i)=>[n,i===0?h:j])),featureHashes:Object.fromEntries(features.map(f=>[f,h]))});
 }
 return {format:'INVESTLAB_COMPOUND_FEATURE_LOCAL_V1',classification:'synthetic',design:{developmentFrom:day(1),developmentTo:day(13),holdoutFrom:day(15),holdoutTo:day(27),lockedAt:day(14)+'T00:00:00Z',designHash:h,definitions:Object.fromEntries(features.map(f=>[f,h])),baselineFeatures:['price']},models,warning:{format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'historical-simulation',horizon:5,dropPct:10,decisionThreshold:.5,models:Object.values(models).map(({id,version,parametersHash})=>({id,version,parametersHash})),windows},observations,issues},forecast:{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts,observations:observations.map(x=>({...x,ticker:'NDX'}))},evidence,links}
}
export {packet,day,h,j,features,names};

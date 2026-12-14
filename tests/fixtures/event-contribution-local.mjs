// Synthetic fixture only; not real market observations or issued forecasts.
import {emptyNotebook,appendNotebook,attachNotebookProcess,attachNotebookFollowup} from '../../src/analysis/phase2-event-notebook.mjs';
const h='a'.repeat(64),j='b'.repeat(64),baseDate='2024-01-02',targetDate='2024-01-12',issuedAt=baseDate+'T22:00:00Z',inputAvailableThrough=baseDate+'T21:00:00Z';
const f={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough,points:[{date:'2024-01-05',value:103},{date:targetDate,value:110}]};
const v=(id,features)=>({id,version:'v1',parametersHash:h,recipeHash:h,trainingDataHash:h,trainingAvailableThrough:'2023-12-01T00:00:00Z',features});
function fixture(){return [{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[f,{...f,seriesId:'b',modelId:'B',inputHash:j,points:[{date:'2024-01-05',value:98},{date:targetDate,value:103}]}],observations:[['2024-01-02',100],['2024-01-05',99],['2024-01-12',105]].map(([date,close])=>({ticker:'NDX',date,close,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}))},{format:'INVESTLAB_INDEX_ABLATION_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',version:'first',horizonDays:10},signal:{id:'vix',label:'VIX',definitionHash:h},baseline:v('A',['price']),augmented:v('B',['price','vix']),windows:[{baseDate,targetDate,issuedAt,inputAvailableThrough,pathDates:['2024-01-05',targetDate],evidence:{definitionHash:h,availableAt:inputAvailableThrough,evidenceHash:h,sourceRef:'fixture',baselineInputHash:h,augmentedInputHash:j,commonInputHash:h,state:true}}]}].map(x=>structuredClone(x));}
const opts={consent:true,asOf:'2024-02-01T00:00:00Z'},run=(p=fixture())=>reviewIndexContribution(...p,opts);
function linkedFixture(){
 const [forecast,ablation]=fixture();ablation.signal.id='I10';ablation.augmented.features=['price','I10'];
 const event={id:'event-a',ticker:'NDX',date:baseDate},recordedAt=baseDate+'T20:00:00Z';
 let n=appendNotebook(emptyNotebook(),{researchId:'a',version:1,action:'create',recordedAt,event,title:'synthetic',reason:'synthetic',evidence:[],relatedId:null},opts);
 const evidence={id:'ev',domainId:'R03',indicatorId:'I10',observedDate:baseDate,publishedAt:baseDate+'T19:00:00Z',availableAt:inputAvailableThrough,sourceUrl:'https://example.org/source',sourceVersion:'v1',claim:'synthetic',stance:'supports'};
 // I10 is the registered VIX indicator; use its actual domain.
 const p={format:'INVESTLAB_EVENT_PROCESS_LOCAL_V1',eventId:event.id,ticker:event.ticker,eventDate:event.date,caseType:'unknown',evidence:[evidence],stages:Object.fromEntries(['structure','early','compound','trigger','spread','recovery'].map(k=>[k,{status:'unknown',note:null,evidenceIds:[]}]))};
 n=attachNotebookProcess(n,{researchId:'a',event,processRef:{version:1,asOf:inputAvailableThrough,packet:p},recordedAt:inputAvailableThrough},opts);
 const rows=[{date:baseDate,close:100},{date:'2024-01-05',close:99},{date:'2024-01-09',close:101},{date:targetDate,close:105}];
 n=attachNotebookFollowup(n,{researchId:'a',event,followRef:{processNotebookVersion:2,through:targetDate,source:'synthetic',rows},recordedAt:'2024-01-13T00:00:00Z'},opts);
 return [n,{format:'INVESTLAB_EVENT_CONTRIBUTION_LOCAL_V1',forecast,ablation,holdout:{planId:'fixed',frozenAt:'2023-12-31T00:00:00Z',trainingEnd:'2023-12-31',start:'2024-01-01',end:'2024-01-31'},links:[{baseDate,targetDate,researchId:'a',eventId:event.id,processNotebookVersion:2,followNotebookVersion:3,evidenceId:'ev'}]}];
}
export function eventContributionFixture(){
 const [notebook,bundle]=linkedFixture();
 bundle.format='INVESTLAB_EVENT_CONTRIBUTION_LOCAL_V2';
 const w=bundle.ablation.windows[0];
 bundle.provenance=[{baseDate:w.baseDate,targetDate:w.targetDate,evidence:structuredClone(notebook.entries[1].processRef.packet.evidence[0]),sourceRef:w.evidence.sourceRef,evidenceHash:w.evidence.evidenceHash,observationSourceRef:'fixture'}];
 return [notebook,bundle];
}

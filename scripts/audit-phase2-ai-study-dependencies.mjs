// Read-only research-design dependency audit; no price calculations or model inputs.
import {auditExistingAi} from './audit-phase2-stored-ai-evidence.mjs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const need=(v,m)=>{if(!v)throw Error(m)};
const designs=Object.freeze([
 {id:'productivity-and-adoption',requirement:'23-206',roles:['ai-adoption-share','output-per-hour','real-gdp'],minimumConsecutiveLevels:2},
 {id:'unit-processing-price',requirement:'23-207',roles:['processing-price'],minimumConsecutiveLevels:2},
 {id:'production-cost-comparison',requirement:'23-207',roles:['processing-production-cost','unit-labor-cost'],minimumConsecutiveLevels:2},
 {id:'downward-pattern',requirement:'23-209',roles:['output-per-hour','processing-price'],minimumConsecutiveLevels:2},
 {id:'upward-pattern',requirement:'23-209',roles:['ai-data-center-capex','ai-electricity-demand','ai-service-quantity'],minimumConsecutiveLevels:2},
 {id:'investment-demand-context',requirement:'23-208',roles:['ai-data-center-capex','ai-electricity-demand','ai-service-quantity','processing-price','ai-funding-rate','industry-price-index'],minimumConsecutiveLevels:2},
 {id:'balanced-core-price-context',requirement:'23-209',roles:['output-per-hour','processing-price','ai-data-center-capex','ai-electricity-demand','ai-service-quantity','core-cpi-sa-quarterly','core-pce-sa-quarterly'],minimumConsecutiveLevels:3},
 {id:'labor-structure',requirement:'23-210',roles:['ai-adoption-share','industry-ai-exposure','industry-employment-hours'],minimumConsecutiveLevels:2},
 {id:'expectation-context',requirement:'23-211',roles:['output-per-hour','ai-adoption-share','survey-inflation-expectation','market-inflation-compensation'],minimumConsecutiveLevels:2,additionalPrerequisites:['matched-all-items-CPI-U-NSA-quarterly-series','four-quarter-realized-outcome','dated-member-policy-evidence']}
]);
export function auditAiStudyDependencies(evidence){
 need(evidence?.format==='INVESTLAB_STORED_AI_EVIDENCE_READINESS_V1'&&evidence.classification==='stored-catalog-metadata-only'&&evidence.modelEligible===false&&evidence.actualEmpiricalResults===null&&evidence.verifiedCommonWindows===0,'stored evidence gates');
 const roles=new Map(evidence.inputs.map(x=>[x.id,x]));
 need(roles.size===evidence.inputs.length&&evidence.inputs.every(x=>x.verified===false&&x.usableObservationRows===0),'only existing unverified readiness input');
 const studies=designs.map(d=>{
  need(evidence.requirements.includes(d.requirement)&&d.roles.every(x=>roles.has(x)),'requirement/input mapping');
  return {id:d.id,requirement:d.requirement,minimumConsecutiveLevels:d.minimumConsecutiveLevels,dependencies:d.roles.map(id=>({id,status:roles.get(id).status,verified:false})),additionalPrerequisites:d.additionalPrerequisites??[],verifiedCommonWindows:0,status:'blocked-missing-comparable-evidence',observedPattern:null,observedEffect:null};
 });
 return {format:'INVESTLAB_AI_STUDY_DEPENDENCY_REVIEW_V1',classification:evidence.classification,asOf:evidence.asOf,studies,summary:{studies:studies.length,blocked:studies.length,verifiedCommonWindows:0},balancedPressure:{downwardObserved:null,upwardObserved:null,netPressureScore:null,contributionToInflation:null},scope:'source dependency checklist, not a full empirical design or evidence of absence outside inspected catalogs',actualEmpiricalResults:null,modelEligible:false,alertEligible:false,newProviderRequests:0,databaseWrites:0};
}
export function auditExistingAiStudies(){return auditAiStudyDependencies(auditExistingAi());}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(auditExistingAiStudies(),null,2));

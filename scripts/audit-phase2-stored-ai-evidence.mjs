// Existing catalog reconciliation, not a source downloader or empirical study.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
export function auditStoredAiEvidence({ai,labor,official,dated,sec,credit,packages}){
 need(ai.format==='INVESTLAB_AI_RESEARCH_SOURCE_CATALOG_V1'&&day(ai.reviewedDate)&&ai.firstAvailableVerified===false&&ai.rightsVerified===false&&ai.modelEligible===false&&ai.automaticMonitoringEnabled===false,'AI catalog gates');
 need(labor.format==='INVESTLAB_LABOR_PRICE_PRODUCTIVITY_SOURCE_REVIEW_V1'&&labor.actualRowsAcquired===0&&labor.modelEligible===false&&labor.firstAvailableVerified===false,'labor catalog gates');
 need(official.format==='INVESTLAB_OFFICIAL_ACQUISITION_RESULT_V1'&&official.originalFilesAcquired===0&&official.actualRawHashVerified===false&&official.actualEmpiricalWindows===0,'official extract gates');
 need(dated.format==='INVESTLAB_PRIVATE_DATED_EDITION_REAUDIT_V1'&&dated.originalResponseVerified===false&&dated.firstAvailableVerified===false&&dated.modelEligible===false,'macro archive gates');
 need(sec.format==='INVESTLAB_SEC_HISTORICAL_FILING_WINDOW_REVIEW_V1'&&sec.valuesSelected===false&&sec.originalFilingsReconciled===false&&sec.modelEligible===false,'SEC gates');
 need(credit.format==='INVESTLAB_CREDIT_DEFINITION_GAP_V1'&&credit.derivedSpreadIsCorporateOAS===false&&credit.modelEligible===false,'credit gates');
 const e=packages.packages.find(p=>p.id==='E');need(e&&e.lane==='DATA','package E');
 const required=['23-205','23-206','23-207','23-208','23-209','23-210','23-211','23-212','23-213','23-214','23-215'];need(required.every(id=>e.requirements.some(r=>r.id===id)),'approved scope');
 need(ai.entries.every(x=>['staff_research','governor_speech'].includes(x.type)&&(x.precision==='day'?day(x.date):x.precision==='month'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(x.date))&&x.url.startsWith('https://www.federalreserve.gov/'))&&new Set(ai.entries.map(x=>x.url)).size===ai.entries.length,'source identities');
 const byId=new Map(labor.sources.map(x=>[x.id,x]));need(byId.size===labor.sources.length&&['CPI','PPI','UNEMP','PARTICIPATION','PCE','PRODUCTIVITY_ULC'].every(k=>byId.has(k)),'labor source routes');
 const unemp=official.results.find(x=>x.id==='T3'),bea=dated.groups.find(x=>x.id==='bea-latest');
 need(unemp?.classification==='official-web-table-transcription-crosschecked'&&unemp.rows===unemp.numeric+unemp.missing&&unemp.rawApiAcquired===false&&bea?.quarterlyBasis==='SAAR','related evidence');
 const countType=k=>ai.entries.filter(x=>x.type===k).length;
 const evidence=(id,status,detail,refs)=>({id,status,detail,refs,usableObservationRows:0,verified:false});
 const inputs=[
 evidence('ai-adoption-share','research-reference-only','Research references describe survey differences; no comparable adoption series supplied.',['ai-research-source-catalog']),
 evidence('output-per-hour','table-route-only','BLS productivity table route, not numeric vintage data.',['PRODUCTIVITY_ULC']),
 evidence('real-gdp','different-measure','Stored BEA corporate-profit history is not real GDP.',['bea-latest']),
 evidence('processing-price','research-reference-only','No matched task, quality protocol or input/output token price observations supplied.',['ai-research-source-catalog']),
 evidence('processing-production-cost','not-established','Supplier price is not provider production cost.',[]),
 evidence('unit-labor-cost','table-route-only','BLS productivity and costs table route, no numeric vintage data.',['PRODUCTIVITY_ULC']),
 evidence('industry-ai-exposure','research-reference-only','Staff job-posting research reference, not matched industry observations.',['ai-research-source-catalog']),
 evidence('industry-employment-hours','different-measure','National unemployment extract is not sector employment/hours.',['T3']),
 evidence('ai-data-center-capex','different-measure','SEC group-level financial tag coverage does not isolate AI-specific spending.',['sec-historical-filing-window-review']),
 evidence('ai-electricity-demand','not-established','No matched data-center electricity quantity series supplied.',[]),
 evidence('ai-service-quantity','not-established','No matched task count series supplied.',[]),
 evidence('ai-funding-rate','different-measure','Treasury benchmark rates and bank survey not issuer AI-project borrowing terms.',['nominal-treasury-yields','bank-lending-survey']),
 evidence('core-cpi-sa-quarterly','different-measure','CPI catalog is all-items NSA, not core SA quarterly-average price index.',['CPI']),
 evidence('core-pce-sa-quarterly','table-route-only','BEA PCE price table route; exact core quarterly SA series and observations unverified.',['PCE']),
 evidence('industry-price-index','table-route-only','PPI final-demand definition not matched semiconductor, electronics, software or service subseries.',['PPI']),
 evidence('survey-inflation-expectation','not-established','No comparable horizon survey series supplied.',[]),
 evidence('market-inflation-compensation','not-established','Nominal yields and partial real yield excerpts do not establish aligned compensation series.',[])
 ];
 return {format:'INVESTLAB_STORED_AI_EVIDENCE_READINESS_V1',classification:'stored-catalog-metadata-only',asOf:ai.reviewedDate,requirements:required,research:{staffReferences:countType('staff_research'),governorSpeechReferences:countType('governor_speech'),exactDayReferences:ai.entries.filter(x=>x.precision==='day').length,monthPrecisionReferences:ai.entries.filter(x=>x.precision==='month').length,originalResearchBodiesRead:0},relatedEvidence:{unemploymentNumericRows:unemp.numeric,unemploymentMissingRows:unemp.missing,corporateProfitQuarterRows:bea.quarterlyRows,secPossibleSlots:sec.possibleSlots,secCandidateSlots:sec.captureSlots,treasuryPairedDates:credit.distinctTreasuryDates},inputs,sourceScope:'inspected stored catalogs only; absence elsewhere not established',verifiedCommonWindows:0,actualEmpiricalResults:null,firstAvailableVerified:false,rightsVerified:false,causalEffectVerified:false,modelEligible:false,newProviderRequests:0,databaseWrites:0};
}
export function auditExistingAi(){
 const dir=new URL('../docs/phase2/',import.meta.url),load=n=>JSON.parse(readFileSync(new URL(n+'-20261215.json',dir),'utf8'));
 return auditStoredAiEvidence({ai:load('ai-research-source-catalog'),labor:load('labor-price-productivity-sources'),official:load('official-acquisition-result'),dated:load('private-dated-edition-reaudit'),sec:load('sec-historical-filing-window-review'),credit:load('credit-definition-gap'),packages:load('acceptance-workpackages')});
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(auditExistingAi(),null,2));

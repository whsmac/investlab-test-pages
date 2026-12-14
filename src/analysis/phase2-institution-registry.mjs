// Recovered prior conversational classification, NOT the original 26-report list.
// Names/group mapping are proposed metadata for reconciliation; all automated routes disabled.
const base=[
 ['blackrock','blackrock','BlackRock'],['jpmorgan-am','jpmorgan','J.P. Morgan Asset Management'],['invesco','invesco','Invesco'],['fidelity','fidelity','Fidelity'],['state-street','state-street','State Street'],
 ['goldman-sachs','goldman-sachs','Goldman Sachs'],['morgan-stanley','morgan-stanley','Morgan Stanley'],['ubs','ubs','UBS'],['hsbc','hsbc','HSBC'],['oecd','oecd','OECD'],
 ['amundi','amundi','Amundi'],['ing','ing','ING'],['abn-amro','abn-amro','ABN AMRO'],['santander','santander','Santander'],['dws','dws','DWS'],
 ['t-rowe-price','t-rowe-price','T. Rowe Price'],['pgim','pgim','PGIM'],['neuberger','neuberger','Neuberger'],['macquarie','macquarie','Macquarie'],
 ['jpmorgan-pb','jpmorgan','J.P. Morgan Private Bank'],['barclays-pb','barclays','Barclays Private Bank'],['merrill-lynch','bofa','Merrill Lynch'],['efg','efg','EFG']
];
const extra=[['jpmorgan','jpmorgan','J.P. Morgan'],['bofa','bofa','Bank of America'],['deutsche-bank','deutsche-bank','Deutsche Bank'],['citi','citi','Citi']];
const priority=new Set(['goldman-sachs','jpmorgan','morgan-stanley','bofa','deutsche-bank','citi','ubs','blackrock']);
export const RECOVERED_INSTITUTIONS=Object.freeze([...base,...extra].map(([id,groupId,name],i)=>Object.freeze({id,groupId,name,classification:i<base.length?'recovered-report-provider':'additional-priority-provider',priorityGroup:priority.has(groupId),sourceUrl:null,rights:'unverified',automaticTransportEnabled:false,originalReportVerified:false})));
export const PRIORITY_GROUPS=Object.freeze([...priority]);
export const ADDITIONAL_RESEARCH_CANDIDATES=Object.freeze(['Federal Reserve','Federal Reserve Bank of New York','CME FedWatch','유명 투자자 공시자료']);
export function summarizeRecoveredInstitutions(){
 return {providerEntries:RECOVERED_INSTITUTIONS.length,initialEntries:base.length,additionalEntries:extra.length,provisionalGroups:new Set(RECOVERED_INSTITUTIONS.map(r=>r.groupId)).size,priorityGroups:PRIORITY_GROUPS.length,originalReportCountExpected:26,originalReportsMatched:0,registryComplete:false,automaticTransportEnabled:false};
}

// Official-domain search results checked 2026-12-14. Discovery links only; no authorized transport.
export const PRIORITY_DISCOVERY_LINKS=Object.freeze([["blackrock","blackrock","https://www.blackrock.com/corporate/insights/blackrock-investment-institute/outlook","outlook-page"],["jpmorgan","jpmorgan-am","https://am.jpmorgan.com/us/en/asset-management/per/insights/","research-hub"],["goldman-sachs","goldman-sachs","https://www.goldmansachs.com/insights/outlooks","research-hub"],["morgan-stanley","morgan-stanley","https://www.morganstanley.com/Themes/outlooks","research-hub"],["bofa","merrill-lynch","https://www.ml.com/articles/outlook.html","outlook-page"],["deutsche-bank","deutsche-bank","https://wealth.db.com/en/insights/investing-insights/economic-and-market-outlook.html","research-hub"],["citi","citi","https://www.citigroup.com/global/news/press-release/2026/long-term-investing-built-from-shorter-cycles","specific-release"],["ubs","ubs","https://www.ubs.com/global/en/wealthmanagement/insights.html","research-hub"]].map(([groupId,providerId,url,kind])=>Object.freeze({groupId,providerId,url,kind,discoveredOn:'2026-12-14',rightsVerified:false,automaticTransportEnabled:false})));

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

// Original-list metadata supplied by the user, separate from acquired/verified reports.
export const ORIGINAL_REPORT_LIST_FORMAT='INVESTLAB_ORIGINAL_REPORT_LIST_LOCAL_V1';
const listExact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const listText=(s,max)=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=max&&!/[\u0000-\u001f\u007f]/.test(s);
const listRequire=(ok,msg)=>{if(!ok)throw Error(msg);};
function reportUrl(s){
 if(!listText(s,2048))return null;
 try{const u=new URL(s);if(u.protocol!=='https:'||u.username||u.password)return null;u.hash='';return u.href;}catch{return null;}
}
export function reviewOriginalReportList(raw,{consent=false}={}){
 listRequire(consent===true,'기존 자료 이용 확인 필요');
 listRequire(listExact(raw,['format','listRef','reports'])&&raw.format===ORIGINAL_REPORT_LIST_FORMAT&&listText(raw.listRef,500)&&Array.isArray(raw.reports)&&raw.reports.length<=26,'원본 목록 형식 오류');
 const positions=new Set(),urls=new Map(),titles=new Map(),rows=[];
 const group=(map,key,n)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(n);};
 for(const r of raw.reports){
  listRequire(listExact(r,['number','providerId','providerName','title','sourceUrl'])&&Number.isInteger(r.number)&&r.number>=1&&r.number<=26&&listText(r.providerName,200)&&listText(r.title,500),'보고서 항목 형식 오류');
  listRequire(!positions.has(r.number),'원본 목록 번호 중복: '+r.number);positions.add(r.number);
  const provider=r.providerId===null?null:RECOVERED_INSTITUTIONS.find(p=>p.id===r.providerId);
  listRequire(r.providerId===null||provider,'복원 후보 식별자 오류 · 미확인 기관은 null 사용');
  const canonical=r.sourceUrl===null?null:reportUrl(r.sourceUrl);
  listRequire(r.sourceUrl===null||canonical,'보고서 URL 형식 오류 (HTTPS, 인증정보 없음)');
  if(canonical)group(urls,canonical,r.number);
  group(titles,JSON.stringify([r.providerId??r.providerName,r.title.normalize('NFKC').toLowerCase().replace(/\s+/g,' ')]),r.number);
  rows.push({...r,provisionalGroupId:provider?.groupId??null,providerMapping:provider?'declared-recovered-provider':'unmapped',originalVerified:false,rightsVerified:false});
 }
 const groups=map=>[...map.values()].filter(x=>x.length>1).map(x=>x.sort((a,b)=>a-b));
 const repeatedLinks=groups(urls),repeatedTitles=groups(titles);
 const flagged=new Set([...repeatedLinks,...repeatedTitles].flat());
 rows.sort((a,b)=>a.number-b.number);
 for(const row of rows)row.duplicateReview=flagged.has(row.number);
 return {listRef:raw.listRef,expected:26,declaredRows:rows.length,declaredLinks:rows.filter(r=>r.sourceUrl!==null).length,
  declaredMappedRows:rows.filter(r=>r.providerId!==null).length,
  provisionalGroups:new Set(rows.map(r=>r.provisionalGroupId).filter(Boolean)).size,
  missingPositions:Array.from({length:26},(_,i)=>i+1).filter(n=>!positions.has(n)),
  missingLinkPositions:rows.filter(r=>r.sourceUrl===null).map(r=>r.number),
  unmappedPositions:rows.filter(r=>r.providerId===null).map(r=>r.number),
  repeatedLinks,repeatedTitles,rows,originalReportsMatched:0,registryComplete:false,
  rightsVerified:false,automaticTransportEnabled:false,modelEligible:false};
}

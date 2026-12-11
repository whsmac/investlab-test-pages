import {sourceKey} from './briefing-source-lineage.mjs';
// Manual source review, not fact verification, automated detection or risk scoring.
export const SOURCES=Object.freeze([
 {name:'연준 H.6 통화량',url:'https://www.federalreserve.gov/releases/h6/',topic:'liquidity'},
 {name:'연준 SLOOS 은행대출',url:'https://www.federalreserve.gov/data/sloos.htm',topic:'credit'},
 {name:'연준 FOMC',url:'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm',topic:'rates'},
 {name:'BEA 기업이익',url:'https://www.bea.gov/data/income-saving/corporate-profits',topic:'earnings'},
 {name:'SEC EDGAR 공시',url:'https://www.sec.gov/search-filings',topic:'earnings'},
 {name:'BLS 경제지표 발표',url:'https://www.bls.gov/newsroom/',topic:'market'}
].map(Object.freeze));
export const SIGNALS=Object.freeze({liquidity:['money_growth','funding_stress'],rates:['policy_tightening','yield_pressure'],credit:['lending_standards','delinquency','refinancing'],earnings:['profit_pressure','capex_funding'],market:['valuation','volatility'],technology:['demand','capacity'],other:['other']});
export const CLAIMS=['official_release','reported_fact','expert_opinion','personal_claim','ai_interpretation','unknown'];
export const DIRECTIONS=['risk_increase','risk_ease','mixed','unknown'];
const institutions={'federalreserve.gov':'Federal Reserve','bea.gov':'BEA','sec.gov':'SEC EDGAR','bls.gov':'BLS'};
export function sourceCandidate(url){
 if(!url)return {host:null,institution:null,sourceVerified:false};
 const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)throw Error('출처 오류');
 const host=u.hostname.toLowerCase().replace(/^www\./,'').replace(/\.$/,'');
 const institution=Object.entries(institutions).find(([domain])=>host===domain||host.endsWith('.'+domain))?.[1]??null;
 return {host,institution,sourceVerified:false};
}
const key=r=>r.id+'|'+r.version;
export function activeEntries(report){
 if(report?.format!=='INVESTLAB_LOCAL_BRIEFING_V1'||report.modelEligible!==false)throw Error('브리핑 형식 오류');
 return [...report.sections.news,...report.sections.research];
}
export function annotate(report,annotations,input){
 const row=activeEntries(report).find(r=>key(r)===input.key);
 if(!row||!SIGNALS[row.topic]?.includes(input.signal)||!CLAIMS.includes(input.claim)||!DIRECTIONS.includes(input.direction))throw Error('검토 분류 오류');
 if(row.kind==='ai_response'&&input.claim!=='ai_interpretation')throw Error('AI 답변은 AI 해석으로만 분류');
 const src=sourceCandidate(row.sourceUrl);
 const originUrl=sourceKey(input.originUrl??'');
 if(input.claim==='official_release'&&(!src.institution||!['news','post','video'].includes(row.kind)))throw Error('공식 기관 URL 후보가 필요합니다');
 // Exact version, topic and direction only. Never infer independent origin from a hostname.
 return {...annotations,[input.key]:{key:input.key,signal:input.signal,claim:input.claim,direction:input.direction,...(originUrl?{originUrl}:{}),sourceVerified:false,modelEligible:false}};
}
export function recurringSignals(report,annotations){
 const buckets=new Map(),rows=activeEntries(report);
 for(const row of rows){
  const a=annotations[key(row)];if(!a)continue;
  const valid=annotate(report,{},a)[key(row)],s=sourceCandidate(row.sourceUrl),k=row.topic+'|'+valid.signal;
  if(!buckets.has(k))buckets.set(k,{topic:row.topic,signal:valid.signal,items:[],hosts:new Set(),institutions:new Set()});
  const b=buckets.get(k);b.items.push({id:row.id,version:row.version,title:row.title,...valid,source:s});
  if(valid.claim!=='ai_interpretation'&&s.host)b.hosts.add(s.host);
  if(valid.claim==='official_release'&&s.institution)b.institutions.add(s.institution);
 }
 return [...buckets.values()].map(b=>({topic:b.topic,signal:b.signal,items:b.items,recordCount:b.items.length,distinctHostCandidates:b.hosts.size,officialInstitutionCandidates:b.institutions.size,
  riskIncreaseCount:b.items.filter(x=>x.direction==='risk_increase').length,riskEaseCount:b.items.filter(x=>x.direction==='risk_ease').length,conflictingDirections:b.items.some(x=>x.direction==='risk_increase')&&b.items.some(x=>x.direction==='risk_ease'),
  independentSourcesVerified:false,sourceVerified:false,modelEligible:false,riskScore:null}));
}
export function sharePreview({title,summary,topic,tickers,consent}){
 if(consent!==true||typeof title!=='string'||title.length>160||!title.trim()||typeof summary!=='string'||summary.length>2000||!summary.trim()||!Object.hasOwn(SIGNALS,topic)||!Array.isArray(tickers)||new Set(tickers).size!==tickers.length||tickers.some(t=>!['NDX','SPX','MSFT','GOOGL','AMZN','META','TSLA','SPCX'].includes(t)))throw Error('공유용 제목·요약 및 확인 필요');
 return {format:'INVESTLAB_SHARE_PREVIEW_V1',title:title.trim(),summary:summary.trim(),topic,tickers:[...tickers],reviewStatus:'unverified',modelEligible:false,shared:false,automaticDelivery:false};
}

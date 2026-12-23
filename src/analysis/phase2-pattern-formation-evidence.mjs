// Local, user-declared formation evidence. Never infer institutional intent or causal effects.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const FORMATION_EVIDENCE_FORMAT='INVESTLAB_PATTERN_FORMATION_EVIDENCE_LOCAL_V1';
export const FORMATION_CATEGORIES=Object.freeze([['management-plan','기관 경영계획'],['investment-strategy','투자전략'],['performance-review','성과평가'],['market-environment','시장환경']].map(x=>Object.freeze(x)));
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const str=(s,n)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=n;
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&instant(s+'T00:00:00Z')!==null;
const url=s=>{try{const u=new URL(s);return str(s,2048)&&u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
export function reviewFormationEvidence(packet,result,{ticker,caseIndex=0,asOf,consent=false}={}){
 const now=instant(asOf);
 req(consent===true&&now!==null&&['NDX','SPX'].includes(ticker)&&exact(packet,['format','ticker','records'])&&packet.format===FORMATION_EVIDENCE_FORMAT&&packet.ticker===ticker&&Array.isArray(packet.records)&&packet.records.length<=1000,'연구자료 형식·지수·이용조건 확인');
 req(result&&day(result.queryStart)&&day(result.queryEnd)&&result.queryStart<=result.queryEnd&&instant(result.queryEnd+'T00:00:00Z')<=now&&Array.isArray(result.matches)&&Number.isInteger(caseIndex)&&caseIndex>=0&&caseIndex<result.matches.length,'분석 및 과거 사례 선택 필요');
 const c=result.matches[caseIndex];
 req([c.start,c.end,c.outcomeEnd].every(day)&&c.start<=c.end&&c.end<c.outcomeEnd&&c.outcomeEnd<result.queryStart,'과거 사례와 현재 구간 분리 오류');
 const ids=new Set();
 for(const r of packet.records){
  req(exact(r,['id','category','institution','observedOn','publishedAt','availableAt','sourceUrl','evidence'])&&str(r.id,100)&&!ids.has(r.id)&&FORMATION_CATEGORIES.some(x=>x[0]===r.category)&&str(r.institution,160)&&day(r.observedOn)&&instant(r.publishedAt)!==null&&instant(r.availableAt)!==null&&instant(r.publishedAt)<=instant(r.availableAt)&&url(r.sourceUrl)&&str(r.evidence,2000),'근거 ID·분류·출처·시점 오류');
  ids.add(r.id);
 }
 const roles=[['historical-start',c.start],['historical-end',c.end],['current-start',result.queryStart],['current-end',result.queryEnd]];
 const snapshots=roles.map(([role,date])=>{const cutoff=instant(date+'T00:00:00Z');return {role,date,groups:FORMATION_CATEGORIES.map(([id,label])=>({id,label,records:packet.records.filter(r=>r.category===id&&r.observedOn<date&&instant(r.availableAt)<=cutoff).sort((x,y)=>instant(x.availableAt)-instant(y.availableAt)||x.id.localeCompare(y.id)).map(r=>({...r}))}))};});
 return {ticker,caseIndex,snapshots,windowPairs:compareFormationWindows(snapshots),sourceVerified:false,calendarVerified:false,causality:null,modelEligible:false};
}

// A prior report remains visible in a snapshot but cannot count as a new observation.
function compareFormationWindows([pastStart,pastEnd,nowStart,nowEnd]){
 const pairs=[];
 for(const [i,[category,label]] of FORMATION_CATEGORIES.entries()){
  const institutions=new Map();
  for(const [side,start,end] of [['historical',pastStart,pastEnd],['current',nowStart,nowEnd]]){
   for(const record of end.groups[i].records){
    if(record.observedOn<start.date)continue;
    const {institution}=record;
    if(!institutions.has(institution))institutions.set(institution,{category,label,institution,historical:[],current:[]});
    institutions.get(institution)[side].push(record);
   }
  }
  for(const pair of institutions.values()){
   pair.comparable=pair.historical.length>0&&pair.current.length>0;
   pairs.push(pair);
  }
 }
 return pairs.sort((a,b)=>Number(b.comparable)-Number(a.comparable));
}

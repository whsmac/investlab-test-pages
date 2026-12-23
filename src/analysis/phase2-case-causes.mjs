// Descriptive comparison of declared hypotheses, never an input to signal evaluation.
import {RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
export const causeDomains=RISK_DOMAINS;
const clean=value=>value.trim().normalize('NFC').replace(/\s+/gu,' ');
const requireValue=(condition,message)=>{if(!condition)throw Error(message);};
const fields=['date','domain','hypothesis','stance','source','availableDate'];
export function compareCauseNotes(result,notes,{consent=false,asOf}={}){
 const now=parseResearchInstant(asOf);
 requireValue(consent===true&&now!==null&&Array.isArray(notes)&&notes.length<=210,'연구 동의와 원인 자료를 확인하세요.');
 const byDate=new Map([result.comparisonDate,...result.cases.map(c=>c.date)].map(date=>[date,[]]));
 const normalized=[];
 for(const note of notes){
  requireValue(note&&typeof note==='object'&&!Array.isArray(note)&&Object.keys(note).length===fields.length&&
   fields.every(k=>Object.hasOwn(note,k)&&typeof note[k]==='string'),'원인 기록 형식 오류');
  const {date,domain,stance,availableDate}=note,rows=byDate.get(date);
  requireValue(rows&&rows.length<10&&causeDomains.some(d=>d.id===domain)&&['support','counter'].includes(stance),'대상일·위험분야·근거 구분 또는 날짜별 10건 한도를 확인하세요.');
  const hypothesis=clean(note.hypothesis),source=clean(note.source);
  requireValue(hypothesis&&hypothesis.length<=100&&source&&source.length<=200,'가설과 근거 출처를 입력하세요.');
  requireValue(/^\d{4}-\d{2}-\d{2}$/.test(availableDate)&&parseResearchInstant(availableDate+'T00:00:00Z')!==null&&
   availableDate<=new Date(now).toISOString().slice(0,10),'가용일은 실제 달력의 오늘 이전 또는 오늘 날짜여야 합니다.');
  const row={date,domain,hypothesis,stance,source,availableDate};
  requireValue(!rows.some(x=>x.domain===domain&&x.hypothesis===hypothesis&&x.source===source&&x.stance===stance),'같은 출처의 가설과 근거 구분이 중복됩니다.');
  rows.push(row);normalized.push(row);
 }
 function group(date,priorOnly){
  const map=new Map();
  for(const x of byDate.get(date)){
   if(priorOnly&&x.availableDate>=date)continue;
   const key=JSON.stringify([x.domain,x.hypothesis]);
   if(!map.has(key))map.set(key,{domain:x.domain,hypothesis:x.hypothesis,notes:[]});
   map.get(key).notes.push(x);
  }
  return map;
 }
 function compare(date,priorOnly){
  const left=group(date,priorOnly),right=group(result.comparisonDate,priorOnly);
  const pairs=[];
  for(const [key,a] of left){
   const b=right.get(key);
   if(!b)continue;
   const stances=new Set([...a.notes,...b.notes].map(x=>x.stance));
   const sharedSource=a.notes.some(x=>b.notes.some(y=>y.source===x.source));
   pairs.push({domain:a.domain,hypothesis:a.hypothesis,sharedSource,
    relation:stances.size>1?'mixed':a.notes[0].stance});
  }
  const commonDomains=[...new Set([...left.values()].map(v=>v.domain))].filter(d=>[...right.values()].some(v=>v.domain===d));
  return {comparable:!!left.size&&!!right.size,past:left.size,current:right.size,commonDomains,pairs};
 }
 return {notes:normalized,cases:result.cases.map(c=>({id:c.id,date:c.date,prior:compare(c.date,true),all:compare(c.date,false)})),
  causalityVerified:false,independenceVerified:false,modelEligible:false};
}

// R03 / I12. Sample standard deviation of adjacent simple returns, in percent.
// The supplied prior path excludes the anchor and never spans a segment gap.
export function priorReturnVolatility(path){
 if(path?.status!=='complete'||![20,60].includes(path.window)||path.normalized?.length!==path.window)return null;
 let mean=0,squares=0;
 for(let i=1;i<path.window;i++){
  const prev=path.normalized[i-1],next=path.normalized[i];
  if(!Number.isFinite(prev)||!Number.isFinite(next)||prev<=0||next<=0)return null;
  const change=100*(next/prev-1),delta=change-mean;
  mean+=delta/i;
  squares+=delta*(change-mean);
 }
 const sd=Math.sqrt(squares/(path.window-2));
 return Number.isFinite(sd)?sd:null;
}

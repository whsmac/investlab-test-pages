// Select observations chronologically, before inspecting the outcome. An unresolved
// selected record blocks later selection; never cherry-pick matured records.
import {TICKERS} from '../src/analysis/research-dashboard.mjs';
import {scoreResearch,COMPOSITE_V2,LOGISTIC_V3} from '../src/analysis/composite-patterns.mjs';
import {validateForwardReview} from '../src/analysis/model-review.mjs';
const allowed=new Set(['5271b7f6e9e0390d473a8bda4df166fccd32e0be','369541adce03f296eb1da67b7852c72c22f78c2c']);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const score=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
function beforeOpen(r,d){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(r.recordedAt)).map(x=>[x.type,x.value]));
 const date=p.year+'-'+p.month+'-'+p.day,time=p.hour+':'+p.minute;
 return date>d&&(date<r.nextSession||date===r.nextSession&&time<'09:30');
}
export function buildForwardReview(records,outcomes,{additionalAllowed=[]}={}){
 const accepted=new Set([...allowed,...additionalAllowed.filter(s=>/^[a-f0-9]{40}$/.test(s))]);
 const dates=Object.keys(records).sort();if(dates.length>30000)throw Error('archive too large');
 for(const d of dates){const r=records[d];if(!day(d)||r?.session!==d||r.format!=='INVESTLAB_SHADOW_OBSERVATION_V1'||r.notificationsEnabled!==false||!accepted.has(r.modelCommit)||JSON.stringify(r.parameters)!==JSON.stringify(COMPOSITE_V2)||JSON.stringify(r.logisticParameters)!==JSON.stringify(LOGISTIC_V3)||r.observationMode!=='DAILY_RESEARCH_ONLY'||!Number.isFinite(Date.parse(r.recordedAt))||!day(r.nextSession)||r.nextSession<=d||!beforeOpen(r,d))throw Error('unknown frozen record');}
 if(Object.keys(outcomes).some(d=>!Object.hasOwn(records,d)))throw Error('orphan outcome');
 const series={};
 for(const k of TICKERS){
  const eligible=dates.filter(d=>{const f=records[d].series[k];return f?.status==='FROZEN'&&f.observedThrough===d&&score(f.v2Frequency)&&score(f.v3Score);});
  const rows=[];let lastEnd='',pending=false;
  for(const d of eligible){
   if(d<lastEnd)continue;
   const f=records[d].series[k],o=outcomes[d]?.[k];
   if(!o){pending=true;break;}
   if(o.status!=='MATURED'||o.observedThrough!==d||!day(o.outcomeEnd)||o.outcomeEnd<records[d].nextSession||!Number.isFinite(o.worstFromStartPct)||o.worstFromStartPct>0||o.worstFromStartPct< -100||!Number.isFinite(o.forwardReturnPct)||o.forwardReturnPct<o.worstFromStartPct||o.actual!==Number(o.worstFromStartPct<=-10)||!Number.isFinite(Date.parse(o.scoredAt))||Date.parse(o.scoredAt)<Date.parse(o.outcomeEnd)||o.v2Frequency!==f.v2Frequency||o.v3Score!==f.v3Score||![0,1].includes(o.actual)||(o.actual===1?(!Number.isInteger(o.lead)||o.lead<1||o.lead>20):o.lead!==null))throw Error('invalid matured outcome');
   rows.push({actual:o.actual,lead:o.lead,v2:f.v2Frequency,v3:f.v3Score});lastEnd=o.outcomeEnd;
  }
  series[k]={n:rows.length,eligibleRecords:eligible.length,pending,v2:scoreResearch(rows,'v2'),v3:scoreResearch(rows,'v3')};
 }
 return validateForwardReview({format:'INVESTLAB_FORWARD_REVIEW_V1',notificationsEnabled:false,nonoverlapping:true,recordCount:dates.length,latestSession:dates.at(-1)??null,series});
}

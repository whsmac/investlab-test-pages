// Declared pattern and wave interpretations, not automated recognition or forecasting.
import {splitEventRows} from './phase2-event-discovery.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const PATTERN_CLAIMS_FORMAT='INVESTLAB_PATTERN_CLAIMS_LOCAL_V1';
export const PEER_HYPOTHESIS_FORMAT='INVESTLAB_PEER_PATTERN_LOCAL_V1';
export const TOP_PATTERNS=Object.freeze([
 ['single-top','외봉','한 개의 고점과 이후 지지선 이탈 후보'],
 ['double-top','쌍봉','두 고점과 중간 저점, 지지선 이탈 후보'],
 ['head-shoulders','헤드앤숄더','좌우 어깨와 더 높은 머리, 목선 이탈 후보'],
 ['rounded-top','원형천장','상승 속도 둔화와 완만한 하락 전환 후보'],
 ['inverse-cup-handle','역컵앤핸들','둥근 고점 이후 반등 손잡이와 하향 이탈 후보'],
 ['rising-wedge','상승쐐기','상승 고저점의 수렴 및 하단 이탈 후보'],
 ['broadening-rising-wedge','확산형 상승쐐기','상승 고저점의 확산 및 하단 이탈 후보']
]);
export const WAVE_STAGES=Object.freeze(['1','2','3','4','5','a','b','c']);
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const str=(s,n=1000)=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=n;
const token=s=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(s);
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&instant(s+'T00:00:00Z')!==null;
const url=s=>{try{const u=new URL(s);return str(s,2048)&&u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const pct=(v,a)=>100*(v/a-1);
const copy=x=>JSON.parse(JSON.stringify(x));
function priorDay(t){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(t)).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;}
export function reviewPatternClaims(p,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(p,['format','ticker','cutoff','anchorDate','horizon','priceSource','observations','claims'])&&p.format===PATTERN_CLAIMS_FORMAT&&['NDX','SPX'].includes(p.ticker)&&instant(p.cutoff)!==null&&instant(p.cutoff)<=now&&day(p.anchorDate)&&p.anchorDate<priorDay(instant(p.cutoff))&&[5,10,20,60,120,240].includes(p.horizon)&&url(p.priceSource),'연구 기준 또는 자료 이용조건 오류');
 req(Array.isArray(p.observations)&&p.observations.length<=12000&&p.observations.every(x=>exact(x,['date','close'])),'종가 자료 형식 오류');
 const groups=splitEventRows(p.observations),g=groups.find(x=>x.some(y=>y.date===p.anchorDate)),i=g?.findIndex(x=>x.date===p.anchorDate)??-1;
 // Strict prior NY day, no future prices, exact latest available supplied prior close.
 const date=priorDay(instant(p.cutoff)),latest=p.observations.filter(x=>x.date<date).at(-1);
 const anchor=g&&latest?.date===p.anchorDate&&latest.close!==null?g[i]:null;
 const post=anchor?g.slice(i+1).filter(x=>x.date>date&&x.date<priorDay(now)).slice(0,p.horizon):[];
 const complete=post.length===p.horizon;
 let peak=anchor?.close??null,mdd=0;for(const r of post){peak=Math.max(peak,r.close);mdd=Math.min(mdd,pct(r.close,peak));}
 req(Array.isArray(p.claims)&&p.claims.length>=1&&p.claims.length<=20&&new Set(p.claims.map(x=>x.id)).size===p.claims.length,'고유 해석 후보 1~20개 필요');
 const claims=p.claims.map(c=>{
  req(exact(c,['id','kind','pattern','stage','origin','sourceUrl','publishedAt','availableAt','interpretation','counterargument','pivots','targetPct','invalidatePct'])&&token(c.id)&&['top','wave','other'].includes(c.kind)&&['external','researcher'].includes(c.origin)&&url(c.sourceUrl)&&instant(c.publishedAt)!==null&&instant(c.availableAt)!==null&&instant(c.publishedAt)<=instant(c.availableAt)&&instant(c.availableAt)<=instant(p.cutoff)&&str(c.interpretation)&&str(c.counterargument),'해석 근거/가용시각 오류');
  req(c.kind==='top'?TOP_PATTERNS.some(x=>x[0]===c.pattern)&&c.stage===null:c.kind==='wave'?c.pattern===null&&WAVE_STAGES.includes(c.stage):c.pattern===null&&c.stage===null,'패턴 또는 파동 분류 오류');
  req(Number.isFinite(c.targetPct)&&Number.isFinite(c.invalidatePct)&&c.targetPct> -100&&c.invalidatePct> -100&&Math.abs(c.targetPct)<=1000&&Math.abs(c.invalidatePct)<=1000&&c.targetPct*c.invalidatePct<0,'반대 방향 목표/폐기 수익률 필요');
  req(Array.isArray(c.pivots)&&c.pivots.length>=1&&c.pivots.length<=20&&c.pivots.every((v,j)=>exact(v,['date','label'])&&day(v.date)&&v.date<=p.anchorDate&&(!j||v.date>c.pivots[j-1].date)&&str(v.label,40)),'판독점 순서/기준일 오류');
  if(c.kind==='wave')req(c.pivots.length===WAVE_STAGES.indexOf(c.stage)+1&&c.pivots.every((v,j)=>v.label===WAVE_STAGES[j]),'파동 1~5/a~c 순차 판독점 필요');
  const pivots=c.pivots.map(v=>({...v,close:anchor?g.find(r=>r.date===v.date)?.close??null:null}));
  const ready=anchor!==null&&anchor!==undefined&&pivots.every(v=>v.close!==null);
  const hit=(ret,t)=>t>0?ret>=t-1e-9:ret<=t+1e-9;
  let first=null,targetDate=null,invalidateDate=null;
  if(ready)for(const v of post){const ret=pct(v.close,anchor.close);if(targetDate===null&&hit(ret,c.targetPct))targetDate=v.date;if(invalidateDate===null&&hit(ret,c.invalidatePct))invalidateDate=v.date;if(first===null&&(targetDate||invalidateDate))first=targetDate?'target':'invalidated';}
  const status=!ready?'missing-points':first??(complete?'neither':'incomplete');
  return {...copy(c),pivots,status,targetDate,invalidateDate,observed:ready?post.length:0,returnPct:ready&&complete?pct(post.at(-1).close,anchor.close):null,maxDrawdownPct:ready&&complete?mdd:null};
 });
 return {ticker:p.ticker,cutoff:p.cutoff,anchorDate:p.anchorDate,anchorClose:anchor?.close??null,horizon:p.horizon,priceSource:p.priceSource,claims,sourceVerified:false,calendarVerified:false,registeredTimeVerified:false,patternDetected:false,waveCountVerified:false,modelEligible:false,probability:null};
}
// Append declared alternatives to the exact same input context; never overwrite an existing claim.
export function appendPatternClaims(current,addition,opts={}){
 reviewPatternClaims(current,opts);reviewPatternClaims(addition,opts);
 req(['format','ticker','cutoff','anchorDate','horizon','priceSource'].every(k=>current[k]===addition[k])&&
  current.observations.length===addition.observations.length&&current.observations.every((v,i)=>v.date===addition.observations[i].date&&v.close===addition.observations[i].close),'같은 지수·기준시각·관측자료·후속기간만 추가 가능');
 const merged={...copy(current),claims:[...copy(current.claims),...copy(addition.claims)]};
 reviewPatternClaims(merged,opts);
 return merged;
}
// Preserve the colleague's original statement and a separately attributed extension; never invent either.
export function reviewPeerHypothesis(p,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(p,['format','id','ticker','original','extension'])&&p.format===PEER_HYPOTHESIS_FORMAT&&token(p.id)&&['NDX','SPX','both'].includes(p.ticker),'동료 연구 형식 오류');
 const a=p.original,b=p.extension;
 req(exact(a,['text','recordedAt','sourceUrl'])&&str(a.text,2000)&&(a.recordedAt===null||instant(a.recordedAt)!==null&&instant(a.recordedAt)<=instant(asOf))&&(a.sourceUrl===null||url(a.sourceUrl)),'동료 최초 가설 확인 필요');
 req(b===null||exact(b,['text','recordedAt','testCondition','counterargument'])&&str(b.text,2000)&&(b.recordedAt===null||instant(b.recordedAt)!==null&&instant(b.recordedAt)<=instant(asOf)&&(a.recordedAt===null||instant(b.recordedAt)>=instant(a.recordedAt)))&&str(b.testCondition,1000)&&str(b.counterargument,1000),'발전 가설/검증조건 오류');
 return {...copy(p),sourceVerified:false,sharedPublished:false,modelEligible:false};
}
export function peerDraft(p,opts){const r=reviewPeerHypothesis(p,opts);const parts=['시장 패턴 반복 가설 연구 · '+r.id+' · '+r.ticker,'동료 최초 가설 (원문 선언, 미검증)\n'+r.original.text,'최초 기록 시각 '+(r.original.recordedAt??'미확인')+(r.original.sourceUrl?'\n출처 '+r.original.sourceUrl:''),r.extension?'사용자 발전 가설 (별도)\n'+r.extension.text+'\n기록 '+(r.extension.recordedAt??'미확인')+'\n검증조건 '+r.extension.testCondition+'\n반대 근거 '+r.extension.counterargument:'사용자 발전 가설 미등록','검증 전 · 공동 게시 아님'];const body=parts.join('\n\n');req(body.length<=5000,'기존 간편 초안 길이 한도 초과');return body;}

// Approved user-reported idea, not an independently obtained colleague transcript.
export function initialPeerPatternResearch(){return {format:PEER_HYPOTHESIS_FORMAT,id:'peer-pattern-19-9',ticker:'both',original:{text:'사용자 전달 요지(동료 직접 원문 미확보): 양복 재단에 쓰는 본처럼 과거의 가이드를 따라 주가가 움직이는 반복 패턴이 나타날 수 있으며 기관의 집단적 행동과 관련될 수 있다는 경험적 가설.',recordedAt:null,sourceUrl:'https://github.com/whsmac/investlab-test-pages/blob/docs/phase2-confirmed-requirements-20261213/docs/phase2/requirements/source-24-risk-review-transcript.txt#L1176-L1180'},extension:{text:'사용자 발전 가설: 기관은 경영계획과 주어진 기간의 목표수익률에 맞추어 일정한 공식이나 실행 패턴을 설정할 수 있다. 시장환경이 달라지면 결과가 달라질 수 있다.',recordedAt:null,testCondition:'사전 고정한 유사도 조건, 비중첩 과거 사례와 후행 검증구간에서 주가·거래량·시장환경을 비교한다.',counterargument:'기관별 전략·자금흐름·시장환경의 변화와 우연한 유사성을 구분해야 한다. 기관 집단 행동의 인과는 미검증.'}};}

// Compare the supplied labels only. Never infer a pivot from later prices.
export function waveAlternatives(review){
 const waves=review.claims.filter(c=>c.kind==='wave');
 const pairs=[];
 for(const [i,a] of waves.entries())for(const b of waves.slice(i+1)){
  const limit=Math.min(a.pivots.length,b.pivots.length);
  let shared=0;
  while(shared<limit&&a.pivots[shared].date===b.pivots[shared].date)shared++;
  const relation=shared<limit?'different-date':a.stage===b.stage?'same':'extension';
  const complete=[a,b].every(c=>c.returnPct!==null);
  const ready=[a,b].every(c=>c.status!=='missing-points');
  pairs.push({a:a.id,b:b.id,shared,relation,firstDifference:WAVE_STAGES[shared]&&relation!=='same'?WAVE_STAGES[shared]:null,
   dateA:a.pivots[shared]?.date??null,dateB:b.pivots[shared]?.date??null,
   opposite:a.targetPct*b.targetPct<0,ready,complete});
 }
 return pairs;
}

// Compare a longer copy of the same research file. The saved interpretation,
// counterargument, pivot order and previous prices must survive the update.
export function extendPatternObservations(current,incoming,opts={}){
 const before=reviewPatternClaims(current,opts);
 const after=reviewPatternClaims(incoming,opts);
 const sameKeys=['format','ticker','anchorDate','cutoff','horizon','priceSource'];
 req(sameKeys.every(k=>current[k]===incoming[k]),'지수·출처·시점 또는 검토 기간 불일치');
 const canonical=obj=>JSON.stringify(obj,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
 const originals=new Map(current.claims.map(x=>[x.id,canonical(x)]));
 req(current.claims.length===incoming.claims.length&&incoming.claims.every(x=>originals.get(x.id)===canonical(x)),'기존 해석의 근거·조건 또는 판독점 변경');
 const start=current.observations.length;
 req(incoming.observations.length>start&&current.observations.every((r,i)=>
  r.date===incoming.observations[i].date&&r.close===incoming.observations[i].close),'기존 시세 변경 또는 신규 관측 없음');
 const firstDay=priorDay(instant(current.cutoff)),today=priorDay(instant(opts.asOf));
 req(incoming.observations.slice(start).every(x=>x.date>firstDay&&x.date<today&&x.close!==null),'기준일 이후 완료된 뉴욕 일자의 종가만 추가 가능');
 const observations=r=>Math.max(...r.claims.map(x=>x.observed));
 const oldCount=observations(before),newCount=observations(after);
 req(newCount>oldCount&&newCount-oldCount===incoming.observations.length-start,'기준·판독점 누락, 관측 단절 또는 검토 기간 초과');
 return {packet:{...copy(current),observations:copy(incoming.observations)},oldCount,newCount};
}

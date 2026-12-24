import {researchIndexLabel,researchObservationPeriod} from './phase2-research-labels.mjs';
// Local pattern summary handoff. Only bounded calculated metadata; no raw prices, source text or private holdings.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {reviewPatternCalendar,reviewPatternContext} from './phase2-pattern-window.mjs';
import {saveDraft} from './knowledge-drafts.mjs';
export const PATTERN_CASE_FORMAT='INVESTLAB_PATTERN_CASE_LOCAL_V1';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&instant(d+'T00:00:00Z')!==null;
const count=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const metric=n=>n===null||Number.isFinite(n);
const roles=['historical-start','historical-end','historical-followup','current-start','current-end'];
const ids=['month-start','month-end','quarter-end','year-end'];
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
export function readPatternCase(raw,{asOf,consent=false}={}){
 const c=raw?.case;
 req(consent===true&&instant(asOf)!==null&&exact(raw,['format','case'])&&raw.format===PATTERN_CASE_FORMAT&&exact(c,['ticker','queryStart','queryEnd','searchFrom','horizon','matchCount','selected','calendar','context'])&&['NDX','SPX'].includes(c.ticker),'패턴 사례 및 이용조건 확인');
 const s=c.selected;
 req([c.queryStart,c.queryEnd,c.searchFrom].every(day)&&c.searchFrom<=c.queryStart&&c.queryStart<=c.queryEnd&&instant(c.queryEnd+'T00:00:00Z')<=instant(asOf)&&count(c.horizon,240)&&c.horizon>=1&&count(c.matchCount,20)&&c.matchCount>=1,'구간 및 표본 오류');
 req(exact(s,['rank','start','end','outcomeEnd','distancePct','forwardReturnPct','maxDrawdownPct'])&&count(s.rank,c.matchCount)&&s.rank>=1&&[s.start,s.end,s.outcomeEnd].every(day)&&c.searchFrom<=s.start&&s.start<=s.end&&s.end<s.outcomeEnd&&s.outcomeEnd<c.queryStart&&[s.distancePct,s.forwardReturnPct,s.maxDrawdownPct].every(Number.isFinite)&&s.distancePct>=0&&s.forwardReturnPct>=-100&&s.maxDrawdownPct>=-100&&s.maxDrawdownPct<=0,'선택 사례 오류');
 req(Array.isArray(c.calendar)&&c.calendar.length===4&&c.calendar.every((g,i)=>exact(g,['id','referenceCount','medianDifferencePctPoints','currentCount'])&&g.id===ids[i]&&count(g.referenceCount,12000)&&count(g.currentCount,240)&&metric(g.medianDifferencePctPoints)&&(g.referenceCount>=10||g.medianDifferencePctPoints===null)),'경영주기 요약 오류');
 req(c.context===null||Array.isArray(c.context)&&c.context.length===5&&c.context.every((x,i)=>exact(x,['role','date','statementCount','availableIndicators','staleIndicators','missingIndicators'])&&x.role===roles[i]&&x.date===[s.start,s.end,s.outcomeEnd,c.queryStart,c.queryEnd][i]&&count(x.statementCount,1000)&&[x.availableIndicators,x.staleIndicators,x.missingIndicators].every(n=>count(n,40))&&x.availableIndicators+x.staleIndicators+x.missingIndicators===40),'시점별 자료 요약 오류');
 return {packet:JSON.parse(canonical(raw)),sourceVerified:false,calendarVerified:false,shared:false,modelEligible:false};
}
export function makePatternCase(result,rows,{ticker,searchFrom,caseIndex=0,contextPacket=null,asOf,consent=false}={}){
 req(consent===true&&result&&Array.isArray(result.matches)&&Number.isInteger(caseIndex)&&caseIndex>=0&&caseIndex<result.matches.length,'분석 사례 및 내보내기 확인');
 const x=result.matches[caseIndex],cal=reviewPatternCalendar(rows,{ticker,start:result.queryStart,end:result.queryEnd,searchFrom});
 const r=contextPacket===null?null:reviewPatternContext(contextPacket,result,{ticker,caseIndex,asOf,consent:true});
 const context=r?.snapshots.map(s=>({role:s.role,date:s.date,statementCount:s.statementCount,availableIndicators:s.domains.reduce((a,d)=>a+d.availableForReview,0),staleIndicators:s.domains.reduce((a,d)=>a+d.stale,0),missingIndicators:s.domains.reduce((a,d)=>a+d.unavailable,0)}))??null;
 return readPatternCase({format:PATTERN_CASE_FORMAT,case:{ticker,queryStart:result.queryStart,queryEnd:result.queryEnd,searchFrom,horizon:result.horizon,matchCount:result.matches.length,selected:{rank:caseIndex+1,start:x.start,end:x.end,outcomeEnd:x.outcomeEnd,distancePct:x.distancePct,forwardReturnPct:x.forwardReturnPct,maxDrawdownPct:x.maxDrawdownPct},calendar:cal.groups.map(g=>({id:g.id,referenceCount:g.reference.count,medianDifferencePctPoints:g.medianDifferencePctPoints,currentCount:g.current.count})),context}},{asOf,consent});
}
export function appendPatternCase(records,raw,{consent=false,id,now}={}){
 const r=readPatternCase(raw,{consent,asOf:now}),c=r.packet.case,s=c.selected,body=canonical(r.packet);
 const key='INVESTLAB_PATTERN_CASE_KEY '+JSON.stringify([c.ticker,c.queryStart,c.queryEnd,c.searchFrom,c.horizon,s.start,s.end,s.outcomeEnd]);
 const prior=records.filter(x=>x.version===1&&typeof x.evidence==='string'&&x.evidence.startsWith(key+'\n'));
 if(prior.some(x=>x.body===body))return {records,duplicate:true,id:prior.find(x=>x.body===body).id};
 // Different observations are a separate note, never overwrite an earlier summary.
 const title='유사패턴 연구 '+researchIndexLabel(c.ticker)+' '+c.queryEnd+' · '+s.start+'~'+s.end;
 const draft={kind:'research_note',topic:'market',tickers:[c.ticker],title,body,sourceUrl:'',author:'패턴 로컬 검토',publishedDate:'',observedDate:c.queryEnd,expiresDate:'',evidence:key+'\n선택 사례 및 경영주기 기술통계, 선택 시 기관 발표수·16개 위험분야 자료 확보수만 전달. 원본/거래일/가용시점 독립 검증 전.',counterargument:'유사성은 인과 또는 미래 성과가 아닙니다. 기관 행동·자금흐름의 실제 근거, 대조군, 자료 진위 및 표본 독립성을 별도 검증해야 합니다. 자동 공유 및 모델 반영 없음.'};
 return {records:saveDraft(records,draft,{id,now}),duplicate:false,id};
}

// Display validated coordinates only. A past outcome cannot supply a future target.
export function patternPeriodLines(c){
 const s=c.selected;
 return [
  '연구 기준일 '+c.queryEnd+' · 비교 구간 '+c.queryStart+' ~ '+c.queryEnd,
  '과거 유사 구간 '+s.start+' ~ '+s.end,
  '과거 후속 '+researchObservationPeriod(c.horizon)+' · 기준 종가일 '+s.end+' ~ 관측 종료일 '+s.outcomeEnd,
  '현재 비교 구간의 예측 목표일은 이 요약에 없습니다.'
 ];
}

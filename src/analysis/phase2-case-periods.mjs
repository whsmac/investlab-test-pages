// Reconstruct display metadata only from the selected, validated local version.
import {PATTERN_CASE_FORMAT,readPatternCase} from './pattern-knowledge-case.mjs';
import {readForecastCase} from './forecast-knowledge-case.mjs';
import {makeAIRequest} from './knowledge-drafts.mjs';
import {researchObservationPeriod} from './phase2-research-labels.mjs';

export function casePeriodSummary(record){
 if(record?.kind!=='research_note'||record.topic!=='market'||record.tickers?.length!==1)return null;
 try{
  const raw=JSON.parse(record.body);
  const asOf=record.createdAt;
  if(raw.case.ticker!==record.tickers[0])return null;
  const key=record.evidence.split('\n')[0];
  if(raw.format===PATTERN_CASE_FORMAT){
   const {packet:{case:c}}=readPatternCase(raw,{asOf,consent:true});
   const s=c.selected;
   if(record.observedDate!==c.queryEnd||key!=='INVESTLAB_PATTERN_CASE_KEY '+JSON.stringify([c.ticker,c.queryStart,c.queryEnd,c.searchFrom,c.horizon,s.start,s.end,s.outcomeEnd]))return null;
   return [
    '비교 구간 '+c.queryStart+' ~ '+c.queryEnd,
    '과거 유사 구간 '+s.start+' ~ '+s.end,
    '후속 '+researchObservationPeriod(c.horizon)+' · 기준 종가일 '+s.end+' ~ 관측 종료일 '+s.outcomeEnd,
    '자료에 기록된 관측 수 기준이며 달력 기간과 다를 수 있습니다. 공식 거래일 미검증.'
   ].join('\n');
  }
  const {packet:{case:c}}=readForecastCase(raw,{asOf});
  if(record.observedDate!==c.targetDate||key!=='INVESTLAB_CASE_KEY '+JSON.stringify([c.ticker,c.mode,c.seriesId,c.version]))return null;
  return '예측 기준일 '+c.baseDate+' ~ 목표일 '+c.targetDate+'\n거래일 목록이 없어 거래일 수와 기간 명칭은 산출하지 않습니다.';
 }catch{return null;}
}

export function caseAIRequest(record,options){
 const request=makeAIRequest(record,options);
 if(options.includeText===true){
  const summary=casePeriodSummary(record);
  if(summary)request.context.periodSummary=summary;
 }
 return request;
}

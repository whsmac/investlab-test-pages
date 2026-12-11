// One local research input for the existing A/B/C/D algorithms. No live prediction.
import {prepareFactorialFeatures,matchFactorial} from './wave-factorial.mjs';
import {auditShortEnvironmentCoverage,matchShortEnvironment} from './short-environment-matching.mjs';
export const M2_BREAK='2026-07-28';
export function prepareLocalComparison(packet,daily,m2,{consent=false,regime='pre_break'}={}){
 if(consent!==true||packet?.format!=='INVESTLAB_LOCAL_WAVE_INPUT_V1'||Object.keys(packet).sort().join('|')!=='asOf|calendarSessions|format|rows|ticker'||!['pre_break','post_break'].includes(regime))throw Error('자료 규격 또는 이용권한 확인 필요');
 if(!Array.isArray(m2)||!m2.length||!m2.every(r=>typeof r.documentDate==='string'&&(r.documentDate<M2_BREAK)===(regime==='pre_break')))throw Error('M2 정의 구간을 섞을 수 없습니다.');
 if((packet.asOf<M2_BREAK)!==(regime==='pre_break'))throw Error('지수 기준일과 M2 정의 구간 불일치');
 if(!Array.isArray(packet.calendarSessions)||packet.calendarSessions.some(d=>[0,6].includes(new Date(d).getUTCDay()))||packet.calendarSessions[0]<'1990-01-01'||packet.rows?.at(-1)?.close===null)throw Error('거래일 또는 완료 종가 오류');
 // Exclude cross-regime historical prices from matching, not just the query.
 // Pre-break price history is retained for technical warmup only in post-break comparisons.
 const end=packet.calendarSessions.indexOf(packet.asOf);
 if(end<0)throw Error('기준일 오류');
 const sessions=packet.calendarSessions.slice(0,end+1);
 const market=daily.filter(r=>r.date<=packet.asOf);
 const editions=m2.filter(r=>r.documentDate<=packet.asOf);
 const coverage=auditShortEnvironmentCoverage(sessions,market,editions);
 const features=prepareFactorialFeatures(packet,market,editions).filter(r=>regime==='pre_break'||r.date>=M2_BREAK);
 return {ticker:packet.ticker,asOf:packet.asOf,regime,coverage,features,missingPrices:packet.rows.filter(r=>r.close===null).length};
}
export function runLocalComparison(prepared,{window=20,horizon=20,thresholdPct=10}={}){
 const opts={ticker:prepared.ticker,asOf:prepared.asOf,window,horizon,thresholdPct};
 return {factorial:matchFactorial(prepared.features,opts),short:[5,20].includes(window)&&[5,10,20].includes(horizon)?matchShortEnvironment(prepared.features,opts):null,modelEligible:false,actualAlertsEnabled:false};
}
export function sampleComparisonInput(){
 const sessions=[];for(let i=0;sessions.length<2500;i++){const d=new Date(Date.UTC(2012,0,2+i));if(![0,6].includes(d.getUTCDay()))sessions.push(d.toISOString().slice(0,10));}
 const rows=sessions.map((date,i)=>({date,close:100*(1+i*.0004)*(1+.15*Math.sin(i/9)+.03*Math.cos(i/27))}));
 const daily=sessions.map((date,i)=>({date,vix:20+3*Math.sin(i/30),yieldPct:3+.5*Math.cos(i/80),vixEvidenceHash:'a'.repeat(64),yieldEvidenceHash:'b'.repeat(64)}));
 const m2=[];
 for(let y=2011;y<=2022;y++)for(let m=0;m<12;m++){const doc=new Date(Date.UTC(y,m,15)).toISOString().slice(0,10),periodEnd=new Date(Date.UTC(y,m,0)).toISOString().slice(0,10);if(doc<=sessions.at(-1))m2.push({documentDate:doc,periodEnd,yoyPct:5+Math.sin(m),evidenceHash:'c'.repeat(64),definitionHash:'d'.repeat(64),firstAvailableVerified:false,modelEligible:false});}
 return {packet:{format:'INVESTLAB_LOCAL_WAVE_INPUT_V1',ticker:'NDX',asOf:sessions.at(-1),calendarSessions:sessions,rows},daily,m2};
}

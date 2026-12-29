import {ndxValuationReport} from '../market/phase15-ndx-valuation-report.mjs';
import {heldScenario} from './held-scenario.mjs';
import {el,fold,fmt} from './ui.mjs';

const id='nasdaq100_forward_pe';
// Post-publication sensitivity only. Never infer an observation date from the
// article timestamp, or attach the result to a saved forecast.
export function ndxStudy(symbol,rows,forecast,knownAt=new Date().toISOString()){
 const report=ndxValuationReport(knownAt);
 const last=rows.at(-1),{coverage,estimates}=forecast;
 if(!report||symbol!=='NDX'||!coverage?.excluded?.some(d=>d.id===id)||
    coverage.used.some(d=>d.id===id)||estimates.length!==10||
    last?.date!=='2026-12-28'||!(Date.parse(knownAt)>=Date.parse(coverage.adjustment?.availableAt)))return null;
 const points=report.points.filter(p=>p.asOf);
 const quotes=points.map(p=>rows.filter(r=>r.date===p.asOf));
 if(quotes.some(q=>q.length!==1||!Number.isFinite(q[0].close)||q[0].close<=0))return null;
 const [a,b]=points,[first,second]=quotes.map(q=>q[0].close);
 const change=100*(b.value/a.value-1);
 const held=coverage.excluded.map(d=>({id:d.id,usage:'공개 수치 미사용'}));
 const adjusted=estimates.map(e=>e.close);
 const result={base:last.close,adjusted};
 const scenario=sign=>heldScenario(held,new Map([[id,sign]]),result).path;
 return {report,change,first,second,indexChange:100*(second/first-1),baseDate:last.date,
  original:adjusted,compression:scenario(-Math.sign(change)),momentum:scenario(Math.sign(change))};
}

export function ndxStudyPanel(parent,study){
 if(!study)return;
 const {report,change,indexChange,first,second,original,compression,momentum}=study;
 const box=fold(parent,'제안 v84 · 나스닥100 선행 P/E 사후 민감도');
 el(box,'small',report.publisher+' · '+report.publishedOn+' '+report.publishedTime+' · '+report.definition+' · '+report.kind);
 for(const p of report.points)el(box,'p',(p.asOf??'기준일 미확인')+' · '+p.value+'배 · '+p.basis+(p.asOf?'':' · 계산 제외'));
 el(box,'p','두 기준일 사이 배수 변화 '+fmt(change)+'% · Yahoo Finance 보고 종가 '+fmt(first)+' → '+fmt(second)+' ('+fmt(indexChange)+'%)');
 el(box,'small',study.baseDate+' 종가 이후 보도를 사용한 사후 가정입니다. 기존 보류 지표 가중치로 배수 확대를 부담 또는 강세로 해석합니다. 발행·성과 집계에서 제외합니다.');
 for(const i of [0,4,9])el(box,'p','+'+(i+1)+'거래일 추정 · 원래 경로 '+fmt(original[i])+' · 부담 가정 '+fmt(compression[i])+' · 강세 가정 '+fmt(momentum[i]));
 el(box,'small',report.limitation);
 const link=el(box,'a','XTB 보도 원문');
 link.href=report.source;link.target='_blank';link.rel='noopener noreferrer';
}

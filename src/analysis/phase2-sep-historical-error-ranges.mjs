// Previously acquired official SEP PDFs, page 16, Table 2; only selected 32 printed cells.
// Widths are historical pooled cross-forecaster RMSE, not individual SEP forecast accuracy.
import {SEP_RISK_BARS} from './phase2-sep-risk-assessment-data.mjs';
import {officialSepTable1} from './phase2-official-sep-table1.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const years=['2026','2027','2028','2029'];
const metrics=Object.freeze([
 {id:'real_gdp',label:'실질 GDP 성장률',basis:'전년 4분기 대비 4분기'},
 {id:'unemployment',label:'실업률',basis:'4분기 평균'},
 {id:'consumer_prices_cpi',label:'전체 소비자물가(CPI)',basis:'전년 4분기 대비 4분기 · PCE/근원 PCE 실제 오차 아님'},
 {id:'short_term_rates',label:'단기금리',basis:'4분기 평균 · 연준 직원 연방기금금리, 기타 예측자 3개월 국채금리 · SEP 연말 적정금리 실제 오차 아님'}
]);
// In tenths of a percentage point. The extraction is bound to the approved PDF hashes.
const table=SEP_RISK_BARS.map(r=>({date:r.date,season:r.season==='fall'?'가을':'겨울',
 sha256:r.pdfSha256,widths:r.historicalErrorWidths}));
export function reviewSepHistoricalErrorRanges(asOf){
 const t=parseResearchInstant(asOf);if(t===null)throw Error('연구 기준시각 확인');
 const available=officialSepTable1(asOf);
 const editions=table.filter(r=>Date.parse(r.date+'T06:00:00Z')+86400000<=t).map(r=>{
  const a=available.find(e=>e.releaseDate===r.date);
  if(!a||a.pdfSha256!==r.sha256||r.widths?.length!==4||!r.widths.every(w=>w.length===4&&w.every(n=>Number.isInteger(n)&&n>=0)))throw Error('승인 SEP 판본 불일치');
  return {date:r.date,season:r.season,pdfSha256:r.sha256,pdfUrl:a.pdfUrl+'#page=16',sourceUrl:a.sourceUrl,
   publisherReleaseAt:a.publisherReleaseAt,sourcePage:16,widths:metrics.map((m,i)=>({id:m.id,rows:years.map((year,j)=>({year,halfWidthTenths:r.widths[i][j]}))}))};
 });
 const comparisons=metrics.map((m,i)=>({...m,rows:years.map((year,j)=>{
  const cells=editions.map(e=>({date:e.date,season:e.season,widthTenths:e.widths[i].rows[j].halfWidthTenths,pdfUrl:e.pdfUrl}));
  return {year,cells,differenceTenths:cells.length===2?cells[1].widthTenths-cells[0].widthTenths:null};
 })}));
 // PDF chart counts were obtained from vector bar heights on the printed integer axes.
 // The December prior outline must match September current, including zero categories.
 const validCounts=a=>Array.isArray(a)&&a.length===3&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=18)&&a.reduce((x,y)=>x+y,0)===18;
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const riskAssessments=editions.map(e=>{
  const r=SEP_RISK_BARS.find(x=>x.date===e.date);
  if(!r||r.pdfSha256!==e.pdfSha256||r.metrics.length!==3)throw Error('SEP 위험 판단 원문 판본 확인');
  const rows=r.metrics.map((m,i)=>{
   if(m.id!==['real_gdp','unemployment','pce'][i]||m.page!==10+i||
      ![m.uncertainty,m.risks,m.priorUncertainty,m.priorRisks].every(validCounts))throw Error('SEP 위험 판단 분포 확인');
   return {id:m.id,sourcePage:m.page,pdfUrl:e.pdfUrl.replace('#page=16','#page='+m.page),
    uncertainty:[...m.uncertainty],risks:[...m.risks],participants:18};
  });
  return {date:e.date,rows};
 });
 if(riskAssessments.length===2){
  for(let i=0;i<3;i++){
   const a=riskAssessments[0].rows[i],b=SEP_RISK_BARS[1].metrics[i];
   if(!same(a.uncertainty,b.priorUncertainty)||!same(a.risks,b.priorRisks))throw Error('SEP 직전 발표 그림 불일치');
  }
 }
 return {editions,comparisons,riskAssessments,priorDistributionMatched:riskAssessments.length===2,
  cellCount:editions.length*16,historyStart:2006,historyEnd:2025,
  conditionalCoveragePercent:70,sourceType:'published-pooled-historical-rmse',unit:'percentage-points',seasonsComparableAsAccuracy:false,
  individualAccuracyVerified:false,firstAvailableVerified:false,actualOutcomeVerified:false,modelEligible:false,alertEligible:false};
}

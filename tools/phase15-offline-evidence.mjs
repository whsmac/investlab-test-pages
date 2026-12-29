// Non-UI replay. This separate evidence inventory cannot be submitted as an acceptance session.
import {checkAcceptanceSession} from './phase15-acceptance-session.mjs';
import {loadCurrentReviewPlan} from './phase15-review-plan.mjs';
import {priorityBatch} from './phase15-priority-batch.mjs';
import {INDICATORS,SECTIONS,PERIODS} from '../src/market/phase15-registry.mjs';
import {prepareIndicatorDisplay} from '../src/market/phase15-presentation.mjs';
import {periodView} from '../src/market/phase15-model.mjs';
import {overviewModel} from '../src/market/phase15-overview-model.mjs';
import {indicatorInterpretation,SECTION_GUIDANCE} from '../src/market/phase15-interpretation.mjs';
import {projectUpdateLedger,itemUpdateSummary} from '../src/market/phase15-update-ledger.mjs';
import {closeBriefing,ETF_IDS} from '../src/market/phase15-analytics.mjs';
import {secFilingView} from '../src/market/phase15-sec-annual.mjs';
import {referenceSecPrices} from '../src/market/phase15-sec-price-reference.mjs';
import {INDEPENDENT_CHIP_GLOSSARY} from '../src/market/phase15-independent-glossary.mjs';
import {publicTableEvidence} from '../src/market/phase15-contract-public-editions.mjs';
import {contractReportBand} from '../src/market/phase15-daily-report-facts.mjs';
import {contractCoverage} from '../src/market/phase15-contracts.mjs';
import {observationGroups} from '../src/market/phase15-account-history.mjs';

const check=(test,why)=>{if(!test)throw Error('offline: '+why)};
const filled=s=>typeof s==='string'&&s.trim().length>0;
const fields=['presence','value_source','history_reference','interpretation','update','storage'];
const sha=/^[a-f0-9]{40}$/;
export function auditEvidence({prior,expectedSha,knownAt,state,privateArchive,history,releases,local,briefs,watch,peReference}){
 const batch=priorityBatch(loadCurrentReviewPlan());
 const past=checkAcceptanceSession(batch,prior,expectedSha);
 check(sha.test(expectedSha)&&past.slots===354&&past.counts.pending===0,'record');
 check(Number.isFinite(Date.parse(knownAt))&&new Date(knownAt).toISOString()===knownAt,'clock');
 const all=new Map([...state.items,...privateArchive.items]);
 const shown=new Map([...all].map(([id,item])=>[id,prepareIndicatorDisplay(item,'1m')]));
 const ids=INDICATORS.filter(d=>d.tracker).map(d=>d.id),sections=SECTIONS.map(d=>d.id);
 check(ids.length===47&&sections.length===12&&ids.every(id=>all.get(id)?.id===id),'registry');
 const supplementary=privateArchive.supplemental.facts;
 const table=publicTableEvidence(supplementary);
 const band=contractCoverage(contractReportBand(supplementary));
 check(!table.exactTrackerTable&&table.coverage.expected===11,'reference scope');
 const briefing=closeBriefing(shown),sectionViews=new Map();
 if(briefs.length)sectionViews.set('fed_briefing',{status:'partial',items:briefs});
 if(INDEPENDENT_CHIP_GLOSSARY.length===14)sectionViews.set('glossary',{status:'독립 참고 풀이'});
 const etfs={};
 for(const etf of ETF_IDS){
  const filing=referenceSecPrices(secFilingView(etf,{now:new Date(knownAt)}),state.trends,'1m',{portfolioPrices:state.portfolioPrices});
  const id='heatmap_'+etf.toLowerCase();
  sectionViews.set(id,filing);
  etfs[id]={holdings:filing.tiles.length,prices:filing.priceCount??0,previous:filing.previousFilings?.length||0};
 }
 const ledger=projectUpdateLedger(shown,{knownAt,briefing,sectionViews});
 const byId=new Map(ledger.map(x=>[x.id,x]));
 const groups=observationGroups(releases);
 const weekly=Object.fromEntries(groups.filter(g=>['bank_reserves','tga'].includes(g[0].id)).map(g=>[g[0].id,g.length]));
 const sectionFacts={
  market_summary:{inputs:briefing.lines.length,commonDate:!!briefing.current,news:false},
  fed_briefing:{verifiedEditions:briefs.length},watchlist:{ownerDocumentAndList:watch.documents===1&&watch.has_list===true&&watch.dated===true},
  update_status:{tracked:ids.filter(id=>byId.get(id)?.dailyReview).length},
  contracts_table:{publicReference:table.coverage.connected,exactOriginal:false},
  contracts_band:{publicReference:table.coverage.connected,singleBasisSubset:band.connected,exactOriginal:false},
  inventory:{originalQuantityChecked:false},glossary:{independentDefinitions:INDEPENDENT_CHIP_GLOSSARY.length},...etfs
 };
 const evidence=new Map(),plots=Object.fromEntries(PERIODS.map(p=>[p.id,0]));
 for(const id of [...ids,...sections]){
  const indicator=ids.includes(id),item=shown.get(id),update=byId.get(id),summary=itemUpdateSummary(update);
  check(update&&summary&&[summary.check,summary.read,summary.collection].every(filled),'update '+id);
  for(const t of [update.collectedAt,update.lastSuccessAt,update.lastPreservationAt,update.lastEventAt]){
   if(t!=null)check(Date.parse(t)<=Date.parse(knownAt),'future event '+id);
  }
  if(update.dailyReview)check(update.dailyReview.id===id&&Date.parse(update.dailyReview.completedAt)<=Date.parse(knownAt),'daily identity '+id);
  const fact={
   presence:indicator?'indicator':'section',
   update:{dailyReview:update.dailyReview?.outcome??null,observed:!!update.asOf,published:!!update.sourcePublishedOn,
    successTime:!!update.lastSuccessAt,receiptTime:!!update.collectedAt},
   storage:{privateProjection:privateArchive.items.has(id),partial:privateArchive.partial.includes(id),
    releases:releases.filter(r=>r.id===id).length}
  };
  if(indicator){
   const spans=[],ref=[],structured=[],paired=[],discrete=[];let coverage;
   let observations=0,directions=0;
   for(const p of PERIODS){
    const model=overviewModel(prepareIndicatorDisplay(all.get(id),p.id),p.id,history,releases);
    // The original interpretation is scoped to primary data, not an overlaid reference.
    const canonical=periodView(model.item,model.item.rows,p.id);
    const info=indicatorInterpretation(model.item,canonical,p.id);
    check(filled(info.explanation)&&filled(info.observation),'interpretation '+id);
    if(canonical.latest)observations++;
    if(canonical.change&&canonical.baseline&&!model.item.forecast&&id!=='algo_buying'){
     const value=canonical.change.value;
     check(Number.isFinite(value)&&info.observation.includes(value>0?'상승':value<0?'하락':'보합'),'direction '+id);
     directions++;
    }
    if(model.reference)check(filled(model.source)&&(model.item.rows.length<2||model.paired&&id==='fed_target_range')&&
      (!['nasdaq100_futures','btc_etf'].includes(id)||model.view.change===null),'reference scope '+id);
    if(model.discrete){
     check(!model.view.change&&!model.view.baseline&&model.points.length>1&&model.points.every((r,i)=>
      r.breakBefore&&r.estimated&&r.date<=r.published&&(!i||model.points[i-1].date<r.date)),'discrete '+id);
     discrete.push({period:p.id,points:model.points.length});
    }else if(model.points.length>1){
     check(model.points.every((r,i)=>Number.isFinite(r.value)&&(!i||model.points[i-1].date<r.date)),'points '+id);
     if(p.id==='3y'&&['usdkrw','sp500_forward_pe','gpu_price'].includes(id)){
      const pts=model.points;
      coverage={points:pts.length,breaks:pts.slice(1).filter(r=>r.breakBefore).length,changeShown:!!model.view.change};
      if(id==='usdkrw'&&model.view.fxSourceTransition){
       check(!model.view.change&&!model.view.baseline&&pts.every((r,i)=>!i||pts[i-1].source===r.source||r.breakBefore),'source crossing');
      }
      if(id==='gpu_price')check(model.monthlySummary&&!model.view.change&&pts.every(r=>r.estimated),'GPU monthly');
      if(id==='sp500_forward_pe'&&model.reference)check(pts.every(r=>r.estimated),'forward multiple estimate');
     }
     spans.push(p.id);plots[p.id]++;if(model.reference)ref.push(p.id);
    }
    if(model.paired){
     const pts=model.view.points;
     check(pts.length>=2&&pts.every((r,i)=>!r.forecast&&(!i||r.date>pts[i-1].date)),'pair dates');
     paired.push(p.id);
     if(model.kind==='range')check(model.view.step&&model.dailyPair.every(r=>r.value.lower<=r.value.upper),'range');
     else check(pts.length===({'6m':3,'1y':5,'3y':13})[p.id]&&pts.every(r=>Number.isFinite(r.value.margin)&&Number.isFinite(r.value.growth)),'quarter');
     if(p.id==='3y')coverage={points:pts.length,underlying:model.dailyPair?.length||pts.length,paired:true};
    }
    if(['multi','range'].includes(model.kind)&&model.view.points?.length>1)structured.push(p.id);
   }
   const original=item.rows?.at(-1);
   fact.value_source={primaryRow:!!original,primarySource:!!original&&filled(original.source),
    reference:ref.length>0||paired.length>0||discrete.length>0,reportedFields:item.reportedFields?.filter(r=>Number.isFinite(r.value)).length||0};
   fact.history_reference={scalar:spans,referenceOnly:ref,structured,weeklyAverage:weekly[id]||0};
   if(discrete.length)fact.history_reference.discreteReports=discrete;
   if(paired.length)fact.history_reference.pairedReference=paired;
   if(coverage)fact.history_reference.window3y=coverage;
   if(id==='sp500_forward_pe')fact.history_reference.separateReportMonths=peReference?.summary?.verified?peReference.view?.points?.length??0:0;
   if(id==='usdkrw')fact.history_reference.sourceChange=!!overviewModel(item,'3y').view.fxSourceTransition;
   fact.interpretation={testedPeriods:PERIODS.length,withLatest:observations,directionChecks:directions};
  }else{
   check(filled(SECTION_GUIDANCE[id])&&sectionFacts[id],'section '+id);
   fact.value_source=sectionFacts[id];
   fact.interpretation={guidance:true,independentDefinitions:sectionFacts[id].independentDefinitions||0};
   fact.history_reference=etfs[id]?{earlierFilings:etfs[id].previous}:
    id==='fed_briefing'?{editions:briefs.length}:id.startsWith('contracts_')?{referenceCoordinates:table.coverage.connected}:
    id==='market_summary'?{commonDatePair:!!briefing.current&&!!briefing.baseline}:{separateHistoryNotProven:true};
   if(id==='watchlist')fact.storage.ownerDocumentAndList=sectionFacts[id].ownerDocumentAndList;
   if(id==='fed_briefing')fact.storage.verifiedEditions=briefs.length;
  }
  check(fields.every(k=>fact[k]!=null),'incomplete column '+id);
  evidence.set(id,fact);
 }
 const cells=prior.cells.map(({itemId,criterion,decision})=>{
  const proof=evidence.get(itemId)?.[criterion];
  check(proof!=null,'unknown coordinate');
  return {itemId,criterion,previous:decision,offline:proof};
 });
 return {format:'INVESTLAB_PHASE15_OFFLINE_EVIDENCE_V1',knownAt,priorSha:expectedSha,
  formalResult:null,summary:{items:evidence.size,slots:cells.length,prior:past.counts,previousAccepted:past.recordedAccepted,
   privateIndicators:privateArchive.items.size,openedFiles:local.openedFiles,openedGroups:local.openedGroups,
   supplementalFacts:supplementary.length,weekly,scalarChartsExcludingGold:plots,
   publicContractReference:table.coverage,dailyReview:sectionFacts.update_status.tracked,
   interpretations:ids.length*PERIODS.length,sectionGuidance:sections.length},cells};
}

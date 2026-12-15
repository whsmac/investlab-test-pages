// Audit previously recorded SEC candidate coverage and credit definitions, not financial values.
import {readFileSync} from 'node:fs';
const req=(x,m)=>{if(!x)throw Error(m)};
const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n+'-20261215.json',import.meta.url),'utf8'));
export function auditCreditIssuerCoverage(c,h,b,g){
 const tickers=['MSFT','GOOGL','AMZN','META','TSLA','SPCX'],metrics=['revenue','operatingIncome','capex','ocf','interest','cash','debtCurrent','debtNoncurrent'];
 req(c.format==='INVESTLAB_SEC_COMPARABLE_PERIOD_REVIEW_V1'&&h.format==='INVESTLAB_SEC_HISTORICAL_FILING_WINDOW_REVIEW_V1'&&b.format==='INVESTLAB_BANK_CREDIT_DESCRIPTIVE_V1'&&g.format==='INVESTLAB_CREDIT_DEFINITION_GAP_V1','record identity');
 req(c.originalFilingsReconciled===false&&h.valuesSelected===false&&h.originalFilingsReconciled===false&&[c,h,b,g].every(x=>x.modelEligible===false),'no promotion');
 req(c.targetPeriodEnd==='2026-09-30'&&h.quarters.length===12&&h.quarters.at(-1)===c.targetPeriodEnd&&c.issuers.length===6&&h.issuers.length===6,'scope');
 const combos={cashflow:['capex','ocf'],cashflowAndDebt:['capex','ocf','cash','debtCurrent','debtNoncurrent'],interestAndDebt:['interest','debtCurrent','debtNoncurrent'],full:metrics};
 const by=[],status={'direct-quarter':0,'ytd-difference':0,instant:0,unavailable:0};
 for(const ticker of tickers){
 const cc=c.issuers.filter(x=>x.ticker===ticker),hh=h.issuers.filter(x=>x.ticker===ticker);
 req(cc.length===1&&hh.length===1,'issuer identity');const x=cc[0],y=hh[0];
 req(Object.keys(x.metrics).length===8&&metrics.every(m=>Object.hasOwn(status,x.metrics[m])),'metric shape');
 for(const m of metrics)status[x.metrics[m]]++;
 req(y.periods.length===12&&y.periods.every((p,i)=>p.periodEnd===h.quarters[i]&&Number.isInteger(p.captureSlots)&&Number.isInteger(p.within90Slots)&&p.within90Slots>=0&&p.captureSlots>=p.within90Slots&&p.captureSlots<=8),'period coverage');
 req(y.periods.at(-1).captureSlots===metrics.filter(m=>x.metrics[m]!=='unavailable').length,'latest coverage agreement');
 req(y.periods.reduce((s,p)=>s+p.captureSlots,0)===y.captureSlots&&y.periods.reduce((s,p)=>s+p.within90Slots,0)===y.within90Slots,'issuer totals');
 by.push({ticker,periods:12,anyAtCapture:y.periods.filter(p=>p.captureSlots>0).length,anyWithin90:y.periods.filter(p=>p.within90Slots>0).length,allAtCapture:y.periods.filter(p=>p.captureSlots===8).length,allWithin90:y.periods.filter(p=>p.within90Slots===8).length});
 }
 req(Object.keys(status).every(k=>status[k]===c.counts[k]),'metric totals');
 req(h.issuers.reduce((s,x)=>s+x.captureSlots,0)===h.captureSlots&&h.issuers.reduce((s,x)=>s+x.within90Slots,0)===h.within90Slots,'historical totals');
 const combinations=Object.fromEntries(Object.entries(combos).map(([k,ms])=>[k,tickers.filter(t=>ms.every(m=>c.issuers.find(x=>x.ticker===t).metrics[m]!=='unavailable'))]));
 const totals=Object.fromEntries(['periods','anyAtCapture','anyWithin90','allAtCapture','allWithin90'].map(k=>[k,by.reduce((s,x)=>s+x[k],0)]));
 req(b.series.length===11&&b.series.filter(x=>x.id.startsWith('FED_DEL_')).length===5&&b.series.filter(x=>x.id.startsWith('FED_SLOOS_')).length===6,'credit scope');
 req(b.series.every(x=>x.id.startsWith('FED_DEL_')?x.last==='2026-07-01'&&x.unit==='percent':x.id.startsWith('FED_SLOOS_')&&x.last==='2026-10-01'&&x.unit==='net_percent'),'latest credit labels');
 const missingCredit=['corporate-bond-OAS-IG','corporate-bond-OAS-HY','corporate-bond-OAS-CCC','observed-corporate-default-rate','issuer-debt-maturity-schedule'];
 req(missingCredit.every(k=>g.sources.some(x=>x.kind===k&&x.rows===0&&x.series===0)),'credit gap');
 return {format:'INVESTLAB_CREDIT_ISSUER_COVERAGE_V1',classification:'recorded-candidate-coverage-only',targetPeriodEnd:c.targetPeriodEnd,latestCandidates:48-status.unavailable,latestMissing:status.unavailable,combinations,byIssuer:by,totals,creditLabels:{delinquencyLast:'2026-07-01',surveyLast:'2026-10-01',latestCommonQuarterLabel:'2026-Q3',sameReferenceWindowVerified:false},missingCredit,actualIssuerInputsVerified:0,actualRefinancingEligible:0,actualDefaultEligible:0,aiSpecificCapexVerified:false,ttmValuesSelected:false,firstAvailableVerified:false,predictiveResults:null,modelEligible:false,databaseWrites:0};
}
export function auditExisting(){return auditCreditIssuerCoverage(load('sec-comparable-period-review'),load('sec-historical-filing-window-review'),load('bank-credit-descriptive'),load('credit-definition-gap'));}

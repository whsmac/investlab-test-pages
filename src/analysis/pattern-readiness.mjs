// Provisional research review gates, not a trading or notification authorization.
// Even passing every condition does not activate an alert.
export const REVIEW_THRESHOLDS=Object.freeze({minEligible:50,minEvents:10,minCoverage:.8,minPrecision:.5,minRecall:.5,maxFalsePositiveRate:.3,minRelativeBrierImprovement:.05});
export function reviewPatternReadiness(analysis,evaluation){
 const t=REVIEW_THRESHOLDS,p=evaluation?.pattern,b=evaluation?.baseline,finite=Number.isFinite;
 const issues=[],events=finite(p?.tp)&&finite(p?.fn)?p.tp+p.fn:null;
 const improvement=finite(p?.brier)&&finite(b?.brier)&&b.brier>0?(b.brier-p.brier)/b.brier:null;
 if(analysis?.status!=='RESEARCH_ONLY'||!analysis.statistics)issues.push('CURRENT_SAMPLE_INSUFFICIENT');
 if(!finite(evaluation?.eligible)||evaluation.eligible<t.minEligible)issues.push('TOO_FEW_TEST_OBSERVATIONS');
 if(!finite(events)||events<t.minEvents)issues.push('TOO_FEW_CRASH_EVENTS');
 if(!finite(evaluation?.coverage)||evaluation.coverage<t.minCoverage)issues.push('LOW_TEST_COVERAGE');
 if(!finite(p?.precision)||p.precision<t.minPrecision)issues.push('LOW_PRECISION');
 if(!finite(p?.recall)||p.recall<t.minRecall)issues.push('LOW_RECALL');
 if(!finite(p?.falsePositiveRate)||p.falsePositiveRate>t.maxFalsePositiveRate)issues.push('HIGH_FALSE_POSITIVE_RATE');
 if(!finite(improvement)||improvement<t.minRelativeBrierImprovement)issues.push('INSUFFICIENT_BASELINE_IMPROVEMENT');
 return {status:issues.length?'RESEARCH_BLOCKED':'REVIEW_CANDIDATE',issues,events,relativeBrierImprovement:improvement,thresholds:t,notificationsEnabled:false,independentProspectiveValidationRequired:true};
}

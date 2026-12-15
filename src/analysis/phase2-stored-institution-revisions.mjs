// Bounded comparison of previously recorded publisher summary metadata, not a complete vintage or performance study.
const need=(ok,msg)=>{if(!ok)throw Error(msg)};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const days=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000;
export function reviewStoredInstitutionRevisions(packet,{asOf='2026-12-15'}={}){
 need(day(asOf),'cutoff');
 need(packet?.format==='INVESTLAB_INSTITUTION_EVIDENCE_SAMPLES_V1'&&packet.historyComplete===false&&packet.firstAvailableVerified===false&&packet.rightsVerified===false&&packet.modelEligible===false,'source gates');
 need(Array.isArray(packet.forecasts)&&packet.forecasts.length===2,'bounded source scope');
 const ids=['GS-SPX-20260429','GS-SPX-20260528'];
 const rows=ids.map(id=>{const a=packet.forecasts.filter(x=>x.id===id);need(a.length===1,'source identity');return a[0]});
 for(const r of rows){
  need(r.providerId==='goldman-sachs'&&r.department==='Goldman Sachs Research'&&r.ticker==='SPX'&&r.targetYear===2026&&r.targetPrecision==='year-end'&&r.unit==='index_points'&&r.scenario==='central'&&r.documentKind==='publisher-public-summary','comparison definition');
  need(day(r.publicArticleDate)&&day(r.quotedReferenceDate)&&r.quotedReferenceDate<=r.publicArticleDate&&r.publicArticleDate.slice(0,4)==='2026','source dates');
  need(Number.isSafeInteger(r.value)&&r.value>0&&typeof r.sourceUrl==='string'&&r.sourceUrl.startsWith('https://www.goldmansachs.com/insights/articles/'),'source value');
 }
 need(rows[0].publicArticleDate<rows[1].publicArticleDate&&rows[0].quotedReferenceDate<rows[1].quotedReferenceDate&&rows[0].sourceUrl!==rows[1].sourceUrl,'ambiguous revision');
 const seen=rows.filter(r=>r.publicArticleDate<asOf);
 const pairs=[];
 if(seen.length===2){const [a,b]=seen;pairs.push({fromId:a.id,toId:b.id,providerId:a.providerId,ticker:a.ticker,targetYear:a.targetYear,fromPoints:a.value,toPoints:b.value,changePoints:b.value-a.value,publicationGapDays:days(a.publicArticleDate,b.publicArticleDate),quotedReferenceGapDays:days(a.quotedReferenceDate,b.quotedReferenceDate),fromReferenceLagDays:days(a.quotedReferenceDate,a.publicArticleDate),toReferenceLagDays:days(b.quotedReferenceDate,b.publicArticleDate),targetStatus:asOf<='2026-12-31'?'pending-year-end':'outcome-unverified',actualOutcome:null,forecastSkill:null});}
 return {observedRecords:seen.length,comparableRevisionPairs:pairs.length,pairs,policyRateComparablePairs:0,firstAvailableVerified:false,rightsVerified:false,marketReaction:null,actualForecastSkill:null,sharedPublicationAllowed:false,modelEligible:false,newProviderRequests:0,databaseWrites:0,requirementsPromoted:0};
}

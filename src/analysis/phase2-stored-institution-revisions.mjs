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

// Retrospective distance to a stated target, not a tradable or timestamped forecast.
export function compareStoredRevisionCloses(packet,publication,{asOf,consent=false}={}){
 need(consent===true&&day(asOf),'local consent and cutoff');
 const review=reviewStoredInstitutionRevisions(packet,{asOf});
 const result={asOf,observedRecords:review.observedRecords,comparisons:[],gapDirectionConflict:null,
  percentageDirectionConflict:null,originalReportVerified:false,firstAvailableVerified:false,
  marketReaction:null,actualForecastSkill:null,modelEligible:false};
 const pair=review.pairs[0];
 if(!pair)return result;
 const s=publication?.series?.SPX;
 need(s?.status==='ok'&&s.ticker==='SPX'&&s.priceBasis==='index_close'&&Array.isArray(s.rows),'SPX index close required');
 const sources=[pair.fromId,pair.toId].map(id=>packet.forecasts.find(x=>x.id===id));
 const sign=x=>Math.abs(x)<1e-9?0:Math.sign(x);
 for(const basis of ['quotedReferenceDate','publicArticleDate']){
  const endpoints=sources.map(x=>{
   const date=x[basis],rows=s.rows.filter(r=>r.date===date);
   const close=rows.length===1&&Number.isFinite(rows[0].close)&&rows[0].close>0?rows[0].close:null;
   return {id:x.id,date,target:x.value,close,gap:close===null?null:x.value-close,
    gapPct:close===null?null:100*(x.value/close-1)};
  });
  const [a,b]=endpoints;
  if(endpoints.some(e=>e.close===null)){
   result.comparisons.push({basis,endpoints,status:'exact-close-unavailable',change:null});
   continue;
  }
  const change={targetPoints:pair.changePoints,indexPoints:b.close-a.close,
   gapPoints:b.gap-a.gap,gapPp:b.gapPct-a.gapPct};
  need(Object.values(change).every(Number.isFinite),'gap out of range');
  result.comparisons.push({basis,endpoints,status:'descriptive',change});
 }
 const [x,y]=result.comparisons.map(r=>r.change);
 if(x&&y){
  result.gapDirectionConflict=sign(x.gapPoints)*sign(y.gapPoints)<0;
  result.percentageDirectionConflict=sign(x.gapPp)*sign(y.gapPp)<0;
 }
 return result;
}

// The public article date and its quoted reference date are both day-precision.
// Keep metadata out of timestamped consensus and return calculations.
const editions=new Map([
 ['GS-SPX-20260429','648106b7523c626141d5f07f07be60a4ccd46c4c08cd2a00ae0a1d0d5fd8847b'],
 ['GS-SPX-20260528','4bbef69821a6f0f069487872e94dcf189d18293ce2c9f5abe600d26ae068f328']
]);
export async function storedRevisionDetails(packet,{consent=false,asOf}={}){
 need(consent===true&&day(asOf),'local consent and cutoff');
 const {format,historyComplete,firstAvailableVerified,rightsVerified,modelEligible,forecasts}=packet;
 const input={format,historyComplete,firstAvailableVerified,rightsVerified,modelEligible,forecasts:structuredClone(forecasts)};
 const review=reviewStoredInstitutionRevisions(input,{asOf});
 const rows=input.forecasts.sort((a,b)=>a.publicArticleDate.localeCompare(b.publicArticleDate));
 for(const r of rows){
  const bytes=new TextEncoder().encode(JSON.stringify(r,Object.keys(r).sort()));
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  need(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')===editions.get(r.id),'edition mismatch');
 }
 return rows.slice(0,review.observedRecords).map((r,i)=>({
  ...r,previousId:i?rows[i-1].id:null,change:i?review.pairs[0].changePoints:null,
  reason:null,exactTargetDate:null,issuedAt:null,sourceVerified:false,modelEligible:false
 }));
}

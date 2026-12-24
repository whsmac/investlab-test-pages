import {createHash} from 'node:crypto';
// Synthetic only. Dates intentionally match the dated receipt; no real numbers.
const owner='synthetic-owner';
const wrap=(document_key,payload)=>({user_id:owner,module:'research_reference',revision:1,document_key,payload});
function m2(date,offset){
 const rows=Array.from({length:17},(_,i)=>[new Date(Date.UTC(2025,5+i+offset,1)).toISOString().slice(0,7),'100.0']);
 if(offset)rows[0][1]='101.0';
 return wrap('board_h6_releases_'+date,{format:'INVESTLAB_BOARD_H6_RELEASES_V1',scope:'private-descriptive-only',sourceProvider:'Federal Reserve Board',rightsUrl:'https://www.federalreserve.gov/disclaimer.htm',seriesId:'H6/H6_M2/M2.M',unit:'USD billions',seasonalAdjustment:'SA',sourceTable:'Table 1',datePrecision:'day',historicalPointInTimeEligible:false,modelEligible:false,firstAvailableVerified:false,reviewDate:date,releases:[{releaseDate:date,sourceUrl:'https://www.federalreserve.gov/releases/h6/'+date.replaceAll('-','')+'/',publishedAt:null,verifiedAvailableAt:null,rows}]});
}
function tff(date,offset){
 const rows=[[date,'ES','13874A',100+offset,20+offset,30-offset,5],[date,'NQ','209742',200+offset,40,50+offset,10]];
 return wrap('tff_release_'+date,{format:'INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1',scope:'private-descriptive-only',historicalPointInTimeEligible:false,modelEligible:false,sourceProvider:'CFTC',sourceUrl:'https://www.cftc.gov/dea/futures/financial_lf.htm',rightsUrl:'https://www.cftc.gov/data',unit:'contracts',reportScope:'futures-only',category:'asset-manager-institutional',rightsBasis:'synthetic fixture',vintageClass:'synthetic fixture',publishedAt:null,verifiedAvailableAt:null,collectedAt:null,sourcePageBytesHash:null,normalizedRowsSha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),rowFields:['observationDate','contractRoot','contractCode','Open_Interest_All','Asset_Mgr_Positions_Long_All','Asset_Mgr_Positions_Short_All','Asset_Mgr_Positions_Spread_All'],rows});
}
export const storedReleaseFixture=()=>[m2('2026-11-24',0),m2('2026-12-22',1),tff('2026-12-16',0),tff('2026-12-21',2)];
export function storedReleaseCategoryFixture(docs=storedReleaseFixture()){
 const [prior,current]=docs.filter(d=>d.payload.sourceProvider==='CFTC');
 const missing=r=>{const [oi,l,s,sp]=r.slice(3);return [oi-l-sp-14,oi-s-sp-15,0,5,6,1,3,4,1,4,3];};
 const rows=prior.payload.rows.map((a,i)=>{const b=current.payload.rows[i],x=missing(a),y=missing(b);return [a[1],a[2],x,y,y.map((n,j)=>n-x[j])];});
 return wrap('tff_categories_20261216_20261221',{
  format:'INVESTLAB_TFF_CATEGORY_SUPPLEMENT_V1',scope:'private-descriptive-only',sourceProvider:'CFTC',reportScope:'futures-only',unit:'contracts',
  observationDates:['2026-12-16','2026-12-21'],sourceUrls:['https://www.cftc.gov/sites/default/files/files/dea/cotarchives/2026/futures/financial_lf121626.htm','https://www.cftc.gov/dea/futures/financial_lf.htm'],rightsUrl:'https://www.cftc.gov/data',definitionEvidence:'Muse-25-20261225',
  publishedAt:null,verifiedAvailableAt:null,historicalPointInTimeEligible:false,modelEligible:false,hedgeIntentInferred:false,
  scheduledAvailability:{at:'2026-12-23T15:30:00-05:00',basis:'scheduled-not-observed',evidence:'Muse-24-20261224'},
  originalRefs:[prior,current].map(d=>[d.document_key,d.payload.normalizedRowsSha256]),rows,normalizedRowsSha256:createHash('sha256').update(JSON.stringify(rows)).digest('hex')
 });
}

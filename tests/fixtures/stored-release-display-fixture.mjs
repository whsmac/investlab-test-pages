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

// Compare a validated local case summary with a separately supplied local source packet.
// Matching declaration fields are not authentication of actual issuance or original path.
import {readForecastCase,makeForecastCase} from './forecast-knowledge-case.mjs';
import {readForecastReview} from './phase2-forecast-review.mjs';
export function compareForecastCaseReference(reference,source,{consent=false,asOf}={}){
 if(consent!==true)throw Error('두 자료의 로컬 이용조건 확인 필요');
 const r=readForecastCase(reference,{asOf}),c=r.packet.case,d=readForecastReview(source,{consent:true,asOf});
 const f=d.series.find(a=>a[0].seriesId===c.seriesId)?.find(x=>x.version===c.version);
 const result={ticker:c.ticker,mode:c.mode,seriesId:c.seriesId,version:c.version,modelId:c.modelId,baseDate:c.baseDate,targetDate:c.targetDate,independentlyVerified:false,fullPathIdentityVerified:false,modelEligible:false};
 if(!f)return {...result,status:'missing-version',differentFields:[]};
 // Check identity/configuration even if observations are missing.
 const fields=Object.keys(c).filter(k=>Object.hasOwn(f,k));
 const differences=fields.filter(k=>f[k]!==c[k]);
 if(f.points.at(-1).value!==c.predictedClose)differences.push('predictedClose');
 if(differences.length)return {...result,status:'conflict',differentFields:differences};
 const base=d.observations.find(o=>o.ticker===f.ticker&&o.date===f.baseDate),target=d.observations.find(o=>o.ticker===f.ticker&&o.date===f.targetDate);
 const observedFields=[['baseClose',base?.close],['baseAvailableAt',base?.availableAt],['baseSourceRef',base?.sourceRef],['observedClose',target?.close],['targetAvailableAt',target?.availableAt],['targetSourceRef',target?.sourceRef]];
 const obsDiff=observedFields.filter(([k,v])=>v!==undefined&&c[k]!==v).map(([k])=>k);
 if(obsDiff.length)return {...result,status:'conflict',differentFields:obsDiff};
 if(!base||!target)return {...result,status:'incomplete',differentFields:[]};
 let local;
 try{local=makeForecastCase(source,{consent:true,asOf,seriesId:c.seriesId,version:c.version}).packet.case;}catch{return {...result,status:'incomplete',differentFields:[]};}
 const diff=Object.keys(c).filter(k=>c[k]!==local[k]);
 return {...result,status:diff.length?'conflict':'summary-match',differentFields:diff};
}

import {OFFICIAL_SEP_DATA} from './phase2-official-sep-data.mjs';
export const SEP_METRICS=Object.freeze({real_gdp:'실질 GDP 증가율',unemployment:'실업률',pce:'PCE 물가',core_pce:'근원 PCE 물가',federal_funds:'적정 연방기금금리'});
export const SEP_TARGETS=Object.freeze(['2026','2027','2028','2029','longer-run']);
const fail=()=>Error('공식 SEP 원문 및 기준시각 확인 필요');
const require=ok=>{if(!ok)throw fail();};
const numeric=v=>typeof v==='string'&&/^-?\d+\.\d+(?:–-?\d+\.\d+)?$/.test(v);
function band(v){if(v===null)return null;require(numeric(v));const a=v.split('–').map(Number);return [a[0],a.at(-1)];}
export function officialSepTable1(asOf,{packet=OFFICIAL_SEP_DATA}={}){
 require(typeof asOf==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(asOf)&&Number.isFinite(Date.parse(asOf)));
 require(packet?.format==='INVESTLAB_OFFICIAL_SEP_TABLE1_V1'&&packet.classification==='official-public-domain-source'&&packet.unit==='percent'&&Array.isArray(packet.releases)&&packet.releases.length===2);
 let last=0;
 const releases=packet.releases.map(r=>{
  const stamp=Date.parse(r.publisherReleaseAt);require(stamp>last&&r.observedFirstAvailableAt===null&&/^https:\/\/www\.federalreserve\.gov\/monetarypolicy\/fomcprojtabl\d{8}\.htm$/.test(r.sourceUrl)&&/^https:\/\/www\.federalreserve\.gov\/monetarypolicy\/files\/fomcprojtabl\d{8}\.pdf$/.test(r.pdfUrl)&&/^[a-f0-9]{64}$/.test(r.pdfSha256));last=stamp;
  require(r.rows.length===10&&r.rows.every((v,i)=>v.metric===Object.keys(SEP_METRICS)[Math.floor(i/2)]&&v.vintage===(i%2?'prior':'current')&&v.cells.length===15&&v.cells.every(x=>x===null||numeric(x))));
  const targets=r.rows.filter(v=>v.vintage==='current').flatMap((v,i)=>SEP_TARGETS.map((target,j)=>{
   const median=v.cells[j]===null?null:Number(v.cells[j]),central=band(v.cells[5+j]),range=band(v.cells[10+j]),previous=r.rows[i*2+1].cells[j]===null?null:Number(r.rows[i*2+1].cells[j]);
   const missing=v.metric==='core_pce'&&j===4;require(missing?(median===null&&central===null&&range===null):(Number.isFinite(median)&&central&&range&&range[0]<=central[0]&&central[0]<=median&&median<=central[1]&&central[1]<=range[1]));
   return {metric:v.metric,target,median,central,range,previous,change:median===null||previous===null?null:Math.round((median-previous)*10)/10};
  }));
  return {...r,targets,availabilityBasis:'publisher-release-time-not-observed',modelEligible:false,actualOutcomeVerified:false,indexForecast:false};
 });
 for(let i=0;i<10;i+=2)require(JSON.stringify(releases[0].rows[i].cells)===JSON.stringify(releases[1].rows[i+1].cells));
 return releases.filter(r=>Date.parse(r.publisherReleaseAt)<=Date.parse(asOf));
}

// B131 descriptive comparison of two complete as-filed NPORT-P equity snapshots.
// No inferred company-name matches, daily holdings, trades, turnover, returns, breadth or PIT.
import {SEC_NPORT_FILINGS} from './phase15-sec-nport-data.mjs';
import {validateNportFiling} from './phase15-sec-nport.mjs';
import {SEC_DIA_ANNUAL_REPORT} from './phase15-sec-dia-annual-data.mjs';
import {validateDiaAnnual} from './phase15-sec-annual.mjs';
import {DIA_ANNUAL_TICKER_LINKS,SEC_SECURITY_PRICE_LINKS} from './phase15-sec-price-reference.mjs';

const FER=Object.freeze({
 previousVersion:'0001067839-26-000030',currentVersion:'0001067839-26-000035',
 previousId:'ISIN:NL0015001FS8',currentId:'CUSIP:N3168P101',
 sourceUrl:'https://www.sec.gov/Archives/edgar/data/1338561/000133856126000016/xslFormNPORT-P_X01/primary_doc.xml',
 sourceLines:'238–262',checkedOn:'2026-12-28'
});
const hold=()=>({status:'보류',detail:'비교 가능한 전체 NPORT-P 동일 ETF 두 판본과 증권 식별 근거 필요',matched:[],previousOnly:[],currentOnly:[],pointInTimeEligible:false,breadth:null});
function exactEdition(v){
 if(v?.status!=='SEC 공시 구성 조회'||v.source!=='SEC EDGAR Form NPORT-P'||v.compositionScope!=='sec-filing'||v.pointInTimeEligible!==false||!Array.isArray(v.tiles))return null;
 const f=SEC_NPORT_FILINGS.find(x=>x.accession===v.version&&x.date===v.date&&x.sourceUrl===v.sourceUrl&&x.indexUrl===v.indexUrl&&x.acceptedAt===v.acceptedAt&&x.recordCount===v.recordCount);
 if(!f)return null;
 try{validateNportFiling(f);}catch{return null;}
 const original=f.rows.filter(x=>x.category==='equity');
 if(v.tiles.length!==original.length||new Set(v.tiles.map(x=>x?.securityId)).size!==original.length)return null;
 const byId=new Map(original.map(x=>[x.securityId,x]));
 for(const r of v.tiles){
  const x=byId.get(r?.securityId);
  if(!x||['name','category','line','weight','value'].some(k=>r[k]!==x[k]))return null;
 }
 return f;
}
function position(r){return {name:r.name,securityId:r.securityId,line:r.line,weight:r.weight,value:r.value};}
// The October annual schedule has no security IDs. Match only previously verified
// exact annual position anchors and the July original CUSIP with independent share-class evidence.
// The other 19 rows in each report are unresolved, not entries/exits.
function diaPartial(current,old){
 const f=SEC_DIA_ANNUAL_REPORT;
 if(old?.etf!=='DIA'||old.accession!=='0001410368-26-095867'||current?.status!=='SEC 공시 구성 조회'||current.source!=='SEC EDGAR Form N-30D'||current.compositionScope!=='sec-filing'||current.weightBasis!=='calculated-nav'||current.pointInTimeEligible!==false||current.date!==f.date||current.version!==f.accession||current.sourceUrl!==f.sourceUrl||current.indexUrl!==null||current.acceptedAt!==null||current.recordCount!==f.recordCount||!Array.isArray(current.tiles)||current.tiles.length!==f.recordCount)return hold();
 try{validateDiaAnnual(f);}catch{return hold();}
 const originals=new Map(f.rows.map(r=>[r.line,r]));
 if(new Set(current.tiles.map(r=>r?.line)).size!==f.recordCount)return hold();
 for(const r of current.tiles){
  const x=originals.get(r?.line);
  if(!x||r.category!=='equity'||r.securityId!==null||r.weight!==x.value/f.netAssets*100||['name','shares','value'].some(k=>r[k]!==x[k]))return hold();
 }
 const before=old.rows.filter(r=>r.category==='equity'),byId=new Map(before.map(r=>[r.securityId,r])),matched=[];
 for(const link of DIA_ANNUAL_TICKER_LINKS){
  const n=current.tiles.find(r=>r.line===link.line&&r.name===link.name&&r.shares===link.shares&&r.value===link.value);
  const crosswalk=SEC_SECURITY_PRICE_LINKS.find(r=>r.ticker===link.ticker),p=crosswalk&&byId.get(crosswalk.securityId);
  if(!n||!p)continue;
  matched.push({previous:position(p),current:position(n),weightChangePp:n.weight-p.weight,identityKind:'verified-issuer-share-class',ticker:link.ticker,identitySource:{sourceUrl:link.sourceUrl,previousSourceUrl:crosswalk.sourceUrl}});
 }
 if(new Set(matched.map(r=>r.previous.securityId)).size!==matched.length||new Set(matched.map(r=>r.current.line)).size!==matched.length||!matched.length)return hold();
 matched.sort((x,y)=>Math.abs(y.weightChangePp)-Math.abs(x.weightChangePp));
 return {status:'부분 공시 구성 비교',etf:'DIA',previous:{date:old.date,version:old.accession,sourceUrl:old.sourceUrl,acceptedAt:old.acceptedAt,count:before.length},current:{date:f.date,version:f.accession,sourceUrl:f.sourceUrl,acceptedAt:null,count:f.recordCount},matched,previousOnly:null,currentOnly:null,previousUnresolved:before.length-matched.length,currentUnresolved:f.recordCount-matched.length,exactIdCount:0,verifiedAliasCount:0,verifiedShareClassCount:matched.length,pointInTimeEligible:false,breadth:null};
}
export function compareSecComposition(current,previous){
 const now=exactEdition(current),old=exactEdition(previous);
 if(!now&&old?.etf==='DIA')return diaPartial(current,old);
 if(!now||!old||now.etf!==old.etf||now.date<=old.date)return hold();
 const alias=old.accession===FER.previousVersion&&now.accession===FER.currentVersion?FER:null;
 const previousRows=old.rows.filter(r=>r.category==='equity'),currentRows=now.rows.filter(r=>r.category==='equity');
 const key=r=>alias&&r.securityId===alias.previousId?alias.currentId:r.securityId;
 const a=new Map(previousRows.map(r=>[key(r),r])),b=new Map(currentRows.map(r=>[key(r),r]));
 // Collisions after the explicitly scoped alias are a failed identity comparison.
 if(a.size!==previousRows.length||b.size!==currentRows.length)return hold();
 const matched=[],previousOnly=[],currentOnly=[];
 for(const [id,r] of a){
  const n=b.get(id);
  if(!n){previousOnly.push(position(r));continue;}
  const isAlias=r.securityId!==n.securityId;
  matched.push({previous:position(r),current:position(n),weightChangePp:n.weight-r.weight,identityKind:isAlias?'verified-isin-cusip':'exact-id',identitySource:isAlias?alias:null});
 }
 for(const [id,r] of b)if(!a.has(id))currentOnly.push(position(r));
 matched.sort((x,y)=>Math.abs(y.weightChangePp)-Math.abs(x.weightChangePp)||x.current.securityId.localeCompare(y.current.securityId));
 previousOnly.sort((x,y)=>y.weight-x.weight);currentOnly.sort((x,y)=>y.weight-x.weight);
 return {status:'공시 구성 비교',etf:now.etf,previous:{date:old.date,version:old.accession,sourceUrl:old.sourceUrl,acceptedAt:old.acceptedAt,count:previousRows.length},current:{date:now.date,version:now.accession,sourceUrl:now.sourceUrl,acceptedAt:now.acceptedAt,count:currentRows.length},matched,previousOnly,currentOnly,exactIdCount:matched.filter(x=>x.identityKind==='exact-id').length,verifiedAliasCount:matched.filter(x=>x.identityKind==='verified-isin-cusip').length,pointInTimeEligible:false,breadth:null};
}

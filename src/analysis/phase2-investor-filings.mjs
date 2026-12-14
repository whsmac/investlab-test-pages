// Local investor filing inspection only. No network, model ingestion or investment inference.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const str=(v,n=500)=>typeof v==='string'&&v.length>0&&v.length<=n&&v.trim()===v;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const amount=v=>typeof v==='string'&&/^\d{1,22}$/.test(v);
const decimal=v=>typeof v==='string'&&/^\d{1,18}(\.\d{1,8})?$/.test(v);
const meta=['format','cik','accession','form','period','acceptedAt','sourceIndexUrl','identityVerified','firstAvailableVerified','modelEligible','limitations'];
export function readInvestorPacket(p,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&p&&typeof p==='object','자료 이용조건 및 기준시점 확인 필요');
 const is13=p.format==='INVESTLAB_13F_LOCAL_V1',is4=p.format==='INVESTLAB_FORM4_LOCAL_V1';
 req(is13||is4,'지원하지 않는 공시 검토 형식');
 req(exact(p,[...meta,...(is13?['valueUnitDeclared','coverageDeclared','holdings']:['reportingOwners','transactions','derivativeHoldingsIncluded','motivationInferred','footnotesReviewed'])]),'공시 검토 필드 오류');
 req(typeof p.cik==='string'&&/^\d{10}$/.test(p.cik)&&Number(p.cik)>0&&typeof p.accession==='string'&&/^\d{10}-\d{2}-\d{6}$/.test(p.accession),'공시 식별 오류');
 req(day(p.period)&&instant(p.acceptedAt)!==null&&instant(p.period+'T00:00:00Z')<=instant(p.acceptedAt)&&instant(p.acceptedAt)<=instant(asOf),'공시 시점 오류');
 const expected='https://www.sec.gov/Archives/edgar/data/'+Number(p.cik)+'/'+p.accession.replaceAll('-','')+'/'+p.accession+'-index.htm';
 req(p.sourceIndexUrl===expected&&p.identityVerified===false&&p.firstAvailableVerified===false&&p.modelEligible===false,'원문 확인 상태 오류');
 req(Array.isArray(p.limitations)&&p.limitations.length<=10&&p.limitations.every(x=>str(x)),'공시 한계 정보 오류');
 if(is13){
  req(['13F-HR','13F-HR/A'].includes(p.form)&&['03-31','06-30','09-30','12-31'].includes(p.period.slice(5))&&['USD','USD_THOUSANDS'].includes(p.valueUnitDeclared)&&typeof p.coverageDeclared==='boolean'&&Array.isArray(p.holdings)&&p.holdings.length<=20000,'13F 형식 오류');
  const seen=new Set();
  for(const r of p.holdings){
   req(exact(r,['key','issuer','quantity','valueUsd'])&&Array.isArray(r.key)&&r.key.length===6&&typeof r.key[0]==='string'&&/^[0-9A-Z*@#]{9}$/.test(r.key[0])&&str(r.key[1])&&['SH','PRN'].includes(r.key[2])&&['NONE','Put','Call'].includes(r.key[3])&&['SOLE','DFND','OTR'].includes(r.key[4])&&(r.key[5]===''||str(r.key[5]))&&str(r.issuer)&&amount(r.quantity)&&amount(r.valueUsd),'13F 보유항목 오류');
   const k=JSON.stringify(r.key);req(!seen.has(k),'중복 보유항목 검토 필요');seen.add(k);
  }
 }else{
  req(['4','4/A'].includes(p.form)&&p.derivativeHoldingsIncluded===false&&p.motivationInferred===false&&p.footnotesReviewed===false&&Array.isArray(p.reportingOwners)&&p.reportingOwners.length>=1&&p.reportingOwners.length<=100&&Array.isArray(p.transactions)&&p.transactions.length<=20000,'Form 4 형식 오류');
  for(const o of p.reportingOwners)req(exact(o,['cik','name'])&&typeof o.cik==='string'&&/^\d{1,10}$/.test(o.cik)&&str(o.name),'신고인 형식 오류');
  for(const r of p.transactions)req(exact(r,['category','security','transactionDate','code','acquiredDisposed','shares','pricePerShare','classification','ownership'])&&['non-derivative','derivative'].includes(r.category)&&str(r.security)&&day(r.transactionDate)&&instant(r.transactionDate+'T00:00:00Z')<=instant(p.acceptedAt)&&typeof r.code==='string'&&/^[A-Z]$/.test(r.code)&&['A','D'].includes(r.acquiredDisposed)&&decimal(r.shares)&&(r.pricePerShare===null||decimal(r.pricePerShare))&&(r.ownership===null||['D','I'].includes(r.ownership))&&r.classification===(r.code==='P'?'purchase-code':r.code==='S'?'sale-code':'other-code'),'Form 4 거래항목 오류');
 }
 return p;
}
export function compareInvestorQuarters(a,b,opts){
 a=readInvestorPacket(a,opts);b=readInvestorPacket(b,opts);
 req(a.format===b.format&&a.format==='INVESTLAB_13F_LOCAL_V1'&&a.cik===b.cik&&a.form===b.form&&a.form==='13F-HR'&&a.coverageDeclared&&b.coverageDeclared,'동일 기관의 완전성 확인 입력 원본 13F 두 건 필요 (개정판 제외)');
 if(a.period>b.period)[a,b]=[b,a];
 const months=p=>Number(p.slice(0,4))*12+Number(p.slice(5,7));
 req(months(b.period)-months(a.period)===3&&a.accession!==b.accession&&instant(a.acceptedAt)<instant(b.acceptedAt),'연속 분기·서로 다른 공시 필요');
 const positions=p=>new Map(p.holdings.map(r=>[JSON.stringify(r.key),r]));
 const x=positions(a),y=positions(b);
 return {previousPeriod:a.period,currentPeriod:b.period,rows:[...new Set([...x.keys(),...y.keys()])].sort().map(k=>{
  const r=x.get(k),s=y.get(k),delta=f=>r&&s?(BigInt(s[f])-BigInt(r[f])).toString():null;
  return {key:(s||r).key,issuer:(s||r).issuer,previousQuantity:r?.quantity??null,currentQuantity:s?.quantity??null,quantityChange:delta('quantity'),previousValueUsd:r?.valueUsd??null,currentValueUsd:s?.valueUsd??null,valueChangeUsd:delta('valueUsd'),status:r&&s?'present-both':s?'newly-reported':'no-longer-reported'};
 }),modelEligible:false,tradeInference:false};
}

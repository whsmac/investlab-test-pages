// Only the missing four TFF categories; original asset-manager rows remain authoritative.
// The actual position intent and historical availability are not established by a schedule.
export const TFF_CATEGORY_KEY='tff_categories_20261216_20261221';
export const TFF_CATEGORY_FORMAT='INVESTLAB_TFF_CATEGORY_SUPPLEMENT_V1';
const check=x=>{if(!x)throw Error('TFF 주체별 보관값·증감·원본 연결 불일치')};
const es='13874A',nq='209742',dates=['2026-12-16','2026-12-21'];
const urls=['https://www.cftc.gov/sites/default/files/files/dea/cotarchives/2026/futures/financial_lf121626.htm','https://www.cftc.gov/dea/futures/financial_lf.htm'];
const categories=['딜러·중개기관','자산운용사·기관','레버리지 펀드','기타 보고 대상','비보고 포지션'];
const roleNotes=[
 '딜러는 위험을 상쇄하는 경향이 있으나 개별 포지션의 헤지 여부는 미확인입니다.',
 '투자·헤지·투기 모두 가능하며 개별 포지션의 목적은 미확인입니다.',
 '투자·헤지·투기 모두 가능하며 개별 포지션의 목적은 미확인입니다.',
 '사업 위험 헤지가 주된 경향이나 개별 포지션의 헤지 여부는 미확인입니다.',
 '보고 기준 미만 잔여 포지션으로 거래 목적이나 주체별 헤지 여부를 알 수 없습니다.'
];
const isInt=(v,signed=false)=>Number.isSafeInteger(v)&&(signed||v>=0)&&Math.abs(v)<=1e10;
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const hash=async rows=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows)))),v=>v.toString(16).padStart(2,'0')).join('');
const groups=(a,missing)=>[missing.slice(0,3),a,missing.slice(3,6),missing.slice(6,9),missing.slice(9,11)];
function reconcile(g,oi){
 const long=g.reduce((s,v)=>s+v[0]+(v[2]??0),0),short=g.reduce((s,v)=>s+v[1]+(v[2]??0),0);
 check(long===oi&&short===oi);
}
export async function reviewTffCategories(doc,originals,owner){
 const p=doc?.payload;
 check(doc?.document_key===TFF_CATEGORY_KEY&&doc.module==='research_reference'&&doc.user_id===owner&&doc.revision===1);
 check(p?.format===TFF_CATEGORY_FORMAT&&p.scope==='private-descriptive-only'&&p.sourceProvider==='CFTC'&&p.reportScope==='futures-only'&&p.unit==='contracts');
 check(eq(p.observationDates,dates)&&eq(p.sourceUrls,urls)&&p.rightsUrl==='https://www.cftc.gov/data'&&p.definitionEvidence==='Muse-25-20261225');
 check(p.publishedAt===null&&p.verifiedAvailableAt===null&&p.historicalPointInTimeEligible===false&&p.modelEligible===false&&p.hedgeIntentInferred===false);
 check(p.scheduledAvailability?.at==='2026-12-23T15:30:00-05:00'&&p.scheduledAvailability?.basis==='scheduled-not-observed'&&p.scheduledAvailability?.evidence==='Muse-24-20261224');
 const prior=originals.find(d=>d.payload.rows[0][0]===dates[0]),current=originals.find(d=>d.payload.rows[0][0]===dates[1]);
 check(prior&&current&&Array.isArray(p.originalRefs)&&p.originalRefs.length===2);
 for(const [i,d] of [prior,current].entries()){
  check(d.user_id===owner&&d.revision===1&&hex(d.payload.normalizedRowsSha256)&&eq(p.originalRefs[i],[d.document_key,d.payload.normalizedRowsSha256]));
 }
 check(Array.isArray(p.rows)&&p.rows.length===2&&hex(p.normalizedRowsSha256)&&await hash(p.rows)===p.normalizedRowsSha256);
 const by=new Map(),result=[];
 for(const row of p.rows){
  check(Array.isArray(row)&&row.length===5);
  const [contract,code,before,after,changes]=row;
  check((contract==='ES'&&code===es||contract==='NQ'&&code===nq)&&!by.has(contract));by.set(contract,row);
  check([before,after,changes].every((v,i)=>Array.isArray(v)&&v.length===11&&v.every(n=>isInt(n,i===2))));
  check(after.every((v,i)=>v-before[i]===changes[i]));
  const a=prior.payload.rows.find(r=>r[1]===contract),b=current.payload.rows.find(r=>r[1]===contract);
  check(a&&b&&a[2]===code&&b[2]===code);
  const previous=groups(a.slice(4),before),latest=groups(b.slice(4),after);
  reconcile(previous,a[3]);reconcile(latest,b[3]);
  for(let i=0;i<categories.length;i++){
   const toValues=v=>({long:v[0],short:v[1],spread:v[2]??null,net:v[0]-v[1]});
   result.push({contract,category:categories[i],roleNote:roleNotes[i],previous:toValues(previous[i]),current:toValues(latest[i])});
  }
 }
 check(by.size===2);
 return {rows:result,observationDates:dates.slice(),scheduledAvailability:p.scheduledAvailability.at,firstAvailableVerified:false,historicalPointInTimeEligible:false,modelEligible:false,hedgeIntentInferred:false};
}

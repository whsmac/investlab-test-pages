// Source-specific constraints are not proof of permanent indicator unavailability.
// This report is a review overlay: it cannot change the 47 IDs, formal cells,
// provider authorization, collection outcomes or purchase decisions.
import {buildTrackerSourceGapRegister} from './phase15-tracker-source-gap-register.mjs';
const license='https://dollarliquidity.com/en/license';
const archived=Object.freeze([
 ...['sp500_forward_pe','nasdaq100_forward_pe','sox_forward_pe'].map(id=>({id,sourceUrl:license,condition:'product-license',checkedOn:'2026-12-29',asOf:null,kind:'보고',scope:'앱/웹/데이터셋 편입 별도 라이선스; 무료 열람·인용 및 기존 허여권 별도, 비용 미확인',record:'B241'})),
 {id:'sox_forward_pe',sourceUrl:'https://historyofmarket.com/license/data/',condition:'product-license',checkedOn:'2026-12-29',asOf:null,kind:'보고',scope:'데이터 이용 안내; 가격·유료 여부 미확인',record:'B241'},
 {id:'hbm_price',sourceUrl:'https://siliconanalysts.com/market-data/hbm-pricing',condition:'paid-detail',checkedOn:'2026-12-29',asOf:null,kind:'보고',scope:'전체 과거/전망 원장 Pro 안내; 공개 모형 추정과 실제 계약가 별도',record:'B155'},
 {id:'hbm_price',sourceUrl:'https://memoryindex.io/hbm-price',condition:'paid-detail',checkedOn:'2026-12-29',asOf:null,kind:'보고',scope:'CSV Starter/Pro; 공개 모형 및 동일 실계약 원장 별도',record:'B256/B530'},
 {id:'inventory',sourceUrl:'https://www.trendforce.com/research/download/RP261216WI',condition:'paid-detail',checkedOn:'2026-12-29',asOf:null,kind:'보고',scope:'12/16 상세 DRAM 재고표 USD 18,000 표시; 무료 요약 및 eSSD 별도',record:'B229/B320'}
]);
const noteCondition=n=>n.reason==='contract-nondisclosure'?'supplier-nondisclosure':n.outcome==='payment-required'?'paid-detail':n.outcome==='access-failed'?'access-failed':null;
const httpCondition=status=>({402:'paid-detail',401:'access-restricted',403:'access-restricted',404:'source-unavailable',410:'source-unavailable',429:'rate-limited'})[status]??null;
const kst=at=>new Date(Date.parse(at)+9*3600000).toISOString().slice(0,10);
export function prepareGapDisposition({knownAt,publicHistory=null,publicResearch=null,parsedAudit=null}={}){
 const reg=buildTrackerSourceGapRegister({knownAt,publicHistory,publicResearch});
 if(parsedAudit&&parsedAudit.completedAt!==knownAt)throw Error('gap-disposition-audit-time');
 const history=reg.publicHistory?.references??[],day=reg.checkedOn;
 const rows=[...reg.items,...reg.sections].map(r=>{
  const grouped=new Map();
  const add=(sourceUrl,condition,evidence)=>{
   const key=JSON.stringify([sourceUrl,condition]),g=grouped.get(key)??{sourceUrl,condition,evidence:[]};
   if(!g.evidence.some(e=>JSON.stringify(e)===JSON.stringify(evidence)))g.evidence.push(evidence);
   grouped.set(key,g);
  };
  for(const {id,sourceUrl,condition,...e} of archived)if(id===r.id&&e.checkedOn<=day)add(sourceUrl,condition,{origin:'archived-policy',...e});
  for(const n of history.filter(x=>x.id===r.id)){
   const condition=noteCondition(n);
   if(!condition)continue;
   for(const [at,origin] of [[n.lastPublicAt,'public-check'],[n.lastArchiveAt,'archive-review']])if(at)add(n.sourceUrl,condition,{origin,checkedOn:kst(at),checkedAt:at,asOf:n.asOf,kind:n.kind,reason:n.reason});
  }
  for(const n of r.sourceNotes??[]){
   const condition=noteCondition(n);
   if(condition)add(n.sourceUrl,condition,{origin:n.origin,checkedOn:kst(n.checkedAt),checkedAt:n.checkedAt,asOf:n.asOf,kind:n.kind,reason:n.reason});
  }
  const audit=parsedAudit?.items.get(r.id)??parsedAudit?.sectionChecks.get(r.id)??[];
  let unlocatedHttpChecks=0;
  for(const c of audit){
   const condition=httpCondition(c.httpStatus);if(!condition)continue;
   if(!c.sourceUrl){unlocatedHttpChecks++;continue;}
   const at=c.httpObservedAt??c.retrievedAt??null;
   add(c.sourceUrl,condition,{origin:'collector-audit',auditCompletedAt:knownAt,checkedOn:at?kst(at):null,checkedAt:at,asOf:c.observation??null,kind:c.kind,httpStatus:c.httpStatus,reusedHttpFailure:c.reusedHttpFailure===true});
  }
  const constraints=[...grouped.values()].map(g=>({...g,scope:'source-only',purchase:false}));
  return {id:r.id,classification:r.gap?.availability??'no-recorded-exact-gap',required:r.gap?.required??null,reason:r.gap?.reason??null,
   exactGapRecorded:!!r.gap,confirmedIndicatorUnavailable:false,sourceConstraints:constraints,unlocatedHttpChecks,
   omittedAuditChecks:parsedAudit?.itemOmitted.get(r.id)??parsedAudit?.sectionOmitted.get(r.id)??0};
 });
 const count=rows=>Object.fromEntries([...new Set(rows.map(r=>r.classification))].map(k=>[k,rows.filter(r=>r.classification===k).length]));
 const items=rows.slice(0,47),sections=rows.slice(47);
 return {format:'P15_GAP_DISPOSITION_1',checkedOn:day,preparedAt:knownAt,tracked:47,explicitGapCount:reg.explicitGapCount,
  confirmedUnavailableCount:0,indicatorClassifications:count(items),items,sections,sourceOnlyConstraints:rows.reduce((n,r)=>n+r.sourceConstraints.length,0),
  purchaseAuthorized:false,collectionExecuted:false,stored:false,formalOutcome:null};
}

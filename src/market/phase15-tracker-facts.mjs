import {TRACKER_FACT_SPECS,TRACKER_FACT_FORMAT,TRACKER_FACT_APPROVAL} from './phase15-tracker-fact-policy.mjs';
import {byId} from './phase15-registry.mjs';
const verified=new WeakSet();
export const isVerifiedTrackerFact=item=>!!item&&verified.has(item);
export function inheritTrackerFact(from,to){if(isVerifiedTrackerFact(from))verified.add(to);return to;}
const check=v=>{if(!v)throw Error('개별 전달/보도 사실 보존판 검증 실패');};
const utc=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(s)&&Number.isFinite(Date.parse(s));
const decimal=v=>typeof v==='string'&&/^-?\d+(\.\d+)?$/.test(v)&&Number.isFinite(Number(v));
const kst=s=>new Date(Date.parse(s)+9*3600000).toISOString().slice(0,10);
async function digest(x){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(x)));return Array.from(new Uint8Array(h),v=>v.toString(16).padStart(2,'0')).join('');}
export async function projectTrackerFact(id,docs,{ownerId,today=new Date(),manifest}={}){
 const s=TRACKER_FACT_SPECS[id],ks=manifest.filter(r=>r.id===id&&r.trackerFact===true);check(s&&ks.length===1&&docs.length===1&&ownerId&&Number.isFinite(today.getTime()));
 const k=ks[0],d=docs[0],p=d.payload;
 check(d.user_id===ownerId&&d.module==='research_reference'&&d.document_key===k.key&&d.revision===1&&p?.format===TRACKER_FACT_FORMAT&&p.approval===TRACKER_FACT_APPROVAL&&p.scope==='private-descriptive-only'&&p.itemId===id&&p.sourceProvider===s.source&&p.sourceUrl===s.sourceUrl&&p.comparisonUrl===(s.comparisonUrl||null)&&p.sourcePublishedOn===s.publishedOn&&p.asOf===s.asOf&&p.target===(s.target||null)&&p.evidenceKind===s.kind&&p.estimated===(s.kind!=='reported-close')&&p.note===s.note&&p.modelEligible===false&&p.historicalPointInTimeEligible===false&&p.collectedAt===k.collectedAt&&utc(p.collectedAt)&&Date.parse(p.collectedAt)<=today.getTime()&&p.retrievedOn===kst(p.collectedAt)&&p.retrievedOn===k.retrievedOn&&(!p.asOf||p.asOf<=p.retrievedOn)&&(!p.sourcePublishedOn||p.sourcePublishedOn<=p.retrievedOn));
 check(Array.isArray(p.fields)&&p.fields.length===s.fields.length&&p.fields.every((a,i)=>Array.isArray(a)&&a.length===2&&a[0]===s.fields[i].key&&(decimal(a[1])||id==='nasdaq100_growth_margin'&&a[0]==='margin'&&a[1]===null)));
 check(k.first===s.asOf&&k.last===s.asOf&&k.url===s.sourceUrl&&k.publishedOn===s.publishedOn&&k.count===1&&k.rowsSha===p.version&&await digest([id,s.asOf,s.publishedOn,s.kind,p.fields])===p.version&&k.key==='phase15_tracker_fact_'+id+'_'+p.retrievedOn.replaceAll('-','')+'_'+p.version.slice(0,16));
 const displayFields=s.fields.map((f,i)=>({...f,value:p.fields[i][1]===null?null:Number(p.fields[i][1])}));
 const rows=s.scalar?[{date:s.asOf,value:displayFields[0].value,estimated:p.estimated,source:s.source,sourceUrl:s.sourceUrl,version:p.version,collectedAt:p.collectedAt,sourcePublishedOn:s.publishedOn}]:[];
 const item={...byId.get(id),...(s.scalar?{unit:s.unit,cadence:'일간'}:{}),rows,private:true,curatedReport:true,trackerFact:true,reportedFields:displayFields,reportTarget:s.target||null,reportKind:s.kind,status:'부분 자료',interpretation:'개별 전달/보도값 및 추정/전망의 관측일·대상 기간을 구분. 실제 공식 정기 시계열 및 기간 변화와 동일시하지 않음.',detail:'개별 전달/보도 사실 보존 · 공식 시계열·기간 변화 미확보'+(!s.asOf?' · 원천 기준일 미확인':''),datePrecision:'day',archiveCoverage:{complete:false,missing:[]},lastAsOf:s.asOf,version:p.version,sourceRetrievedOn:p.retrievedOn,sourcePublishedOn:s.publishedOn,collectedAt:p.collectedAt,lastSuccessAt:null,lastPreservationAt:p.collectedAt,estimated:p.estimated,modelEligible:false,sourceNotice:s.note,sourceNoticeLink:s.corroboration?.url||s.comparisonUrl||s.sourceUrl,analysisNotes:['보존 단일 사실/전망 · 기간 변화 또는 실적 누적 추정 금지.',...(s.corroboration?['별도 보강 확인 기준일 '+s.corroboration.asOf+' · '+s.corroboration.note]:[])],binding:{route:'private-research-reference-existing',source:s.source,sourceUrl:s.sourceUrl}};
 verified.add(item);return item;
}


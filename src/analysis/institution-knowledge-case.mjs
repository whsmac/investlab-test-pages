import {researchIndexLabel} from './phase2-research-labels.mjs';
// Explicit local metadata transfer; no holdings, article text, credentials or model promotion.
import {reviewInstitutionArchive} from './phase2-institution-archive.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {readTargetDisplayPacket} from './phase2-institution-outlook.mjs';
import {saveDraft} from './knowledge-drafts.mjs';
export const INSTITUTION_CASE_FORMAT='INVESTLAB_INSTITUTION_CASE_LOCAL_V1';
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,159}$/.test(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const sourceFields=['id','groupId','institution','ticker','publishedAt','target','precision','scenario','unit','value','baseDate','baseValue'];
const caseFields=s=>s&&(Object.hasOwn(s,'targetLow')||Object.hasOwn(s,'targetHigh'))?[...sourceFields,'targetLow','targetHigh']:sourceFields;
const fields=['kind','archiveId','rootId','previousId','revisionType','recordedAt','sourceUrl','source'];
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
function safeLink(url){
 if(typeof url!=='string'||url.length>2048)return false;
 try{const u=new URL(url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.search;}catch{return false;}
}
export function readInstitutionCase(raw,{consent=false,asOf}={}){
 const cutoff=instant(asOf);
 req(consent===true&&cutoff!==null&&exact(raw,['format','case'])&&raw.format===INSTITUTION_CASE_FORMAT&&exact(raw.case,fields),'기관 사례 형식 또는 이용 동의 오류');
 const c=raw.case,s=c.source;
 req(['statement','13f'].includes(c.kind)&&id(c.archiveId)&&id(c.rootId)&&(c.previousId===null?c.archiveId===c.rootId:id(c.previousId)&&c.archiveId!==c.rootId&&c.previousId!==c.archiveId)&&instant(c.recordedAt)!==null&&instant(c.recordedAt)<=cutoff,'사례 계보 또는 시점 오류');
 req(c.sourceUrl===''||safeLink(c.sourceUrl),'출처 주소 검토 필요');
 if(c.kind==='statement'){
  req(exact(s,caseFields(s))&&(c.previousId===null?c.revisionType==='initial-supplied':c.revisionType==='declared-revision')&&instant(s.publishedAt)!==null&&instant(s.publishedAt)<=instant(c.recordedAt),'전망 사례 오류');
  req(s.unit!=='qualitative'||s.value===null,'정성 원문은 전송 대상 아님');
  // Reuse existing strict statement validation. Placeholders are validation-only, not evidence or output.
  readTargetDisplayPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[{...s,value:s.unit==='qualitative'?'omitted':s.value,sourceUrl:c.sourceUrl||'https://example.invalid/',sourceTitle:'metadata validation'}]},{consent:true,asOf});
 }else{
  req(exact(s,['cik','accession','form','period','acceptedAt','reportedLineCount'])&&typeof s.cik==='string'&&/^\d{10}$/.test(s.cik)&&Number(s.cik)>0&&typeof s.accession==='string'&&/^\d{10}-\d{2}-\d{6}$/.test(s.accession)&&day(s.period)&&['03-31','06-30','09-30','12-31'].includes(s.period.slice(5))&&instant(s.acceptedAt)!==null&&instant(s.period+'T00:00:00Z')<=instant(s.acceptedAt)&&instant(s.acceptedAt)<=instant(c.recordedAt)&&Number.isInteger(s.reportedLineCount)&&s.reportedLineCount>=0&&s.reportedLineCount<=20000,'13F 사례 오류');
  req(c.previousId===null?s.form==='13F-HR'&&c.revisionType==='original-supplied':s.form==='13F-HR/A'&&['restatement-declared','additional-declared','unknown-amendment'].includes(c.revisionType),'개정 유형 오류');
  req(c.sourceUrl==='https://www.sec.gov/Archives/edgar/data/'+Number(s.cik)+'/'+s.accession.replaceAll('-','')+'/'+s.accession+'-index.htm','공시 후보 주소 오류');
 }
 const packet={format:INSTITUTION_CASE_FORMAT,case:structuredClone(c)};
 req(canonical(packet).length<=5000,'사례 길이 초과');
 return {packet,sourceVerified:false,lineageVerified:false,rightsVerified:false,shared:false,modelEligible:false};
}
export function makeInstitutionCase(archive,{entryId,consent=false,asOf}={}){
 const r=reviewInstitutionArchive(archive,{consent,asOf});
 const e=r.packet.entries.find(x=>x.id===entryId),g=r.roots.find(x=>x.versionIds.includes(entryId));
 req(e&&g,'선택 이력 없음');
 const p=e.payload;
 const source=e.kind==='statement'?Object.fromEntries(caseFields(p).map(k=>[k,k==='value'&&p.unit==='qualitative'?null:p[k]])):{cik:p.cik,accession:p.accession,form:p.form,period:p.period,acceptedAt:p.acceptedAt,reportedLineCount:p.holdings.length};
 const link=e.kind==='statement'?p.sourceUrl:p.sourceIndexUrl;
 return readInstitutionCase({format:INSTITUTION_CASE_FORMAT,case:{kind:e.kind,archiveId:e.id,rootId:g.rootId,previousId:e.previousId,revisionType:e.revisionType,recordedAt:e.recordedAt,sourceUrl:safeLink(link)?link:'',source}},{consent,asOf});
}
export function appendInstitutionCase(records,raw,{consent=false,id:recordId,now}={}){
 const r=readInstitutionCase(raw,{consent,asOf:now}),c=r.packet.case,s=c.source;
 const key='INVESTLAB_INSTITUTION_CASE_KEY '+JSON.stringify(c.kind==='statement'?[c.kind,s.id]:[c.kind,s.cik,s.accession]);
 const body=canonical(r.packet),prior=records.filter(x=>x.version===1&&typeof x.evidence==='string'&&x.evidence.startsWith(key+'\n'));
 if(prior.length){req(prior.length===1&&prior[0].body===body,'동일 원자료 ID의 내용 또는 계보 충돌');return {records,duplicate:true,id:prior[0].id};}
 const statement=c.kind==='statement';
 const title=(statement?'기관 전망 '+s.institution+' '+researchIndexLabel(s.ticker)+' '+s.target:'13F 공시 CIK '+s.cik+' '+s.period).slice(0,160);
 const draft={kind:'research_note',topic:'market',tickers:statement?[s.ticker]:[],title,body,sourceUrl:c.sourceUrl,author:'기관자료 로컬 검토',publishedDate:new Date(instant(statement?s.publishedAt:s.acceptedAt)).toISOString().slice(0,10),observedDate:statement?'':s.period,expiresDate:'',evidence:key+'\n최초/수정 관계는 입력 선언 · 독립 원본 및 이용권한 확인 필요. 정성 원문, 보유항목, 연결근거 자유텍스트 제외.',counterargument:'사후 연구용 메타데이터입니다. 원본 확인 전 실제 투자행동·전망 성과·위험 신호로 단정하지 않으며 자동 공유·모델 반영하지 않습니다.'};
 return {records:saveDraft(records,draft,{id:recordId,now}),duplicate:false,id:recordId};
}

// Optional local transfer between 09, 11 and 10. Keep the original packets intact.
import {readPatternCase} from './pattern-knowledge-case.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const POLICY_PATTERN='INVESTLAB_POLICY_PATTERN_LOCAL_V1';
const request=(ok,msg)=>{if(!ok)throw Error(msg);};
const token=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,80}$/.test(x);
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
export function policyPattern(raw,opts){
 request(exact(raw,['format','researchId','dataVersion','eventId','pattern'])&&raw.format===POLICY_PATTERN,'09번 정책 연구용 파일을 선택하세요.');
 request([raw.researchId,raw.dataVersion,raw.eventId].every(token),'연구 ID·자료 버전·사건 ID는 영문, 숫자, 마침표, 밑줄, 붙임표로 1~80자입니다.');
 const {packet}=readPatternCase(raw.pattern,opts);
 request(packet.case.searchFrom>='2000-01-01','2000년 이후 사례가 필요합니다.');
 return {...raw,pattern:packet};
}
export function matchPatternToPolicy(raw,ref,event,opts){
 const link=policyPattern(raw,opts),c=link.pattern.case,s=c.selected;
 request(ref.researchId===link.researchId&&ref.dataVersion===link.dataVersion,'연구 ID 또는 자료 버전 불일치');
 request(ref.ticker===c.ticker&&ref.baseDate===c.queryEnd,'지수 또는 비교 기준일 불일치');
 request(ref.caseIds.includes(link.eventId)&&event?.id===link.eventId,'선택한 정책 사건 ID 불일치');
 const t=instant(event.publishedAt);
 request(t!==null&&t<instant(ref.cutoff),'정책 발표시각 확인 필요');
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(t);
 const {year,month,day}=Object.fromEntries(parts.map(p=>[p.type,p.value]));
 const eventDate=year+'-'+month+'-'+day;
 request(s.start<=eventDate&&eventDate<=s.end,'정책 발표일이 과거 유사구간 밖입니다. 후속 관측은 포함하지 않습니다.');
 return {link,eventDate};
}

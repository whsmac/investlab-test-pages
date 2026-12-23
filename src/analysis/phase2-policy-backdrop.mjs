// Supplemental local evidence. Use the same cutoffs as comparePolicyEnvironments.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const dimensions=Object.freeze({
 CPI:'소비자물가 전년비 (%)',PCE:'개인소비지출 물가 전년비 (%)',GDP:'실질 GDP 전년비 (%)',
 PE:'후행 주가수익비율 (배)',LIMIT:'정책 제약 근거'
});
export function policyBackdrop(text,review,{consent=false}={}){
 if(consent!==true||typeof text!=='string'||!text.trim()||text.length>500000||instant(review?.priorThrough)===null)throw Error('이용 동의와 입력 자료를 확인하세요.');
 const lines=text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 if(lines.length>2000)throw Error('2,000행까지 비교할 수 있습니다.');
 const rows=lines.map((line,index)=>{
  const parts=line.split('\t').map(v=>v.trim());
  const [kind,date,raw,published,available,source,version]=parts;
  const at=instant(available),release=instant(published),day=instant(date+'T00:00:00Z');
  const value=kind==='LIMIT'?raw:Number(raw);
  if(parts.length!==7||!Object.hasOwn(dimensions,kind)||day===null||date<'2000-01-01'||at===null||release===null||
     day>release||release>at||!source||source.length>160||!version||version.length>80||
     (kind==='LIMIT'?!raw||raw.length>300:!/^[-+]?\d+(?:\.\d+)?$/.test(raw)||!Number.isFinite(value)||Math.abs(value)>1e6))
   throw Error((index+1)+'행의 종류·수치·출처·판본과 관측일 ≤ 발표 ≤ 가용 순서를 확인하세요.');
  return {kind,date,value,published,available,at,source,version};
 });
 function snapshot(kind,through){
  const eligible=rows.filter(r=>r.kind===kind&&r.at<=through);
  if(!eligible.length)return {status:'missing'};
  const date=eligible.reduce((d,x)=>d>x.date?d:x.date,'');
  const current=eligible.filter(x=>x.date===date);
  const latest=Math.max(...current.map(x=>x.at));
  const selected=current.filter(x=>x.at===latest);
  const first=selected[0];
  if(current.some(x=>x.source!==first.source||x.version===first.version&&(x.value!==first.value||instant(x.published)!==instant(first.published)))||
    selected.some(x=>x.version!==first.version))return {status:'conflict',date};
  return {...first,status:'available'};
 }
 const base=instant(review.priorThrough);
 return review.cases.filter(c=>c.prior).map(c=>{
  const time=instant(c.publishedAt);
  if(time===null)throw Error('사건 발표시각 오류');
  const through=time-86400000;
  const comparisons=Object.keys(dimensions).map(kind=>{
   const past=snapshot(kind,through),current=snapshot(kind,base);
   const known=past.status==='available'&&current.status==='available';
   const sameSource=known&&past.source===current.source;
   const reused=sameSource&&past.date===current.date&&past.version===current.version;
   return {kind,past,current,sameSource,reused,
    difference:sameSource&&!reused&&kind!=='LIMIT'?current.value-past.value:null};
  });
  return {id:c.id,through:new Date(through).toISOString(),comparisons,causalityVerified:false,modelEligible:false};
 });
}

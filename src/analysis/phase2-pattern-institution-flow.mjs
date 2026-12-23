// One declared aggregate series. No security-level filings or private portfolios.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const FLOW_FORMAT='INVESTLAB_PATTERN_INSTITUTION_FLOW_V1';
export const POSITION_FORMAT='INVESTLAB_PATTERN_POSITION_RATIO_V1';
export const ratios=Object.freeze({'put-call-oi':'옵션 풋/콜 미결제약정 비율','leverage':'레버리지 배율'});
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const text=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v&&!/[\x00-\x1f]/.test(v);
const req=(v,msg)=>{if(!v)throw Error(msg);};
export function readPatternFlow(p,{ticker,consent,ratio=null}={}){
 req(consent===true&&exact(p,['format','ticker','classification','group','asset','measure','unit','sourceId','basis','maxAgeDays','records'])&&p.format===(ratio===null?FLOW_FORMAT:POSITION_FORMAT),'기관 투자동향 형식과 동의 확인');
 req(['NDX','SPX'].includes(ticker)&&p.ticker===ticker&&['synthetic','user-supplied-unverified'].includes(p.classification),'기관 자료 지수·구분 확인');
 req([p.group,p.asset,p.unit,p.sourceId,p.basis].every(text)&&(ratio===null?['holding','cumulative-net-flow'].includes(p.measure):Object.hasOwn(ratios,ratio)&&p.measure===ratio&&p.unit==='배'),'기관·자산·출처·산정 기준 확인');
 req(Number.isInteger(p.maxAgeDays)&&p.maxAgeDays>=0&&p.maxAgeDays<=365&&Array.isArray(p.records)&&p.records.length>0&&p.records.length<=15000,'관측 유효기간·건수 확인');
 const records=p.records.map(r=>{
  req(exact(r,['observationDate','versionId','publishedAt','availableAt','firstAvailableVerified','evidenceRef','value'])&&text(r.versionId)&&text(r.evidenceRef)&&typeof r.firstAvailableVerified==='boolean','기관 관측 판본과 근거 확인');
  const day=r.observationDate,pub=instant(r.publishedAt),av=instant(r.availableAt);
  req(typeof day==='string'&&/^\d{4}-\d\d-\d\d$/.test(day)&&day>='2000-01-01'&&instant(day+'T00:00:00Z')!==null&&pub!==null&&av!==null&&Date.parse(day+'T00:00:00Z')<=pub&&pub<=av,'기관 관측일·발표일·가용시각 확인');
  req(r.value===null||Number.isFinite(r.value)&&Math.abs(r.value)<=Number.MAX_SAFE_INTEGER&&(p.measure==='cumulative-net-flow'||r.value>=0),'기관 수치 범위 확인');
  return {...r,sourceId:p.sourceId,seriesId:p.measure};
 });
 const name=ratios[p.measure]??(p.measure==='holding'?'보유 수량':'누적 순유입액');
 return {label:p.group+' · '+p.asset+' · '+name+' · '+p.basis,source:p.sourceId,unit:p.unit,records,maxAgeDays:p.maxAgeDays};
}

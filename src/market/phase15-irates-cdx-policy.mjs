// Open-Sourced Rates Observatory (attribution required) — independently derived public
// DTCC tape aggregates, not licensed S&P DJI benchmark quotes. No network or storage here.
import {validDay} from './phase15-model.mjs';
export const IRATES_CDX_SOURCE='https://irates.today/cds_series.json';
export const IRATES_CDX_RIGHTS='https://irates.today/about.html';
export const IRATES_CDX_METHOD='https://irates.today/credit.html';
export const IRATES_CDX_PROVIDER='Open-Sourced Rates Observatory, irates.today';
export const IRATES_CDX_ARCHIVE_NOTICE='공개 DTCC 미국 SDR 5년 거래 독립 집계 · IG 거래 spread 중앙값/HY 모델 등가 spread · bp · 계약 만기 전환/무관측 공백 · 최신 별도 화면 보도값(반올림)과 구분 · 출처 표기 조건 이용';
export const IRATES_CDX_ARCHIVE_BASIS='Open-Sourced Rates Observatory About/Downloads derived series 출처 표기 허용; 2026-12-27 확인. CDS JSON idx CDX.NA.IG/HY 5y bp/exp/n/model, 최초 관측 2024-09-03. 기존 2026-12-24 화면 관측 전의 실제 누락 행만 보존.';
export const IRATES_CDX_FIELDS=Object.freeze(['observationDate','spreadBp','expiration','printCount','quoteModel']);
export const IRATES_CDX_KEYS=Object.freeze({cdx_ig:Object.freeze({family:'CDX.NA.IG',model:'field'}),cdx_hy:Object.freeze({family:'CDX.NA.HY',model:'price'})});
const fail=()=>{throw Error('CDX 공개 집계 원천 정의/판본 확인 실패');};
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const decimal=v=>typeof v==='string'&&/^\d+(\.\d+)?$/.test(v)&&Number.isFinite(+v)&&+v>0;
// 4.3–5.6 years is the published bucket; permit only a one-day tolerance for leap/calendar rounding.
const days=(a,b)=>(Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000;
export function validIratesCdxRow(id,r){
 const def=IRATES_CDX_KEYS[id];if(!def||!Array.isArray(r)||r.length!==5)return false;
 const [date,bp,expiry,n,model]=r;
 return validDay(date)&&decimal(bp)&&validDay(expiry)&&days(expiry,date)>=4.3*365.25-1&&days(expiry,date)<=5.6*365.25+1&&Number.isSafeInteger(n)&&n>=5&&model===def.model;
}
/**
 * Input is one licensed public derived JSON snapshot, not raw trade records. Extract only
 * the two permitted 5y fields and date/expiry/count/model. Existing screen observation
 * is an explicit exclusive boundary; its rounding can be checked without replacing it.
 * Missing dates remain missing, expiry changes mark a break (including reversals).
 * This preflight alone neither approves a new DB document nor enables an automated feed.
 */
export function parseIratesCdxSnapshot(raw,{first,cutoff,asOf,anchors}={}){
 if(!plain(raw)||!validDay(first)||!validDay(cutoff)||!validDay(asOf)||first>=cutoff||cutoff>asOf||!plain(anchors))fail();
 const meta=raw._meta,metadata=new Set(['_meta','_defs','_schedule_db']);
 if(!plain(meta)||typeof meta.built!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(meta.built)||!validDay(meta.built.slice(0,10))||meta.built.slice(0,10)>asOf||typeof meta.conventions!=='string'||!['Spread-Leg 1','price','R=40%','SOFR','DTCC cap'].every(k=>meta.conventions.includes(k)))fail();
 if(Object.keys(raw).some(k=>!metadata.has(k)&&!validDay(k))||['_defs','_schedule_db'].some(k=>Object.hasOwn(raw,k)&&!plain(raw[k])))fail();
 const dates=Object.keys(raw).filter(k=>!metadata.has(k)).sort();if(!dates.length||dates.length>1500||dates.some(d=>d>asOf)||!dates.includes(cutoff))fail();
 const items={};
 for(const [id,def] of Object.entries(IRATES_CDX_KEYS)){
  if(!decimal(anchors[id]))fail();
  const read=date=>{
   const d=raw[date];if(!plain(d)||!plain(d.idx))fail();
   if(!Object.hasOwn(d.idx,def.family))return null;
   const family=d.idx[def.family];if(!plain(family))fail();
   if(!Object.hasOwn(family,'5y')||family['5y']===null)return null;
   const q=family['5y'];if(!plain(q)||!Object.hasOwn(q,'bp')||q.model!==def.model||typeof q.bp!=='number'||!Number.isFinite(q.bp))fail();
   const r=[date,String(q.bp),q.exp,q.n,q.model];if(!validIratesCdxRow(id,r))fail();
   return r;
  };
  const anchor=read(cutoff);if(!anchor||Math.round(+anchor[1])!==Number(anchors[id]))fail();
  const rows=[],missing=[];for(const date of dates){if(date<first||date>=cutoff)continue;const r=read(date);if(r)rows.push(r);else missing.push(date);}
  if(!rows.length)fail();
  const breaks=rows.slice(1).flatMap((r,i)=>r[2]!==rows[i][2]||days(r[0],rows[i][0])>1?[r[0]]:[]);
  items[id]={rows,missing,breaks,anchor:{date:cutoff,roundedMatches:true,keptExisting:true,expiry:anchor[2],model:anchor[4]},complete:false};
 }
 return {sourceUrl:IRATES_CDX_SOURCE,rightsUrl:IRATES_CDX_RIGHTS,sourceBuildLabel:meta.built,asOf,first,cutoff,items};
}

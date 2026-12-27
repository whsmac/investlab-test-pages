// Consumer of already-stored, explicitly approved canonical rows. No external reads, DB writes,
// data-source registration from payload, or acquisition permission. Production configuration is empty.
import {byId} from './phase15-registry.mjs';
import {validDay} from './phase15-model.mjs';
import {validateSnapshot} from './phase15-snapshots.mjs';
export const APPROVED_SCALAR_READ_SPECS=Object.freeze([]);
const reserved=new Set(['m2','fed_assets','bank_reserves','tga','us2y','fed_target_range','vix','vxn','hy_spread','margin_debt','dram_price','nand_price']);
const text=x=>typeof x==='string'&&x.trim()===x&&x.length>0;
const utc=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(x)&&validDay(x.slice(0,10))&&Number(x.slice(11,13))<24&&Number(x.slice(14,16))<60&&Number(x.slice(17,19))<60&&Number.isFinite(Date.parse(x));
const safe=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const equal=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const fail=detail=>({status:'보류',detail,rows:[],revisions:[]});
const knownReceipt=x=>typeof x==='string'&&/^https:\/\/github\.com\/whsmac\/investlab-test-pages\/blob\/[a-f0-9]{7,40}\/docs\/[A-Za-z0-9_./-]+\.(md|json)$/.test(x)&&!x.includes('/../');
function validSpec(spec){
 const def=byId.get(spec?.id);
 if(!def||reserved.has(spec.id)||def.binding.route||['range','multi'].includes(def.kind)||!text(spec.route)||!text(spec.unit)||/확인 필요|^금액$|^단위$/.test(spec.unit)||!text(spec.source)||!safe(spec.sourceUrl)||!text(spec.method)||!text(spec.basis)||!knownReceipt(spec.receipt)||spec.scope!=='approved-existing-shared-read'||!['일간','주간','월간','분기','비정기'].includes(spec.cadence)||def.cadence!=='확인 필요'&&spec.cadence!==def.cadence||spec.datePrecision!==(spec.cadence==='월간'?'month':'day'))return false;
 if(!/확인 필요|^금액$/.test(def.unit)&&def.kind!=='inflation'&&spec.unit!==def.unit)return false;
 if(def.kind==='inflation'&&!((spec.basis==='monthly-index-level'&&spec.unit==='지수 포인트')||(spec.basis==='yoy-percent'&&spec.unit==='%')))return false;
 return true;
}
function validateScalar(row,spec,knownAt){
 const out=validateSnapshot(row,new Map([[spec.id,spec.route]]),{schema:spec,asOfNow:new Date(knownAt)});
 if(out.scope!==spec.scope||spec.datePrecision==='month'&&!out.asOf.endsWith('-01')||out.forecast===true||out.datePrecision!==spec.datePrecision||out.breakBefore!==undefined&&typeof out.breakBefore!=='boolean')throw Error('정밀도·전망·관측 공백 계약 오류');
 if(byId.get(spec.id).kind==='flow'&&(!validDay(out.start)||!validDay(out.end)||out.start>out.end||out.end>out.asOf))throw Error('순수급 대상 구간 확인 실패');
 if(spec.basis==='monthly-index-level'&&out.value<=0)throw Error('물가 지수 레벨 오류');
 return out;
}
export function scalarArchiveView(log,spec,knownAt){
 if(!validSpec(spec)||!utc(knownAt)||!Array.isArray(log))return fail('공용 기존 저장판의 정확한 승인 경로·시계열 정의 확인 대기');
 const matching=log.filter(r=>r?.itemId===spec.id);
 if(matching.some(r=>!utc(r.collectedAt)))return fail('보존판 가용시각 확인 실패');
 const verified=[];
 try{for(const row of matching.filter(r=>Date.parse(r.collectedAt)<=Date.parse(knownAt))){
  const r=validateScalar(row,spec,knownAt);verified.push(r);
 }}catch{return fail('원천·산식·단위·판본 확인 실패');}
 const versions=new Map(),times=new Map(),latest=new Map();
 for(const r of verified){
  const key=JSON.stringify([r.asOf,r.version]),time=JSON.stringify([r.asOf,Date.parse(r.collectedAt)]);
  const same=versions.get(key),sameTime=times.get(time);
  if(same&&!equal(same,r)||sameTime&&!equal(sameTime,r))return fail('동일 판본 또는 가용시각 충돌');
  versions.set(key,r);times.set(time,r);
  const old=latest.get(r.asOf);if(!old||Date.parse(r.collectedAt)>Date.parse(old.collectedAt))latest.set(r.asOf,r);
 }
 const project=r=>({date:r.asOf,value:r.value,unit:r.unit,basis:r.basis,collectedAt:r.collectedAt,version:r.version,source:r.source,sourceUrl:r.sourceUrl,method:r.method,estimated:r.estimated,breakBefore:r.breakBefore===true,...(r.start?{start:r.start,end:r.end}:{})});
 const rows=[...latest.values()].sort((a,b)=>a.asOf.localeCompare(b.asOf)).map(project);
 const revisions=[...versions.values()].sort((a,b)=>a.asOf.localeCompare(b.asOf)||Date.parse(a.collectedAt)-Date.parse(b.collectedAt)).map(project);
 if(!rows.length)return fail('보존된 관측판 없음');
 return {status:'보존 자료 조회',detail:'기존 승인 보존판 · 최신 수집 성공/시장 최신성 미확인',rows,revisions};
}
// Accept output from an existing authorized shared data layer, not arbitrary UI-supplied routes.
// Do not replace a pre-existing reader even when its current read failed or has no values.
export function applyScalarArchive(items,{log=[],knownAt, specs=APPROVED_SCALAR_READ_SPECS}={}){
 const out=new Map(items);
 if(!Array.isArray(specs)||!Array.isArray(log)||!utc(knownAt))return out;
 const counts=new Map();for(const s of specs)counts.set(s?.id,(counts.get(s?.id)||0)+1);
 for(const spec of specs){
  if(!validSpec(spec)||counts.get(spec.id)!==1)continue;
  const item=out.get(spec.id);
  if(!item||item.binding?.route||item.private||item.rows?.length)continue;
  const view=scalarArchiveView(log,spec,knownAt);
  if(!view.rows.length){out.set(spec.id,{...item,detail:view.detail});continue;}
  const latest=view.rows.at(-1),isFlow=item.kind==='flow';
  out.set(spec.id,{...item,...view,unit:spec.unit,cadence:spec.cadence,datePrecision:spec.datePrecision,
   lastAsOf:spec.datePrecision==='month'?latest.date.slice(0,7):latest.date,version:latest.version,collectedAt:latest.collectedAt,sourcePublishedOn:null,lastSuccessAt:null,estimated:latest.estimated,modelEligible:false,
   binding:{route:spec.route,source:spec.source,sourceUrl:spec.sourceUrl},valueBasis:spec.basis,...(isFlow?{flowSpec:{approved:true,basis:spec.basis,unit:spec.unit}}:{})});
 }
 return out;
}

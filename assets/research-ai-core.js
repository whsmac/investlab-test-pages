/* Local untrusted research import. Never fetch or execute input. */
(function(root){
"use strict";
const V1="INVESTLAB_RESEARCH_EXCHANGE_V1",V2="INVESTLAB_RESEARCH_EXCHANGE_V2";
const kinds=new Set(["reported_actual","official_guidance","confirmed_event","risk_disclosure","external_estimate","unverified_claim"]);
const publicIssuers=new Set(["GOOGL","AMZN","META","CRWV"]);
const scopes=new Set(["cash_ppe","cash_ppe_including_internal_software"]);
function fail(msg){throw new Error(msg)}
function strictParse(raw){
 if(typeof raw!=="string"||new TextEncoder().encode(raw).length>65536)fail("자료 크기 제한: 64KiB");
 let i=0;
 const ws=()=>{while(i<raw.length&&/[ \n\r\t]/.test(raw[i]))i++};
 function str(){let start=i++;while(i<raw.length){const c=raw[i++];if(c==="\\"){i++;continue}if(c==='"')return JSON.parse(raw.slice(start,i));}fail("문자열 오류")}
 function value(depth){if(depth>12)fail("JSON 중첩 제한");ws();const c=raw[i];
  if(c==='"')return str();
  if(c==="{"){i++;const out=Object.create(null),seen=new Set();ws();if(raw[i]==="}"){i++;return out}
   while(true){ws();if(raw[i]!=='"')fail("객체 키 오류");const k=str();if(seen.has(k))fail("중복 JSON 키");seen.add(k);ws();if(raw[i++]!==":")fail("객체 구분 오류");out[k]=value(depth+1);ws();const t=raw[i++];if(t==="}")return out;if(t!==",")fail("객체 구분 오류")}}
  if(c==="["){i++;const out=[];ws();if(raw[i]==="]"){i++;return out}while(true){out.push(value(depth+1));ws();const t=raw[i++];if(t==="]")return out;if(t!==",")fail("배열 구분 오류")}}
  const m=/^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(raw.slice(i));if(!m)fail("JSON 값 오류");i+=m[0].length;const v=JSON.parse(m[0]);if(typeof v==="number"&&!Number.isFinite(v))fail("숫자 오류");return v
 }
 const result=value(0);ws();if(i!==raw.length)fail("JSON 뒤에 추가 문자");return result
}
function obj(x){return x!==null&&typeof x==="object"&&!Array.isArray(x)}
function fields(x,req,optional=[]){if(!obj(x)||!req.every(k=>Object.hasOwn(x,k))||Object.keys(x).some(k=>!req.includes(k)&&!optional.includes(k)))fail("허용되지 않은 입력 필드")}
function text(x,n){if(typeof x!=="string"||!x.trim()||[...x].length>n||/[\x00-\x1f]/.test(x))fail("텍스트 형식 오류");return x}
function iso(s){if(typeof s!=="string"||s.startsWith("0000-")||!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s+"T00:00:00Z"))||new Date(s+"T00:00:00Z").toISOString().slice(0,10)!==s)fail("날짜 오류");return s}
function url(s){text(s,2048);if(/[\s\\]/u.test(s)||!/^https:\/\//.test(s))fail("출처 URL 오류");let u;try{u=new URL(s)}catch{fail("출처 URL 오류")}if(u.protocol!=="https:"||!u.hostname||u.username||u.password||u.port)fail("HTTPS 출처만 허용");return s}
function preview(raw,db,asOf=db.reviewed_on){
 iso(asOf);if(db.format!=="INVESTLAB_CURATED_CASH_FACTS_V1"||db.reviewed_on>asOf)fail("공식 비교 자료 없음");
 const p=strictParse(raw);fields(p,["format","claims"]);if(![V1,V2].includes(p.format)||!Array.isArray(p.claims)||p.claims.length<1||p.claims.length>30)fail("자료 형식 또는 건수 오류");
 const seen=new Set();
 return p.claims.map(c=>{
  fields(c,["id","issuer","kind","claim","source_urls"],["numeric"]);const id=text(c.id,64),issuer=text(c.issuer,16);
  if(!/^[A-Za-z0-9_-]+$/.test(id)||seen.has(id)||!/^[A-Z0-9.:-]+$/.test(issuer)||!kinds.has(c.kind))fail("주장 식별자 오류");seen.add(id);text(c.claim,2000);
  if(!Array.isArray(c.source_urls)||c.source_urls.length>5)fail("출처 개수 오류");c.source_urls.forEach(url);
  let status="needs_review",reference=null;
  if(Object.hasOwn(c,"numeric")){
   const n=c.numeric;fields(n,["metric","period_end","unit","value","scope",...(p.format===V2?["period_start"]:[])]);
   if(!["cash_investment","operating_cashflow"].includes(n.metric)||n.unit!=="USD_millions"||!Number.isSafeInteger(n.value)||Math.abs(n.value)>1e12||!scopes.has(n.scope))fail("수치 필드 오류");
   iso(n.period_end);if(n.period_end>asOf)fail("미래 관측일");
   if(p.format===V2&&(iso(n.period_start)>n.period_end))fail("기간 순서 오류");
   const f=db.records.find(x=>x.issuer===issuer&&x.filed<=asOf&&x.scope===n.scope&&c.source_urls.includes(x.source_url));
   const period=f?.periods.find(x=>x.end===n.period_end&&(p.format===V1||x.start===n.period_start));
   if(c.kind==="reported_actual"&&period){
    status=p.format===V1?"legacy_period_unconfirmed":period[n.metric]===n.value?"numeric_match":"numeric_mismatch";
    reference={accession:f.accession,source_url:f.source_url,metric:n.metric,period_start:period.start,period_end:period.end,unit:n.unit,scope:f.scope,reviewed_value:period[n.metric]};
   }
  }
  return {id,issuer,kind:c.kind,status,reference,claim:c.claim,source_urls:[...c.source_urls],numeric:c.numeric||null};
 })
}
function notes(rows,ids,includeRaw=false){
 const selected=new Set(ids);if(!selected.size||[...selected].some(id=>!rows.some(r=>r.id===id)))fail("검토 항목을 선택하세요");
 return {format:"INVESTLAB_RESEARCH_NOTE_V1",reviewed_by_user:true,narrative_verified:false,eligible_for_risk_signal:false,claims:rows.filter(r=>selected.has(r.id)).map((r,i)=>{
 const out={id:"note-"+(i+1),issuer:publicIssuers.has(r.issuer)?r.issuer:null,asserted_kind:r.kind,status:r.status,reference:r.reference,reviewed_by_user:true,narrative_verified:false,eligible_for_risk_signal:false};
 if(includeRaw){out.original_id=r.id;out.original_issuer=r.issuer;out.claim=r.claim;out.source_urls=r.source_urls;out.numeric=r.numeric}
 return out
 }),actual_alerts_enabled:false,database_writes:0,portfolio_writes:0}
}
const api={strictParse,preview,notes,V1,V2};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.INVESTLAB_RESEARCH=api;
})(globalThis);

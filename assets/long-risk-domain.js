/* Strict local summary validator, no source data. */
(function(root){
"use strict";
const base=typeof module!=="undefined"&&module.exports?require("./long-risk-dashboard.js"):root.INVESTLAB_RISK_DASHBOARD;
const core=typeof module!=="undefined"&&module.exports?require("./research-ai-core.js"):root.INVESTLAB_RESEARCH;
const registry={ai_industry:2,credit_impairment:2,credit_market:3,credit_supply:2,financial_conditions:2,liquidity:1,market:2,rates:2,real_economy:2,valuation:3};
const labels={ai_industry:"AI 산업",credit_impairment:"신용 부실·부동산",credit_market:"신용시장",credit_supply:"은행 자금·대출",financial_conditions:"금융 여건",liquidity:"통화량·유동성",market:"시장 내부 위험",rates:"금리",real_economy:"기업이익·물가",valuation:"주가·통화량·가치평가"};
const keys=["candidate","outside_tail","unknown"],comparison=["comparable","new_candidate","exited_candidate","new_visibility","lost_visibility","unknown_both"];
function fields(o,ks){if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).length!==ks.length||!ks.every(k=>Object.hasOwn(o,k)))throw Error("영역 요약 필드 오류")}
function num(v,max=100000){if(!Number.isSafeInteger(v)||v<0||v>max)throw Error("집계 범위 오류");return v}
function iso(d){if(typeof d!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d+"T00:00:00Z"))||new Date(d+"T00:00:00Z").toISOString().slice(0,10)!==d)throw Error("관측일 오류");return d}
function parse(raw){
 const r=core.strictParse(raw);fields(r,["format","summary","domains","daily","history_truncated","previous_recorded_day","latest_recorded_day"]);
 if(r.format!=="INVESTLAB_RISK_DOMAIN_DASHBOARD_V1")throw Error("영역 요약 형식 오류");
 const s=base.parse(JSON.stringify(r.summary));
 if(s.tracked!==21||typeof r.history_truncated!=="boolean"||!Array.isArray(r.domains)||r.domains.length!==10||!Array.isArray(r.daily)||r.daily.length!==Math.min(s.archive_days,90)||!r.daily.length||r.history_truncated!==(s.archive_days>90))throw Error("영역 또는 일자 수 불일치");
 const seen=new Set(),totals={candidate:0,outside_tail:0,unknown:0};let repeat=0,insufficient=0,candidateDomains=0,worsening=0;
 for(const d of r.domains){
  fields(d,["domain","tracked",...keys,"candidate_families","tracked_families","repeat_confirmed","direction_insufficient","new_worsening_candidate","prior_day_comparison"]);
  if(!Object.hasOwn(registry,d.domain)||seen.has(d.domain)||d.tracked!==registry[d.domain])throw Error("영역 등록 오류");seen.add(d.domain);
  keys.forEach(k=>{totals[k]+=num(d[k],d.tracked)});
  if(keys.reduce((a,k)=>a+d[k],0)!==d.tracked||num(d.tracked_families,d.tracked)<1||num(d.candidate_families,Math.min(d.candidate,d.tracked_families))<Number(d.candidate>0))throw Error("영역 집계 불일치");
  repeat+=num(d.repeat_confirmed,d.candidate);insufficient+=num(d.direction_insufficient,d.tracked);
  candidateDomains+=Number(d.candidate>0);worsening+=Number(num(d.new_worsening_candidate,d.candidate)>0);
  if(r.previous_recorded_day===null){if(d.prior_day_comparison!==null)throw Error("이전 관측일 없음")}
  else{const c=d.prior_day_comparison;fields(c,comparison);comparison.forEach(k=>num(c[k],d.tracked));
   if(c.comparable+c.new_visibility+c.lost_visibility+c.unknown_both!==d.tracked||c.new_candidate+c.exited_candidate>c.comparable||c.lost_visibility+c.unknown_both!==d.unknown||c.new_candidate>d.candidate||c.exited_candidate>d.outside_tail)throw Error("변화 집계 불일치")}
 }
 if(keys.some(k=>totals[k]!==s[k])||repeat!==s.repeat_confirmed||insufficient!==s.direction_insufficient||candidateDomains!==s.candidate_domains||worsening!==s.worsening_domains)throw Error("전체 집계 불일치");
 let prev="",checks=0;
 for(const d of r.daily){fields(d,["day_kst","checks",...keys]);iso(d.day_kst);if(d.day_kst<=prev||num(d.checks)<1||keys.reduce((a,k)=>a+num(d[k],21),0)!==21)throw Error("일별 집계 오류");prev=d.day_kst;checks+=d.checks}
 const last=r.daily.at(-1),prior=r.daily.at(-2);
 if(r.latest_recorded_day!==last.day_kst||r.previous_recorded_day!==(prior?.day_kst??null)||keys.some(k=>last[k]!==s[k])||checks>s.archive_checks||(!r.history_truncated&&checks!==s.archive_checks))throw Error("최종 관측일 불일치");
 const kst=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Seoul",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(s.checked_at));
 const ds=Object.fromEntries(kst.map(x=>[x.type,x.value]));if(ds.year+"-"+ds.month+"-"+ds.day!==last.day_kst)throw Error("한국시간 관측일 불일치");
 return r;
}
const api={parse,labels};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.INVESTLAB_RISK_DOMAIN=api;
})(globalThis);

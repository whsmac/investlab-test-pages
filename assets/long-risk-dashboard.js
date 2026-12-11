/* Local aggregate-only import. No raw values, network, storage or warnings. */
(function(root){
"use strict";
const parser=typeof module!=="undefined"&&module.exports?require("./research-ai-core.js"):root.INVESTLAB_RESEARCH;
const names=["archive_checks","archive_days","tracked","candidate","outside_tail","unknown","repeat_confirmed","direction_insufficient","candidate_domains","worsening_domains","schedule_ready","schedule_total"];
const required=["format","mode","checked_at",...names,"storage_verified","actual_alerts_enabled","backtest_eligible","database_writes"];
function parse(raw){
 const o=parser.strictParse(raw);
 if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).length!==required.length||!required.every(k=>Object.hasOwn(o,k)))throw Error("요약 형식 오류");
 if(o.format!=="INVESTLAB_RISK_DASHBOARD_V1"||!["historical_research","synthetic_example"].includes(o.mode)||o.actual_alerts_enabled!==false||o.backtest_eligible!==false||o.database_writes!==0||typeof o.storage_verified!=="boolean")throw Error("연구 전용 요약이 아닙니다");
 if(typeof o.checked_at!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(o.checked_at)||!Number.isFinite(Date.parse(o.checked_at)))throw Error("확인 시각 오류");
 for(const k of names)if(!Number.isSafeInteger(o[k])||o[k]<0||o[k]>100000)throw Error("집계 범위 오류");
 if(!o.tracked||!o.archive_days||o.archive_days>o.archive_checks||o.candidate+o.outside_tail+o.unknown!==o.tracked||o.repeat_confirmed>o.candidate||o.direction_insufficient>o.tracked||o.candidate_domains>o.candidate||o.worsening_domains>o.candidate_domains||o.schedule_ready>o.schedule_total||(o.schedule_ready>0&&!o.storage_verified))throw Error("집계 불일치");
 return o;
}
function sample(){return {format:"INVESTLAB_RISK_DASHBOARD_V1",mode:"synthetic_example",checked_at:"2026-12-09T00:00:00Z",archive_checks:5,archive_days:4,tracked:21,candidate:3,outside_tail:5,unknown:13,repeat_confirmed:1,direction_insufficient:18,candidate_domains:2,worsening_domains:1,schedule_ready:0,schedule_total:7,storage_verified:false,actual_alerts_enabled:false,backtest_eligible:false,database_writes:0}}
const api={parse,sample};root.INVESTLAB_RISK_DASHBOARD=api;
if(typeof module!=="undefined"&&module.exports){module.exports=api;return}
const $=id=>document.getElementById(id);let epoch=0;
function el(tag,text,cls){const x=document.createElement(tag);x.textContent=text;if(cls)x.className=cls;return x}
function clear(){epoch++;$("riskCounts").replaceChildren(el("p","자료 없음 · 판단 불가","review"));$("riskDynamics").replaceChildren(el("p","자료 없음 · 판단 불가","review"));$("riskStatus").textContent="연구 요약 없음 — 위험판단 불가";$("riskDomains").replaceChildren(el("p","영역 자료 없음"));$("riskHistory").replaceChildren(el("p","기록 없음"))}
function show(o){
 $("riskDomains").replaceChildren(el("p","영역별 자료 없음 — V1 집계 또는 가상 예제"));$("riskHistory").replaceChildren(el("p","일별 기록 없음"));
 $("riskCounts").replaceChildren();
 for(const [label,n,cls] of [["위험 후보",o.candidate,"review"],["후보 밖 (안전 판정 아님)",o.outside_tail,"muted"],["미확인",o.unknown,"review"]]){
  const c=el("article","","claim");c.append(el("h3",label+" "+n+" / "+o.tracked,cls));$("riskCounts").append(c)
 }
 $("riskDynamics").replaceChildren(el("p","관측 확인 "+o.archive_checks+"회 / "+o.archive_days+"일"),el("p","반복 확인 후보 "+o.repeat_confirmed+"개"),el("p","방향 판단 불충분 "+o.direction_insufficient+"개"),el("p","후보 영역 "+o.candidate_domains+"개 · 신규 악화 후보 영역 "+o.worsening_domains+"개"),el("p","정기수집 준비 "+o.schedule_ready+" / "+o.schedule_total),el("p","독립 보관 검증 "+(o.storage_verified?"파일에 검증 표시 있음":"미완료")));
 $("riskStatus").textContent=(o.mode==="synthetic_example"?"가상 예제 — 실제 자료 아님":"과거 연구 요약 — 파일 진위 미인증")+" · 확인 시각 "+o.checked_at+" · 현재 위험판단 아님";
}
function showDomain(r){
 show(r.summary);const labels=root.INVESTLAB_RISK_DOMAIN.labels;
 $("riskDomains").replaceChildren(el("p","21개 기존 감시지표 기준 · 신규 수집시험 자료 미통합","muted"));
 for(const d of r.domains){
  const card=el("article","","claim");
  card.append(el("h3",labels[d.domain]),el("p","후보 "+d.candidate+" · 후보 밖 "+d.outside_tail+" · 미확인 "+d.unknown+" / "+d.tracked,d.unknown?"review":"muted"),el("p","후보군 "+d.candidate_families+" / "+d.tracked_families+" · 반복 후보 "+d.repeat_confirmed+" · 신규 악화 후보 "+d.new_worsening_candidate,"muted"));
  const c=d.prior_day_comparison;card.append(el("p",c?"직전 기록일 비교: 신규 후보 "+c.new_candidate+" · 후보 이탈 "+c.exited_candidate+" · 확인 가능 전환 "+c.new_visibility+" · 확인 불가 전환 "+c.lost_visibility:"직전 기록일 없음 — 일별 변화 판단 불가","muted"));$("riskDomains").append(card)
 }
 $("riskHistory").replaceChildren(el("p","최근 "+r.daily.length+"개 기록일 (한국시간) · 기록 없는 날짜는 보간하지 않음","muted"));
 for(const d of r.daily){const card=el("article","","claim");card.append(el("h3",d.day_kst+" · "+d.checks+"회"),el("p","후보 "+d.candidate+" · 후보 밖 "+d.outside_tail+" · 미확인 "+d.unknown));const meter=document.createElement("meter");meter.min=0;meter.max=21;meter.value=d.candidate;meter.setAttribute("aria-label","위험 후보 지표 개수");card.append(meter);$("riskHistory").append(card)}
}
clear();$("riskSample").addEventListener("click",()=>{clear();$("riskFile").value="";show(parse(JSON.stringify(sample())))});
$("riskClear").addEventListener("click",()=>{$("riskFile").value="";clear()});
$("riskFile").addEventListener("change",async()=>{clear();const v=epoch,f=$("riskFile").files[0];$("riskFile").value="";if(!f)return;if(f.size>65536){$("riskStatus").textContent="파일 크기 초과";return}try{const raw=await f.text();if(v===epoch){const header=parser.strictParse(raw);if(header?.format==="INVESTLAB_RISK_DOMAIN_DASHBOARD_V1")showDomain(root.INVESTLAB_RISK_DOMAIN.parse(raw));else show(parse(raw))}}catch(e){if(v===epoch){clear();$("riskStatus").textContent="가져오기 실패 — 위험판단 불가: "+e.message}}});
})(globalThis);

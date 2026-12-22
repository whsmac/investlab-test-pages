import {compareCashCapacityMetrics,reviewPrivateCashCapacity,compareCashCapacityPeers,CASH_CAPACITY_FIELDS,CASH_CAPACITY_BASE,CASH_CAPACITY_ISSUERS} from '../analysis/phase2-sec-cash-capacity-review.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const area=add($('longScenario'),'details');area.id='lsCashCapacityStudy';add(area,'summary','기업 현금창출력 · 회사 전체 설비투자 부담');
add(area,'p','기존 보존 SEC 자료의 803차 오프라인 분석 결과 파일(INVESTLAB_SEC_CASH_CAPACITY_PRIVATE_V1)을 직접 선택합니다. 이 파일은 803차 로컬 분석 프로그램의 비공개 출력입니다. 원문 보관 또는 공개용 파일이 아니며 선택·검토는 기기 내에서만 진행합니다.');
add(area,'p','회사 전체 유형자산 취득 현금지출이며 AI 전용 CAPEX가 아닙니다. AI 투자수익률, 기업 가치판단 또는 투자 권고를 계산하지 않습니다. 입력 합계·비율·누락 상태의 정합만 검토하며 원문·가용시각을 독립 인증하지 않습니다.');
const cl=add(area,'label',' 개인자료 제외 · 로컬 이용조건 확인'),consent=add(cl,'input');consent.id='ccStudyConsent';consent.type='checkbox';cl.prepend(consent);
const fl=add(area,'label','비공개 연구 결과 JSON'),file=add(fl,'input');file.type='file';file.id='ccStudyFile';file.accept='.json,application/json';file.disabled=true;
const clear=add(area,'button','자료 지우기');clear.type='button';clear.id='ccStudyClear';
const status=add(area,'p','자료 미연결');status.id='ccStudyStatus';status.setAttribute('role','status');
const wrap=add(area,'label','기업 선택'),sel=add(wrap,'select');sel.id='ccStudyIssuer';sel.disabled=true;
for(const t of CASH_CAPACITY_ISSUERS){const o=add(sel,'option',t);o.value=t;}
const root=add(area,'div');root.id='ccStudyOutput';
const labels={revenue:'매출',operatingIncome:'영업이익',cashPpe:'유형자산 취득 현금지출',operatingCash:'영업현금흐름',cashAfterPpe:'영업현금흐름 − PPE 지출',cashPpeToOcfPct:'PPE 지출 / 영업현금흐름',operatingMarginPct:'영업이익률'};
const pct=k=>k.endsWith('Pct'),fmt=(k,v,change=false)=>v===null?'미확인':(pct(k)?v:v/1000000).toLocaleString('ko-KR',{maximumFractionDigits:2})+(pct(k)?change?'%p':'%':' 백만 USD');
let epoch=0,data=null;
function reset(){++epoch;file.value='';file.disabled=!consent.checked;data=null;sel.value=CASH_CAPACITY_ISSUERS[0];sel.disabled=true;root.replaceChildren();status.textContent='자료 미연결';}
consent.onchange=reset;clear.onclick=()=>{consent.checked=false;reset();};
function drawPeers(){
 const peers=compareCashCapacityPeers(data);
 const periods=data.issuers[0].windows.slice(1).map(w=>w.firstQuarterEnd+' ~ '+w.lastQuarterEnd);
 const area=add(root,'details');area.id='ccPeers';
 add(area,'summary','네 지표 공통 기업 비교 · '+peers.tickers.length+'개사');
 add(area,'p','두 기간 모두 매출과 영업현금흐름이 양수이고 네 지표가 모두 있는 기업만 포함합니다. 원문과 당시 이용 가능 시점이 미확인된 사후 자료입니다.');
 if(peers.tickers.length)add(area,'p','포함 기업 · '+peers.tickers.join(', '));
 for(const x of peers.excluded){
  add(area,'p',x.ticker+' 제외 · '+x.reasons.map(c=>c.end+' '+labels[c.field]+' '+(c.nonpositive?'분모 0 이하':'미확보 '+c.missing+' / 상충 '+c.conflicting+' / 부호 오류 '+c.invalid)).join(' · '));
 }
 add(area,'p','직전 '+periods[0]+' · 최신 '+periods[1]+' (분기 종료일 기준)');
 const byField=add(area,'details');byField.id='ccMatchedMetrics';
 add(byField,'summary','지표별로 비교 가능한 기업 확인');
 add(byField,'p','각 지표에서 직전과 최신 기간의 기업 구성을 같게 맞췄습니다. 지표끼리는 포함 기업이 다를 수 있어 변화량을 합산하거나 직접 비교하지 마세요. 비율은 해당 기업들의 합산액으로 계산합니다.');
 for(const m of compareCashCapacityMetrics(data)){
  const line=add(byField,'p',labels[m.field]+' · '+m.tickers.length+'개사 ('+(m.tickers.join(', ')||'없음')+') · '+
   (m.change===null?'비교 보류':fmt(m.field,m.previous)+' → '+fmt(m.field,m.latest)+' · 변화 '+fmt(m.field,m.change,true)));
  line.dataset.matchedField=m.field;
 }
 if(!peers.comparison){add(area,'p','공통 기업이 두 곳 미만이어서 비교를 보류합니다.');return;}
 const {previous,latest,changes,divergence}=peers.comparison;

 add(area,'p','금액은 합계이며 비율은 기업 합산액으로 계산합니다.');
 for(const k of CASH_CAPACITY_FIELDS){
  const line=add(area,'p',labels[k]+' · '+fmt(k,previous[k])+' → '+fmt(k,latest[k])+' · 변화 '+fmt(k,changes[k],true));
  line.dataset.peerMetric=k;
 }
 add(area,'p','영업이익 증가와 설비지출 차감 후 현금흐름 감소가 겹친 기업 · '+(divergence.join(', ')||'없음'));
 add(area,'p','투자와 현금흐름을 더 살펴볼 단서입니다. 이 비교만으로 회계 오류나 AI 투자 수익성을 판단할 수 없습니다.');
}
function draw(){root.replaceChildren();if(!data||!consent.checked)return;const r=data.issuers.find(x=>x.ticker===sel.value);if(!r)return;
 drawPeers();
 add(root,'h4',r.ticker+' · 비중첩 4분기 합계 (회계연도 연간 보고 아님)');
 for(const w of r.windows){const a=add(root,'article');a.dataset.cashCapacityWindow=w.lastQuarterEnd;
  add(a,'h4',w.firstQuarterEnd+' ~ '+w.lastQuarterEnd+' 분기 종료일');
  for(const k of CASH_CAPACITY_FIELDS){const c=w.coverage[k],p=add(a,'p',labels[k]+': '+fmt(k,w[k])+(c?' · 일치 '+c.agreed+'/4 · 상충 '+c.conflicting+' · 미확보 '+c.missing+' · 부호 오류 '+c.invalid:''));p.dataset.cashCapacityMetric=k;}
 }
 const d=add(root,'article');d.dataset.cashCapacityChange='true';add(d,'h4','최근 두 기간의 변화 (최신 − 직전)');
 for(const k of CASH_CAPACITY_FIELDS)add(d,'p',labels[k]+': '+fmt(k,r.latestChange[k],true));
 add(root,'p','4개 분기 모두 필요합니다. 영업현금흐름이 0 이하이면 PPE 부담비율, 매출이 0 이하이면 영업이익률을 계산하지 않습니다. PPE 차감액은 정의가 제한된 산술 차이이며 전체 잉여현금흐름이나 AI 투자성과가 아닙니다.');
}
sel.onchange=draw;
file.onchange=async()=>{const f=file.files[0],n=++epoch;root.replaceChildren();data=null;sel.disabled=true;status.textContent='자료 검토 중';if(!f||!consent.checked){reset();return;}try{if(f.size>2*1024*1024)throw Error('자료 크기 오류');const text=await f.text();if(n!==epoch||!consent.checked)return;data=reviewPrivateCashCapacity(globalThis.INVESTLAB_RESEARCH.strictParse(text),{consent:true});selectReady();}catch(e){if(n===epoch){data=null;root.replaceChildren();status.textContent='연결 보류: '+e.message;}}};
function selectReady(){status.textContent=(data.classification==='synthetic'?'합성 검증자료':'기존 보존자료의 미검증 로컬 연구 결과')+' · 자료 마감 '+data.captureCutoffExclusive+' 이전 · 실제 원문/AI 성과 검증 미완료';sel.disabled=false;draw();}

import {BOFA_CLIENT_FLOW,LIPPER_US_EQUITY as fund} from '../market/phase15-use-followup.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {adjacentPeriods} from './observation-status.mjs';
import {trackerAges} from './tracker-model.mjs';

// Reuters rounded its later account of the week ended September 9.
export const roundedFlow=p=>p.date==='2026-09-09'&&p.published==='2026-09-18'&&p.value===-32;
// Match by the week being reported. A single article can cover two weeks,
// and a week can be quoted again in more than one subsequent article.
export function fundReportPair(later,rows=fund.points){
 const valid=p=>validDay(p?.date)&&validDay(p.published)&&p.date<=p.published&&
  Number.isFinite(p.value)&&p.url?.startsWith('https://');
 if(!valid(later))return;
 const matches=rows.filter(p=>p.date===later.date);
 const [first]=matches;
 if(matches.length!==1||!valid(first)||first.published>=later.published||
    first.url===later.url||first.value===later.value)return;
 const precision=roundedFlow(later)||first.basis?.includes('정밀도');
 const difference=Math.abs(Math.round(later.value*100)-Math.round(first.value*100))/100;
 const note=precision?'표시 정밀도 차이 · 차액 산출 보류':
  '같은 주간 보도값 차이 '+difference.toFixed(2)+' 십억 USD · 전주 대비 아님';
 return {first,note,comparisonSource:first.published+' 앞선 보도',comparisonUrl:first.url};
}

// A dated news report does not establish that it was available at that
// day's close. Never overwrite the original or look past a disputed week.
export function fundFlowAt(asOf){
 if(!validDay(asOf))return null;
 const known=r=>validDay(r.date)&&validDay(r.published)&&r.date<=r.published&&r.published<asOf;
 const rows=fund.points.filter(known);
 const [prior,latest]=rows.slice(-2);
 if(!prior||!latest||!adjacentPeriods('주간',prior,latest)||
    Date.parse(asOf)-Date.parse(latest.date)>trackerAges['주간']*86400000||
    ![prior,latest].every(r=>Number.isFinite(r.value)&&r.url))return null;
 const conflicts=[...fund.otherVintages,fund.priorVintage].filter(r=>known(r)&&
  [prior,latest].some(p=>p.date===r.date&&p.value!==r.value));
 const change=conflicts.length?null:Number((latest.value-prior.value).toFixed(2));
 const summary=conflicts.length?['후속 보도 수치 불일치 · 증감 보류',
   ...conflicts.map(r=>{const pair=fundReportPair(r);return pair&&r.date+' 종료 · '+pair.note;})].filter(Boolean).join(' · '):
  '전주 대비 '+(change>0?'+':'')+change.toFixed(2)+' 십억 USD';
 const describe=r=>r.date+' 종료 '+r.value+' ('+r.published+' 보도)';
 return {prior,latest,change,conflicts,observations:rows.length,source:fund.source,kind:fund.kind,
  detail:fund.source+' · 미국 주식형 펀드 순유입 보고(십억 USD) · '+describe(prior)+' → '+
   describe(latest)+' · '+summary+' · 기관 순매매와 구분 · ICI와 합산 및 모델 입력 제외'};
}

// These reports describe fund flows, not ICI ETF issuance. A single
// Reuters article may cite both the current week and a revised prior week.
export function fundFlowFacts(asOf){
 const pair=fundFlowAt(asOf);
 if(!pair)return null;
 const {prior,latest,conflicts,change,source}=pair;
 const reports=[prior,latest,...conflicts];
 if(reports.some(p=>!Number.isFinite(p.value)||!p.url?.startsWith('https://')))return null;
 const amount=p=>(roundedFlow(p)?'약 ':'')+(p.value>0?'+':'')+p.value+' 십억 USD';
 const facts=[prior,latest].map(p=>[p.date+' 종료 주간',amount(p)]);
 for(const p of conflicts)facts.push([p.date+' 주간 후속 보도',amount(p)]);
 facts.push(['전주 대비',change===null?'보도값 불일치 · 보류':(change>0?'+':'')+change.toFixed(2)+' 십억 USD']);
 return {basis:source+' · 미국 주식형 펀드 순유입',kind:'보고 · ETF 순발행 및 기관 순매매와 별도',
  timing:reports.map(p=>p.published).sort().at(-1)+' 보도까지 · 기준일 전 공개분 · ICI와 합산 및 모델 입력 제외',
  facts,links:[...new Set(reports.map(p=>p.url))],
  citations:reports.map((p,i)=>({label:source+' · '+p.date+' 종료 주간 · '+p.published+
   (i<2?' 보도':' 후속 보도')+' · '+amount(p)+
   (i<2?'':' · '+(fundReportPair(p)?.note??'차액 산출 보류')),url:p.url}))};
}

// The reported net is authoritative for the citation. Component arithmetic
// is a separate check at the precision of the quoted billion-dollar amounts.
export function clientBreakdown(sample,key){
 const y=sample.ytd,net=y[key],{stock,etf}=y.breakdown[key];
 if(sample.unit!=='십억 USD'||![stock,etf,net].every(v=>Number.isFinite(v)&&Number(v.toFixed(2))===v))return;
 const hundredths=Math.round(stock*100)+Math.round(etf*100);
 const sum=hundredths/100,delta=(hundredths-Math.round(net*100))/100;
 const note=delta?'세부 합계 '+sum+' · 합계−보고액 '+(delta>0?'+':'')+delta+' '+sample.unit+' · 원인 미확인 · 보고 합계 유지':'세부 합계 일치';
 return {net,stock,etf,sum,delta,note};
}

export function retailClientFacts(asOf){
 const sample=BOFA_CLIENT_FLOW,y=sample.ytd;
 if(![asOf,y.reportDate,y.published].every(validDay)||y.reportDate>y.published||
    y.published>=asOf||!y.source||!y.url?.startsWith('https://'))return null;
 const totals=clientBreakdown(sample,'retail');
 if(!totals)return null;
 const {net,stock,etf,note}=totals;
 const timing=y.reportDate+' 보고서 기준 · '+y.published+' 보도 · '+note;
 return {basis:'BofA 개인 고객 · 연초~'+y.reportDate,kind:sample.kind+' · 시장 전체와 별도'+(totals.delta?' · 세부 합계 불일치':''),
  timing,links:[y.url],citations:[{url:y.url,label:y.source+' · '+timing+' · '+y.basis}],
  facts:[['보고 순액',net+' '+sample.unit],['주식',stock+' '+sample.unit],['ETF',etf+' '+sample.unit]]};
}

// The intervening direction-only report has no amount. Never interpolate it.
function priorClientReport(q,asOf){
 return validDay(asOf)&&validDay(q?.published)&&q.published<asOf&&q.source&&q.url?.startsWith('https://');
}
export function clientWeekComparison(sample,key,asOf){
 const w=sample.weekly;
 if(!['institutional','retail'].includes(key)||sample.unit!=='십억 USD'||
    ![sample,w].every(q=>priorClientReport(q,asOf)&&validDay(q.weekEnding)&&q.periodInferred===true&&
     q.weekEnding<=q.published&&Number.isFinite(q[key]))||
    sample.published>=w.published||sample.url===w.url)return;
 const weeks=(Date.parse(w.weekEnding)-Date.parse(sample.weekEnding))/604800000;
 if(!Number.isInteger(weeks)||weeks<=0)return;
 const delta=Number((w[key]-sample[key]).toFixed(3));
 const note=sample.weekEnding+' 종료 주간(추정) 대비 · '+weeks+'주 간격 · 순매수액 차이 '+delta+' '+sample.unit+
  ' (계산)'+(weeks>1?' · 전주 대비 아님':'');
 return {delta,note,comparisonSource:sample.published+' 보도 · '+sample.source,comparisonUrl:sample.url};
}

export function clientWeekTotal(sample,asOf){
 const y=sample.ytd,t=y?.weeklyTotal;
 if(sample.unit!=='십억 USD'||!priorClientReport(y,asOf)||!validDay(t?.weekEnding)||!validDay(y.reportDate)||
    t.weekEnding>y.reportDate||y.reportDate>y.published||![t.stock,t.etf].every(Number.isFinite))return;
 const sum=Number((t.stock+t.etf).toFixed(3));
 return t.weekEnding+' 종료 주간 · BofA 전체 고객 표본 · 개별주 '+t.stock+' / 주식 ETF '+t.etf+' '+sample.unit+
  ' · 두 항목 합계 '+sum+' '+sample.unit+' (계산) · 고객별 배분 및 누적액 합산 제외';
}

// node scripts/phase25-tracker-audit.mjs <saved-data-dir> --flow-csv
// Secondary references only. Do not combine BofA client samples with ICI estimates.
import {adjacentPeriods} from '../src/phase25/observation-status.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

export const flowColumns=['지표','비교 대상','관측 또는 보고서 기준','발표·보도일','구분','단위','공표 순액','주식','ETF','세부 합계','합계−공표액','대조 결과','공개 시점','출처','링크','직전 관측일','직전 관측 대비 차이(계산)','비교 간격'];

export function flowReview({id,reference:r},asOf,{BOFA_CLIENT_FLOW:sample},gap){
 if(!['institutional_buying','retail_buying'].includes(id))return [];
 const institution=id==='institutional_buying',key=institution?'institutional':'retail';
 const label=institution?'기관':'개인';
 const rows=[];
 const fail=()=>{throw Error(id+' 1.5 수급 자료·단위·공개일 확인 필요')};
 function add(q,basis,date,kind,unit,value,status,parts=['','','',''],prior){
  if(![date,q.published,asOf].every(validDay)||date>q.published||!q.source||!q.url||
     !Number.isFinite(value)||unit!=='십억 USD'||!kind)fail();
  const interval=prior? (adjacentPeriods('주간',prior,{date})?'전주 대비':'직전 관측 대비 · 전주 대비 아님'):'';
  rows.push([id,basis,date,q.published,kind,unit,value,...parts,status,
   q.published>asOf?'전망 기준일 이후 공개':q.published===asOf?'당일 시각 미확인':'기준일 전',q.source,q.url,
   prior?.date??'',prior?Number((value-prior.value).toFixed(3)):'',interval]);
 }
 function comparison(q){
  const found=r.comparisons.filter(c=>c.source===q.source&&c.url===q.url);
  if(found.length!==1||found[0].detail.includes('전망 기준일 이후 공개')!==(q.published>asOf))fail();
  return found[0].detail;
 }
 const y=sample.ytd,{stock,etf}=y.breakdown[key],net=y[key];
 const detail=comparison(y);
 if(![stock,etf,net].every(Number.isFinite)||
    !detail.startsWith(y.reportDate+' 보고서 기준 · '+y.published+' 보도 · '+sample.kind+' · '+label+' 고객 '+
     (net<0?'순매도 ':'순매수 ')+Math.abs(net)+' '+sample.unit)||
    !detail.includes('주식 '+stock+' / ETF '+etf+' '+sample.unit))fail();
 // Compare the published components at their quoted precision, preserving the reported total.
 const sum=Math.round(stock*100)+Math.round(etf*100),delta=sum-Math.round(net*100);
 add(y,'BofA '+label+' 고객 연초 이후 누적',y.reportDate,sample.kind,sample.unit,net,
  delta?'세부 합계 차이 · 원인 미확인 · 보고 합계 유지':'세부 합계 일치',[stock,etf,sum/100,delta/100]);
 const w=sample.weekly;
 for(const q of [sample,w]){
  const text=comparison(q);
  const prior=q===w&&w.published<asOf?{date:sample.weekEnding,value:sample[key]}:undefined;
  if(!q.periodInferred||!text.startsWith(q.weekEnding+' 종료 주간 추정 · '+q.published+' 보도 · '+sample.kind+' · '+label+' 고객 '+
    (q[key]<0?'순매도 ':'순매수 ')+Math.abs(q[key])+' '+sample.unit))fail();
  add(q,'BofA '+label+' 고객 주간',q.weekEnding,sample.kind,sample.unit,q[key],'종료일 추정 · 고객 표본',undefined,prior);
  if(prior&&(!text.includes('순매수액 차이 '+rows.at(-1)[16]+' '+sample.unit+' (계산)')||
     !r.comparisons.some(c=>c.url===w.url&&c.comparisonUrl===sample.url)))fail();
 }
 if(institution){
  if(w.published<asOf&&!comparison(w).includes('전체 고객 표본 '+w.total+' '+sample.unit+' (보고)'))fail();
  if(y.published<asOf){
   const t=y.weeklyTotal;
   if(!detail.includes(t.weekEnding+' 종료 주간 · BofA 전체 고객 표본 · 개별주 '+t.stock+' / 주식 ETF '+t.etf+
    ' '+sample.unit+' · 두 항목 합계 '+Number((t.stock+t.etf).toFixed(3))+' '+sample.unit+' (계산)'))fail();
  }
  const etfs=gap.ICI_DOMESTIC,combined=gap.ICI_COMBINED_DOMESTIC;
  const text=comparison(combined);
  if(!text.startsWith(combined.published+' 발표 · '+combined.kind+' · '+combined.unit+' · ')||
     r.published!==etfs.published||r.source!==etfs.source||r.url!==etfs.url)fail();
  for(const q of [etfs,combined]){
   const both=q===combined;
   const series=q.points.map(p=>p.date+' '+(both?p.value.toFixed(3):p.value));
   if(!series.length||q.points.some((p,i)=>i&&p.date<=q.points[i-1].date))fail();
   if(both){
    if(!text.includes(series.join(' / ')))fail();
   }else{
    const latest=q.points.at(-1);
    if(r.date!==latest.date||r.display!==latest.value+' 십억 USD'||r.kind!=='추정'||
       !r.note.includes(series.slice(0,-1).join(' / ')))fail();
   }
   for(const [i,p] of q.points.entries())add(q,both?'ICI 뮤추얼펀드+ETF':'ICI ETF 순발행',p.date,
    both?q.kind:r.kind,both?q.unit:'십억 USD',p.value,'종료 주간 추정 · ETF 중복 합산 제외',undefined,q.points[i-1]);
  }
 }
 return rows;
}

// --fund-csv keeps reports for the same week together. Only the first report
// is an observation. Later articles may repeat rounded values or revise them.
export const fundColumns=['종료 주간','보도일','판본','구분','단위','순유입','최초 보도일','최초 보도 대비 차이','공개 시점','대조 결과','출처','링크','비고'];
export function fundReview({id,reference},asOf,fund){
 if(id!=='institutional_buying')return [];
 const fail=date=>{throw Error('Lipper 주간 자료 판본·공개일·표시값 확인 필요 '+date)};
 const originals=new Map(),seen=new Set(),rows=[];
 const reports=reference.comparisons.filter(c=>c.source.includes('Lipper'));
 const later=[...fund.otherVintages,fund.priorVintage];
 if(!validDay(asOf)||!fund.points.length||reports.length!==fund.points.length+later.length)fail(asOf);
 for(const p of [...fund.points,...later]){
  const first=originals.get(p.date);
  const key=p.date+'|'+p.published+'|'+p.url;
  if(!validDay(p.date)||!validDay(p.published)||p.date>p.published||!Number.isFinite(p.value)||
     !p.url||seen.has(key)||first&&first.published>=p.published)fail(p.date);
  seen.add(key);
  const label=first?'후속 보도':'보도';
  const approx=first&&p.date==='2026-09-09'?'약 ':'';
  const matching=reports.filter(c=>c.url===p.url&&(
   c.source===fund.source&&c.detail.startsWith(p.date+' 종료 주간 · '+p.published+' '+label+' · '+fund.kind+
    ' · 미국 주식형 펀드 순유입 '+approx+p.value+' 십억 USD · ')||
   !first&&c.source==='LSEG Lipper / Reuters'&&c.detail.includes(' · '+p.value+' USD 십억 · 보고 · '+p.date+
    ' 종료 주간 · 기준일 '+p.date+' · 보도 '+p.published+' · ')));
  if(matching.length!==1||matching[0].detail.includes('전망 기준일 이후 공개')!==(p.published>asOf))fail(p.date);
  if(!first)originals.set(p.date,p);
  const delta=first?Number((p.value-first.value).toFixed(2)):'';
  rows.push([p.date,p.published,first?'후속 보도':'최초 확인',fund.kind+(approx?' · 근삿값':''),'십억 USD',
   p.value,first?.published??p.published,delta,p.published<asOf?'기준일 전':p.published===asOf?'당일 시각 미확인':'기준일 이후',
   first?(delta?'보고값 차이 · 중복 집계 제외':'재인용 · 중복 집계 제외'):'주간 관측',
   matching[0].source,p.url,p.basis??'']);
 }
 if(originals.size!==fund.points.length||fund.points.some((p,i)=>i&&p.date<=fund.points[i-1].date))fail(asOf);
 return rows.sort((a,b)=>a[0].localeCompare(b[0])||a[1].localeCompare(b[1]));
}

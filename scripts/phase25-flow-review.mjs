// node scripts/phase25-tracker-audit.mjs <saved-data-dir> --flow-csv
// Secondary references only. Do not combine BofA client samples with ICI estimates.
import {validDay} from '../src/market/phase15-model.mjs';

export const flowColumns=['지표','비교 대상','관측 또는 보고서 기준','발표·보도일','구분','단위','공표 순액','주식','ETF','세부 합계','합계−공표액','대조 결과','공개 시점','출처','링크'];

export function flowReview({id,reference:r},asOf,{BOFA_CLIENT_FLOW:sample},gap){
 if(!['institutional_buying','retail_buying'].includes(id))return [];
 const institution=id==='institutional_buying',key=institution?'institutional':'retail';
 const label=institution?'기관':'개인';
 const rows=[];
 const fail=()=>{throw Error(id+' 1.5 수급 자료·단위·공개일 확인 필요')};
 function add(q,basis,date,kind,unit,value,status,parts=['','','','']){
  if(![date,q.published,asOf].every(validDay)||date>q.published||!q.source||!q.url||
     !Number.isFinite(value)||unit!=='십억 USD'||!kind)fail();
  rows.push([id,basis,date,q.published,kind,unit,value,...parts,status,
   q.published>asOf?'전망 기준일 이후 공개':'기준일까지 공개',q.source,q.url]);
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
 if(institution){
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
   for(const p of q.points)add(q,both?'ICI 뮤추얼펀드+ETF':'ICI ETF 순발행',p.date,
    both?q.kind:r.kind,both?q.unit:'십억 USD',p.value,'종료 주간 추정 · ETF 중복 합산 제외');
  }
 }
 return rows;
}

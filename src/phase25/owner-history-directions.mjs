import {treasuryCompatible,treasurySource} from './treasury-editions.mjs';
import {usableNdxEstimate} from './ndx-estimate.mjs';
import {NDX_PE_PROVIDER,NDX_PE_ALTERNATIVE} from '../market/phase15-dollarliquidity-ndx-policy.mjs';
import {pendingReason,publicationDay,boardCompatible,matchesWeeklyAverage} from './observation-status.mjs';
import {IRATES_CDX_PROVIDER,IRATES_CDX_SOURCE,IRATES_CDX_ARCHIVE_NOTICE,validIratesCdxRow} from '../market/phase15-irates-cdx-policy.mjs';
import {BTC_NOTICE} from '../market/phase15-coinmetrics-policy.mjs';

// One frozen pair per series. Never search backwards for a favourable change.
// Only the direction and provenance leave the archive adapter.
const fed='Federal Reserve Board',ny='Federal Reserve Bank of New York';
const bls='U.S. Bureau of Labor Statistics',bea='U.S. Bureau of Economic Analysis';
const ecos='ECOS (한국은행, 생산자물가지수)';
const monthly=['10-01','11-01'],week=['12-16','12-23'],quarter=['06-30','09-30'];
const session=['12-24','12-28'],daily=['12-27','12-28'],credit=['12-22','12-23'];
const specs=[
 ['fed_assets',fed,'USD 백만',week,1],
 ['bank_reserves',fed,'USD 백만',week,1],
 ['fed_treasuries',fed,'USD 백만',week,1],
 ['tga',fed,'USD 백만',week,-1],
 ['m2',fed+' H.6','USD 십억',monthly,1],
 ['us2y',treasurySource,'%',session,-1],
 ['sofr',ny,'%',session,-1],
 ['cpi_headline',bls,'%',monthly,-1],['cpi_core',bls,'%',monthly,-1],
 ['ppi_headline',bls,'%',monthly,-1],['ppi_core',bls,'%',monthly,-1],
 ['pce_headline',bea,'%',monthly,-1],['pce_core',bea,'%',monthly,-1],
 ['on_rrp',ny,'USD 백만',session,-1],
 ['srf',ny,'USD 백만',session,-1],
 ['btc','Coin Metrics','USD/BTC',daily,1],
 ['fear_greed','Alternative.me','포인트',daily,1],
 ['nasdaq100_forward_pe',NDX_PE_PROVIDER,'배',['12-26','12-27'],-1],
 ['dram_price',ecos,'지수 (2020=100)',monthly,1],
 ['nand_price',ecos,'지수 (2020=100)',monthly,1],
 ['margin_debt',fed,'USD 백만',quarter,1],
 ...['retail_buying','pension_buying','institutional_buying'].map(id=>[id,fed,'USD 백만·분기(계절조정)',quarter,1]),
 ['cdx_ig',IRATES_CDX_PROVIDER,'bp',credit,-1],['cdx_hy',IRATES_CDX_PROVIDER,'bp',credit,-1]
];

function direction(items,[id,source,unit,dates,polarity]){
 const item=items.get(id);
 if(item?.private!==true||item.modelEligible!==false||item.unit!==unit||!Array.isArray(item.rows))return null;
 const [start,end]=dates.map(d=>'2026-'+d);
 const rows=item.rows.filter(r=>r.date>=start&&r.date<=end);
 if(rows.length!==2||rows[0].date!==start||rows[1].date!==end||rows[1].breakBefore!==false)return null;
 const inflation=source===bls||source===bea;
 if(inflation&&item.valueBasis!=='monthly-index-level')return null;
 if(rows.some(pendingReason)||(rows[0].estimated??item.estimated)!==(rows[1].estimated??item.estimated))return null;
 const publications=rows.map(publicationDay);
 if(rows.some(r=>r.source!==source||!Number.isFinite(r.value))||
    publications.some((d,i)=>d===null||d<rows[i].date||d>'2026-12-28'))return null;
 if(dates===week&&rows.some(r=>!boardCompatible(id,r)||matchesWeeklyAverage(id,r)))return null;
 if(id==='us2y'&&!rows.every(treasuryCompatible))return null;
 if(dates===credit&&rows.some(r=>r.sourceUrl!==IRATES_CDX_SOURCE||r.expiration!==rows[0].expiration||
  !validIratesCdxRow(id,[r.date,String(r.value),r.expiration,r.printCount,r.quoteModel])))return null;
 if(source===NDX_PE_PROVIDER&&!rows.every(r=>usableNdxEstimate(r,'2026-12-28')))return null;
 if(dates===quarter){
  if(!rows.every(r=>r.estimated===true))return null;
 }
 const note=source===NDX_PE_PROVIDER?NDX_PE_ALTERNATIVE:dates===credit?IRATES_CDX_ARCHIVE_NOTICE:id==='btc'?BTC_NOTICE:item.alternativeDefinition;
 const alternative=!!note||dates===quarter||source===ecos;
 const classification=dates===credit?(id==='cdx_ig'?'보고 거래 중앙값':'등가 스프레드 추정'):
  rows.some(r=>r.estimated??item.estimated)?'추정':'보고';
 return {id,sign:Math.sign(rows[1].value-rows[0].value)*polarity,history:{
  start,end,source,unit:inflation?(source===bea?'물가지수 수준 · 계절조정':'물가지수 수준 · 비계절조정'):unit,
  publications:publications.map(d=>d??null),classification,alternative,polarity,
  note:typeof note==='string'?note:null,partial:item.archiveCoverage?.complete===false,
  monthly:dates===monthly
 }};
}

// A recorded effective-date change, never infer a hold from absent decisions.
function policyChange(items){
 const id='fed_target_range',item=items.get(id);
 if(!item?.private||item.modelEligible!==false||item.unit!=='%')return null;
 const dates=['2026-09-17','2026-12-10'];
 const rows=item.rows.filter(r=>r.date>=dates[0]&&r.date<='2026-12-28');
 const publications=rows.map(publicationDay);
 if(rows.length!==2||rows.some((r,i)=>r.date!==dates[i]||r.effectiveDate!==r.date||r.source!==fed||
   !Number.isFinite(r.value?.lower)||!Number.isFinite(r.value?.upper)||r.value.lower>r.value.upper||
   pendingReason(r)||r.estimated||publications[i]===null||publications[i]>'2026-12-28'))return null;
 const change=rows[1].changeBp;
 if(!Number.isFinite(change)||['lower','upper'].some(k=>Math.abs((rows[1].value[k]-rows[0].value[k])*100-change)>1e-6))return null;
 return {id,sign:-Math.sign(change),history:{start:dates[0],end:dates[1],source:fed,unit:'bp',
  publications:publications.map(d=>d??null),classification:'보고',alternative:false,polarity:-1,
  partial:true,note:'효력일 기준 기록된 목표금리 변경폭입니다. 누락된 회의의 동결을 가정하지 않습니다.'}};
}

export function historyDirections(items){
 if(!items)return [];
 return specs.map(spec=>direction(items,spec)).concat(policyChange(items)).filter(Boolean);
}

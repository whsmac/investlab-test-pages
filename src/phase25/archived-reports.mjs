// Public 1.5 metadata only. A review or retrieval date is not a release date.
import {curatedEditions} from '../market/phase15-curated-report-policy.mjs';
import {CURATED_REPORT_RECEIPTS} from '../market/phase15-curated-report-receipts.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {gpuOfferPair} from './chip-references.mjs';

function retainedEdition(id,asOf){
 if(!validDay(asOf))return;
 const [edition]=curatedEditions(id);
 const matches=CURATED_REPORT_RECEIPTS.filter(r=>r.id===id&&r.variant==='primary'&&
  r.series===edition.series&&r.url===edition.url&&r.publishedOn===edition.published&&
  r.count===1&&r.missing===0&&r.first===edition.observation&&r.last===edition.observation);
 if(matches.length!==1)return;
 const checked=matches[0].retrievedOn;
 if(!validDay(checked)||!validDay(edition.observation)||edition.observation>checked||checked>=asOf)return;
 return {...edition,checked};
}

// The 27th and 29th describe the same three offers. Only the later
// article supplies the weekly comparison. Never infer a sale price.
export function earlierGpuOffer(asOf){
 const e=retainedEdition('gpu_price',asOf);
 const {date,value,sku}=gpuOfferPair;
 if(!e||!validDay(e.published)||e.published<date||e.published>e.checked||
    e.observation!==date||e.unit!=='USD/'+sku+' card'||e.series!=='ALITEQ_H100_PCIE_80GB_EBAY_ASK_SAMPLE')return;
 const source=e.provider,url=e.url,kind='호가 추정';
 return {date,source,url,kind,value:sku+' · '+value.toLocaleString('en-US')+' USD/card',
  event:{published:e.published,source,url,timing:'보도일 · 매물 3건 평균'},
  note:'eBay 매물 3건 평균 · 체결가 아님 · 재보도 중복 제외 · 모델 제외',
  archivedComparison:{hold:'이전 주 호가는 후속 보도에서 확인 · 증감 보류'}};
}

export const cftcWeeklyUrl='https://github.com/dadismad/la-gazzetta-di-kyiv/blob/159b922aad128571d0fa65e856cd897ef3ebeb09/data/cftc_financial_tiff.xls';
export const cftcCurrentUrl='https://www.cftc.gov/dea/futures/financial_lf.htm';
export const cftcArchive=Object.freeze({
 date:'2026-12-16',checked:'2026-12-25',
 source:'CFTC TFF · Futures Only · ES 13874A / NQ 209742',
 url:'https://www.cftc.gov/sites/default/files/files/dea/cotarchives/2026/futures/financial_lf121626.htm'
});

export function priorReview(id,asOf){
 if(!validDay(asOf))return;
 if(id==='institutional_buying'&&cftcArchive.checked<asOf)
  return {...cftcArchive,note:'선물 포지션 보고 · 기관 현물 순매수 및 ETF 순발행과 별도'};
 if(id==='btc_etf'){
  const e=retainedEdition(id,asOf);
  if(e&&e.published===null)return {source:e.provider,url:e.url,date:e.observation,checked:e.checked,
   note:'일별 순유입 보고 · 최초 게시일 미확인 · 수치 제외'};
 }
}

export const esUpdatesUrl='https://api.github.com/repos/laubonghaudoi/bubble/git/blobs/a78b7dc56ce1027629892a6e6852f479ce2571c0';
export const tffSampleUrl='https://api.github.com/repos/y0ngha/siglens/git/blobs/fe7713faeee5512bd23a9b00fc6f01d4e2d2f1a8';
export const nqTimingUrl='https://api.github.com/repos/laubonghaudoi/bubble/git/blobs/c9a0782c11cade5a0e229b0c35e28c2e46084b35';

export const cnnReposts=[
 ['whit3rabbit','https://api.github.com/repos/whit3rabbit/fear-greed-data/git/blobs/3aebd0610186d9fcb79e92cf5430a8fdf64958ae'],
 ['hkusastock','https://api.github.com/repos/hkusastock/seed_kings_fng/git/blobs/d2f68a35843ea11f17e174bba57f38d339f0023d'],
 ['edwardchin811227','https://api.github.com/repos/edwardchin811227/cnnfear-and-greed-index/git/blobs/7446c12e92d2fe19c93e6683c7948e59440f64d7']
];

// B320, 1.5 commit 41e89acc. Review metadata only, never market values.
import {trackerSourceGap,trackerSourceGapLabel} from '../market/phase15-tracker-source-gap-register.mjs';

export const reviewedAt='2026-12-29T16:28:02.348Z';
export function sourceGap(id,now=Date.now()){
 if(!(Number(now)>=Date.parse(reviewedAt)))return null;
 const gap=trackerSourceGap(id);
 return gap?{...gap,label:trackerSourceGapLabel(id)}:null;
}

import snapshot from './gap-snapshot.mjs';
const categories={
 'free-exact-unconfirmed':'동일 정의의 무료 원표 미확인',
 'basis-unverified':'원행·산식·비교 기준 미대조',
 'license-limited':'특정 원표의 제품 이용권 제한',
 'paid-detail-observed':'일부 상세표 유료 확인'
};
const conditions={'supplier-nondisclosure':'SK하이닉스 고객별 계약가 비공개 · 유료 여부와 별개','paid-detail':'상세 자료 유료','product-license':'제품 사용 조건 별도 · 비용 미확인','access-failed':'접근 실패 · 유료 여부 미확인'};
export function disposition(now=Date.now()){
 if(!(+now>=Date.parse('2026-12-29T22:19:27.444Z')))return null;
 const latest=+now>=Date.parse(snapshot.preparedAt);
 const items=snapshot.items.map(({required,reason,...r})=>({...r,...(latest?{required,reason}:{}),label:r.unavailable?'확보 불가 확정':categories[r.classification],
  constraints:r.constraints.map(c=>({...c,label:conditions[c.condition]}))}));
 // B690 adds two restrictions to the previous review. Keep earlier
 // as-of views intact, including the separately dated HBM disclosure.
 for(const r of items)r.constraints=r.constraints.filter(c=>{
  if(c.condition==='supplier-nondisclosure')return !!hbmDisclosure(now);
  return latest||!(r.id==='algo_buying'||c.url.endsWith('/RP160412RH'));
 });
 const tracked=items.filter(r=>r.id!=='inventory');
 const counts=new Map();
 for(const r of tracked)counts.set(r.label,(counts.get(r.label)??0)+1);
 const summary=[...counts].map(([label,n])=>label+' '+n+'개');
 if(!tracked.some(r=>r.unavailable))summary.push('확보 불가 확정 0개');
 return {items,checkedOn:snapshot.checkedOn,summary:summary.join(' · ')};
}

// 1.5 B608 (068ff8ee). Call dates do not date a contract or price.
export function hbmDisclosure(now=Date.now()){
 if(!(+now>=Date.parse('2026-12-29T22:28:54.079Z')))return null;
 return [
  {date:'2026-07-29',url:'https://stockanalysis.com/quote/krx/000660/transcripts/653208-q2-2026/',
   text:'2027년 HBM 주요 고객별 계약 조건과 가격 세부는 공개할 수 없다고 답변했습니다.'},
  {date:'2026-10-28',url:'https://stockanalysis.com/quote/krx/000660/transcripts/717350-q3-2026/',
   text:'물량·가격 협상 완료를 밝혔으나 개별 단가는 확인되지 않습니다.'}
 ];
}

// One document supports two definition checks. No values read off the plot.
export function ndxReportScope(now=Date.now()){
 if(!(+now>=Date.parse('2026-12-29T22:37:36Z')))return null;
 return {source:'삼성증권 글로벌 포트폴리오 전략 · 12쪽 · Bloomberg 인용',
  url:'https://www.openreport.kr/openReportDisk/issue/2026/12/14/6733c6ca6c6f60fe966ebaf6ab6d44409fe06a73.pdf#page=12',
  text:'2026-12-14 발표 · 보고 · 나스닥100 선행 P/E 차트의 정확한 관측일과 수치는 미확인입니다. 선행 EPS와 매출·마진 설명에는 2027년 순이익률을 계산할 동일 기준의 순이익과 매출 전망이 없습니다.'};
}

// B618. Only the publication is dated, there is no NDX observation.
export function ndxExclusion(now=Date.now()){
 if(!(+now>=Date.parse('2026-12-29T22:47:12Z')))return null;
 return {source:'Schwab Network · 2026-12-21 보도',
  url:'https://cms.schwabnetwork.com/articles/year-ahead-can-stocks-rise-if-tech-and-earnings-growth-slow',
  text:'나스닥100은 과거 성과만 언급합니다. 2027년 순이익률 전망은 S&P 500 대상이므로 나스닥100 추정에서 제외했습니다.'};
}

export function ndxConstituents(now=Date.now()){
 if(!(+now>=Date.parse('2026-12-29T23:01:12Z')))return null;
 return {source:'Crossd · Nasdaq-100 Forward Earnings · 2026-12-30 KST 확인',
  url:'https://www.crossd.io/earnings/nasdaq100/',
  text:'종목별 EPS·선행 P/E·목표가 보고입니다. 12월 16일 가격과 12월 29일 갱신 실패 표시는 지수의 2027년 순이익률 전망 기준일로 쓰지 않습니다. 해당 전망의 공표일·관측일 미확인.'};
}

// 1.5 B637. The quote screen's timestamp is not a trade or a publication.
export function hbmStackReference(now){
 if(!(+now>=Date.parse('2026-12-29T23:16:44.018Z')))return null;
 return {source:'MemoryIndex · HBM3E 36GB 12-Hi',url:'https://memoryindex.io/hbm3e-price',
  text:'2026-12-29 00:00 UTC 화면 표시 · 스택당 2,102달러 추정 · 기반 보도 2026-09-01. 실제 계약일과 계약단가 미확인. 혼합 평균판매가격 전망 및 실계약 가격에서 제외합니다.'};
}

// B747 records a definition mismatch, not an additional margin estimate.
export function ndxLevelOutlook(now=Date.now()){
 if(!(+now>=Date.parse('2026-12-30T03:18:53Z')))return null;
 return {source:'Agentic Investor · 2026-12-02 발표',
  url:'https://agenticinvestor.co/articles/nasdaq-100-forecast-drivers-and-recent-events',
  text:'2027년 11월 나스닥100 지수 수준 추정입니다. 분기 실적 성장 보고와 EPS·P/E 인용으로는 2027년 연간 순이익률 전망을 확인할 수 없어 제외했습니다.'};
}

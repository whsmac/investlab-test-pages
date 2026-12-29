// B248 read-only definition comparisons; not an observation route.
const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export const CDX_REVIEW=freeze({
 "batch": "B248",
 "checkedOn": "2026-12-29",
 "formalResult": null,
 "accountWrites": 0,
 "notes": [
  {
   "key": "cdx_ig@value_source",
   "asOf": "2026-12-24",
   "publishedAt": "2026-12-28T10:40:00Z",
   "source": "Markit LCH Settlement Price",
   "url": "https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data",
   "instrument": "CDX-NAIGS47V1-5Y",
   "series": 47,
   "version": 1,
   "maturity": "2031-12-20",
   "fixedRate": 100,
   "indexFactor": 1,
   "rawPrice": 1.019349,
   "unit": "원표 청산가격",
   "kind": "보고",
   "status": "separate-settlement-reference",
   "note": "표 상단 COB 12/28 문구와 별개로 개별 행 Valuation Date 12/24. 지수 spread 또는 장마감 호가로 환산하지 않음. HY V1 1.059721은 기존 B206 근거 재사용."
  },
  {
   "key": "cdx_ig@value_source",
   "asOf": "2026-12-24",
   "publishedOn": "2026-12-28",
   "source": "Libella Morning Markets",
   "url": "https://libella-group.com/morning/2026-12-28/",
   "value": 56.1,
   "unit": "bp",
   "kind": "공개 거래 집계 보고",
   "status": "same-rounded-crosscheck-not-new-observation",
   "note": "DTCC 공개 거래 명목금액 가중 중앙값, 딜러 지수 호가 아님. 기존 irates 12/24 보고 56.1bp와 같은 표시; 가중 산식 차이 가능. 신규 관측으로 세지 않음."
  },
  {
   "key": "cdx_ig@value_source",
   "asOf": "2026-12-28",
   "publishedOn": null,
   "source": "Reverse Carry Trade Monitor (검색 색인)",
   "url": "https://reversecarrytrademonitor.com/",
   "value": 56.11,
   "unit": "bp (검색 표시)",
   "prints": 96,
   "maturity": "2031-12-20",
   "kind": "제3자 거래 중앙값 후보",
   "status": "indexed-not-live-verified",
   "note": "검색판은 DTCC CFTC 거래 기반 12/28 표시, 직접 본문 열람은 Loading. 원행·series/version·확정 시각 미확인. 관측 등록하지 않음."
  },
  {
   "key": "cdx_hy@value_source",
   "asOf": "2026-12-28",
   "publishedOn": null,
   "source": "Reverse Carry Trade Monitor (검색 색인)",
   "url": "https://reversecarrytrademonitor.com/",
   "value": 105.96,
   "unit": "bp로 표시되나 정의 검증 실패",
   "prints": 100,
   "maturity": "2031-12-20",
   "kind": "제3자 거래 중앙값 후보",
   "status": "unit-discrepancy-not-usable",
   "note": "기존 irates HY 12/24 가격 105.98pt, 등가 spread 약 346bp와 형식 대조 시 검색판 105.96bp는 가격/스프레드 혼동 가능. 가격이라고 확정하거나 bp 관측으로 저장하지 않음. 직접 본문 Loading."
  },
  {
   "key": "cdx_ig@value_source",
   "asOf": "2026-12-28",
   "publishedOn": "2026-12-28",
   "source": "Read Achilles",
   "url": "https://achillesdesk.com/capital-markets/2026-12-28/",
   "value": 54.2,
   "unit": "bp",
   "kind": "제3자 보도",
   "status": "different-series-excluded",
   "note": "CDX NA IG S43 5Y라고 명시, 현재 S47와 다른 만기/series. 12/29 재게시 같은 값이며 원표 검증 없음. 함께 기재한 OAS FRED 코드도 대상 불일치. 신규 관측으로 등록하지 않음."
  }
 ],
 "availability": {
  "source": "S&P DJI",
  "url": "https://www.spglobal.com/spdji/en/landing/topic/cdx-tradable-cds-indices/",
  "status": "official-same-version-close-not-found-paid-unconfirmed",
  "reason": "공식 안내는 일별 가격 무료 제공을 설명하나 조사된 공개 페이지는 실제 동일 시리즈 장마감값/원표 링크를 제공하지 않음. 수익률 지수와 CDS 호가 구별. HY 47-V2 및 IG 47-V1 최신 동일 트래커 시각 가격 미확보. 유료 필수라고 단정하지 않음."
 }
});
export function cdxSourceEvidence(id){
 if(!['cdx_ig','cdx_hy'].includes(id))return [];
 const items=CDX_REVIEW.notes.filter(n=>n.key===id+'@value_source').map(n=>({
  title:n.source,detail:['기준 '+n.asOf,'공표 '+(n.publishedAt??n.publishedOn??'미확인'),n.kind,n.rawPrice!==undefined?'청산가격 '+n.rawPrice:n.value+' '+n.unit,n.instrument,n.note].filter(Boolean).join(' · '),source:n.source,url:n.url
 }));
 return [...items,{title:'동일 지수 공식 호가 확보 상태',detail:CDX_REVIEW.availability.reason,source:CDX_REVIEW.availability.source,url:CDX_REVIEW.availability.url}];
}

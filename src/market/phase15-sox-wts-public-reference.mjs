// Public secondary reporting: preserve inequalities and temporal precision.
// This is not a tracker daily series, licensed consensus feed or promotion.
export const WTS_SOX_REPORT=Object.freeze({
 url:'https://chipdispatch.com/articles/chip-stocks-face-export-bill-pressure-as-sox-valuation-falls-below-12x',
 source:'World Trade Securities (WTS) 추정 · Chip Dispatch 보도',
 publishedOn:'2026-12-28',kind:'보고/추정',unit:'배',
 rows:Object.freeze([
  Object.freeze({asOf:'2026-06',precision:'month',comparison:'approximate',value:27,display:'약 27배',basis:'6월 고점 문맥; 정확 일자 미확인'}),
  Object.freeze({asOf:'2026-12-04',precision:'day',comparison:'strictly-below',value:12,display:'12배 미만',basis:'12/4까지의 비교 구간; 평가 시각 미확인'})
 ]),
 stored:false,formalOutcome:null
});
export function wtsSoxEvidence(id){
 if(id!=='sox_forward_pe')return [];
 const r=WTS_SOX_REPORT;
 return r.rows.map(x=>({title:'SOX 선행 P/E 별도 공개 참고 · '+r.kind,
  detail:[x.display,'기준 '+x.asOf,x.basis,'보도 '+r.publishedOn,'WTS 산정 기간·집계 방식 및 트래커 동일성 미확인; 당일값·정확 단일 배수 아님'].join(' · '),
  source:r.source,url:r.url}));
}

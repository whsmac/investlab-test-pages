import {NDX_SIBLIS_REFERENCE as siblis} from '../market/phase15-public-gap-followup.mjs';
// Existing 1.5 B567 review, commit 7c15b94a. Month-only observations retain their precision.
const reviewedAt="2026-12-29T21:17:51.847Z";
const records=[
  {
    "id": "nasdaq100_forward_pe",
    "source": "Nasdaq Index Research",
    "sourceUrl": "https://www.nasdaq.com/articles/global-indexes/beyond-the-headlines-of-20-percent-drawdown",
    "asOf": "2026-11-20",
    "kind": "보고/추정",
    "value": 16.75,
    "published": "2026-11-26"
  },
  {
    "id": "nasdaq100_forward_pe",
    "source": "Siblis Research",
    "sourceUrl": siblis.url,
    "asOf": siblis.month,
    "kind": "보고/추정",
    "value": siblis.value,
    "published": null
  },
  {
    "id": "nasdaq100_forward_pe",
    "source": "Boyce & Associates",
    "sourceUrl": "https://www.boycewealth.com/thought-leadership/the-nasdaq-100-s-p-e-fell-to-17-3x-charts-and-chat-nov-29-2026",
    "asOf": "2026-10-06",
    "kind": "보고/추정",
    "value": 21.9,
    "published": "2026-12-02"
  },
  {
    "id": "nasdaq100_forward_pe",
    "source": "Boyce & Associates",
    "sourceUrl": "https://www.boycewealth.com/thought-leadership/the-nasdaq-100-s-p-e-fell-to-17-3x-charts-and-chat-nov-29-2026",
    "asOf": "2026-11",
    "kind": "보고/추정",
    "value": 17.3,
    "published": "2026-12-02"
  },
  {
    "id": "sp500_forward_pe",
    "source": "Boyce & Associates",
    "sourceUrl": "https://www.boycewealth.com/thought-leadership/the-nasdaq-100-s-p-e-fell-to-17-3x-charts-and-chat-nov-29-2026",
    "asOf": "2026-11",
    "kind": "보고/추정",
    "value": 17.1,
    "published": "2026-12-02"
  }
];

export const spxBoyce=Object.freeze(records.find(r=>r.id==='sp500_forward_pe'));

export function valuationHistory(now){
 if(!(+now>=Date.parse(reviewedAt)))return null;
 const [,,oct,ndx,spx]=records;
 if(oct.sourceUrl!==ndx.sourceUrl||ndx.sourceUrl!==spx.sourceUrl||ndx.asOf!==spx.asOf)return null;
 return {rows:records.map(r=>({
  url:r.sourceUrl,source:r.source,text:(r.id==='nasdaq100_forward_pe'?'나스닥100':'S&P 500')+
   ' · '+r.asOf+(r.asOf.length===7?' 월간(정확한 날짜 미확인)':' 기준')+' · '+r.value+'배 · '+r.kind+
   ' · '+(r.published?r.published+' 발표':'발표일 미확인')
 })),change:ndx.value-oct.value,premium:ndx.value-spx.value};
}

// Only the residual NDX slot changes. SPX already belongs to the personal
// comparison. No extra vote for the reference used in the relative spread.
export function valuationAlternatives(study,now){
 const history=valuationHistory(now);
 if(!history)return [];
 return [{name:'10월 대비 배수 하락을 부담 완화로 가정',sign:-Math.sign(history.change)},
  {name:'S&P 500 대비 높은 배수를 부담으로 가정',sign:-Math.sign(history.premium)}].map(({name,sign})=>({
   name,indices:study.indices.map(({symbol,horizons})=>({symbol,horizons:horizons.map(h=>{
    const neutral=h.sets[0].mean-(sign*h.dir<0?h.dir*h.pe:0);
    return {session:h.session,neutral,adverse:neutral-h.dir*h.policy};
   })}))
  }));
}

// 1.5 B573 (7e595db6). These are distinct editions, not a time series.
const additional=[
  {
    "url": "https://www.xxquant.com/en/institution/institutional-research/0d21a6ebf65baa9cdc65d028b0ca1141",
    "text": "2026-11-27 기준 · 보고/추정 · SOX · Bernstein 11/30 보고서의 Hilo Research 공개 요약 · 약 15배. 원문 및 트래커 산식 미대조."
  },
  {
    "url": "https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826.pdf",
    "text": "기준일 미확인 · 보고/추정 · S&P 500 · FactSet Earnings Insight 12/18 발표 · NTM 16.9배. 독립 가격 기준일 미확인."
  },
  {
    "url": "https://www.pnc.com/insights/corporate-institutional/gain-market-insight/markets-in-focus-december-2026.html",
    "text": "2026-11-30 기준 · 보고/추정 · S&P 500 · PNC 12월판의 FactSet 인용 · NTM 17.41배. 공개 검색표로 확인했으며 원문 접근과 정확한 발표일은 미확인."
  },
  {
    "url": "https://chartinmotion.com/markets/sp-500-pe/",
    "text": "2026-12-28 기준 · 정의 참고 · S&P 500 · Chart in Motion의 유동주식 가중 자체 산식. 이용 조건과 산식 차이로 수치 제외."
  }
];
export function valuationReferences(now){
 return +now>=Date.parse('2026-12-29T21:25:37.731Z')?additional:[];
}

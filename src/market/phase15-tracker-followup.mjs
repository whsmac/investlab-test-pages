// Diagnostic overlay on existing 47 IDs. A proxy report is not tracker-source evidence.
import {Z1_FLOWS} from './phase15-z1-flow-policy.mjs';
import {Z1_MARGIN_ALTERNATIVE} from './phase15-z1-margin-policy.mjs';
import {BOK_MEMORY_ALTERNATIVE} from './phase15-bok-memory-policy.mjs';
import {FINRA_REFERENCE} from './phase15-finra-reference.mjs';
const source={
 margin_debt:{alternative:Z1_MARGIN_ALTERNATIVE,followup:'FINRA 월말 차변잔고',source:FINRA_REFERENCE.url,referenceMonth:FINRA_REFERENCE.rows[0][0],archiveCheckedOn:FINRA_REFERENCE.checkedOn,route:'finra'},
 retail_buying:{alternative:Z1_FLOWS.retail_buying.alternative,followup:'동일 시장·대상·기간의 개인 순매수 추정',source:'https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html',reason:'누적 및 주간 보도는 일별 트래커 행과 다름'},
 pension_buying:{alternative:Z1_FLOWS.pension_buying.alternative,followup:'동일 기간 연기금 매수 추정 또는 실적',source:'https://www.tokenpost.com/news/investing/78680',reason:'전망 32/63bn의 판본·기간이 다르며 실제 매수 아님'},
 institutional_buying:{alternative:Z1_FLOWS.institutional_buying.alternative,followup:'기관 현물 순매수 동일 모집단·기간',source:'https://www.moneycontrol.com/news/business/markets/jpmorgan-strategists-see-140-billion-stock-buying-into-year-end-14106200.html',reason:'글로벌 복합 리밸런싱 예상 및 펀드 유입은 대체 불가'},
 dram_price:{alternative:BOK_MEMORY_ALTERNATIVE.dram_price,followup:'동일 DRAM 규격·거래 방식의 달러 가격',source:'https://www.dramexchange.com/',archiveCheckedOn:'2026-12-29',referenceSession:'2026-12-29T18:10:00+08:00',reason:'제품별 현물 호가 확보; 트래커 동일 규격·판본 미대조'},
 nand_price:{alternative:BOK_MEMORY_ALTERNATIVE.nand_price,followup:'동일 NAND 규격·거래 방식의 달러 가격',source:'https://www.dramexchange.com/',archiveCheckedOn:'2026-12-29',referenceSession:'2026-12-21T14:40:00+08:00',reason:'칩/wafer 현물 별도 확보; 12/29 신규 게시판 아님, 동일 트래커 원행 미대조'}
};
export function trackerDefinitionFollowups(items){
 return items.filter(e=>Object.hasOwn(source,e.id)).map(e=>({id:e.id,existingOutcome:e.outcome,
  ...source[e.id],status:'tracker-definition-unverified'}));
}

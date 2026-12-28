// Verified batch metadata from B134/B135 only. No private observation values.
// Do not promote this to actual browser evidence or a formal acceptance decision.
import {DAILY_REPORT_RECEIPTS} from '../src/market/phase15-daily-report-facts.mjs';
import {VIX_OFFLINE_FILE_CHECK} from '../src/market/phase15-vix-policy.mjs';
const receipt=DAILY_REPORT_RECEIPTS.find(r=>r.key==='phase15_daily_report_facts_20261228_82e46af8a6f1ebf1');
if(!receipt||receipt.count!==17)throw Error('B134 실제 보관 영수증 불일치');
const contracts={
 'dram@2026-Q1': ['estimate-or-bound',2,'초기 단측 / 수정 근사 전망'],
 'dram@2026-Q2': ['reported-range',1,'분기 종료 평균가격 범위 보도'],
 'dram@2026-Q3': ['forecast-range',1,'서버 DRAM 발표 전망'],
 'dram@2026-Q4': ['forecast-range',1,'일반 DRAM 발표 전망'],
 'dram@2027-Q1': ['direction',1,'일반 DRAM 방향 전망'],
 'ssd_nand@2026-Q1': ['forecast-range',1,'기업용 SSD 수정 전망'],
 'ssd_nand@2026-Q2': ['forecast-range',1,'NAND 전체 발표 전망'],
 'ssd_nand@2026-Q3': ['forecast-range',1,'NAND 전체 발표 전망'],
 'ssd_nand@2026-Q4': ['forecast-range',2,'NAND 전체 초기 / 수정 전망'],
 'ssd_nand@2027-Q1': ['forecast-range',1,'NAND 전체 하락 전망'],
 'ssd_nand@2027-Q2': ['direction',1,'NAND 전체 방향 전망']
};
const extras={
 sp500_forward_pe:'LSEG 선행 P/E 독립 보도 · 원천 기준일 미확인',
 sp500_growth_margin:'CY2027 LSEG 이익 성장 전망 독립 보도 · 원천 기준일 미확인',
 dram_price:'DDR5 16Gb(2Gx8) 4800/5600 현물 독립 보도 · 12/24 기준',
 nand_price:'NAND 512Gb TLC wafer 현물 독립 보도 · 12/14 기준'
};
const evidence=Object.freeze({batch:'B134',receiptKey:receipt.key,collectedAt:receipt.collectedAt,readback:'기존 개인 보관 문서 1/1 exact; 17/17 보도 사실',scope:'개별 보도·추정/전망만 · 원표/정기 수집/사용자 실환경/정식 수용 아님'});
const local=Object.freeze({batch:'B135',status:'장치 파일 그래프 개발 및 합성 시험 완료 · 사용자 실제 선택/화면 미검증',offlineProof:{...VIX_OFFLINE_FILE_CHECK},requires:'실환경 시 기존 VIX_History.csv + VIXCLS.csv를 같은 장치에서 선택하여 6기간·해제 확인',scope:'온라인 수집/장기 그래프 완료 수와 별도'});
export function contractFollowup(key){
 const entry=contracts[key];if(!Object.hasOwn(contracts,key))return null;
 return {...evidence,kind:entry[0],recordCount:entry[1],description:entry[2],exactRangeConnected:false};
}
export function indicatorFollowup(id){
 if(id==='vix')return {...local,offlineProof:{...local.offlineProof}};
 if(Object.hasOwn(extras,id))return {...evidence,recordCount:1,description:extras[id],exactHistoryConnected:false};
 return null;
}
export function independentFollowupSummary(){
 const rows=Object.values(contracts),calc=kind=>rows.filter(r=>r[0]===kind).length,range=calc('reported-range')+calc('forecast-range'),contractFacts=rows.reduce((n,r)=>n+r[1],0),indicatorFacts=Object.keys(extras).length;
 if(rows.length!==11||contractFacts+indicatorFacts!==receipt.count||range!==8)throw Error('B134 참고 기록 분류 불일치');
 return {privateFacts:receipt.count,contractFacts,indicatorFacts,contractCells:rows.length,reportRanges:range,reportedRanges:calc('reported-range'),forecastRanges:calc('forecast-range'),numericCells:range+calc('estimate-or-bound'),directionCells:calc('direction'),vixLocalViewerBuilt:true,vixActualLocalViewerVerified:false,contractExactRanges:0};
}

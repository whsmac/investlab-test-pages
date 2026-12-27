import {VIX_HOLD_REASON} from './phase15-vix-policy.mjs';
import {h41Due} from './phase15-h41-calendar.mjs';
import {BOK_MEMORY_GROUP,BOK_MEMORY_SERIES,BOK_MEMORY_ALTERNATIVE} from './phase15-bok-memory-policy.mjs';
import {Z1_FLOWS} from './phase15-z1-flow-policy.mjs';
import {Z1_MARGIN_GROUP,Z1_MARGIN_SERIES,Z1_MARGIN_ALTERNATIVE} from './phase15-z1-margin-policy.mjs';
import {NDX_PE_GROUP,NDX_PE_SERIES,NDX_PE_ALTERNATIVE} from './phase15-dollarliquidity-ndx-policy.mjs';
import {BTC_GROUP,BTC_SERIES,BTC_ALTERNATIVE} from './phase15-coinmetrics-policy.mjs';
import {REPO_GROUP,REPO_SERIES,REPO_ALTERNATIVE} from './phase15-nyfed-repo-policy.mjs';
import {SOFR_SERIES} from './phase15-nyfed-sofr-policy.mjs';
import {holdSourceReview} from './phase15-hold-source-review.mjs';
// Hansuk 2026-12-27 recurring collection approval, constrained by rights and single source routes.
export const RECURRING_APPROVAL='HANSUK_PHASE15_TRACKER_RECURRING_20261227';
export const OFFICIAL_RECURRING=Object.freeze({
 fed_assets:{group:'h41',series:{primary:'H41/H41/RESPPMA_N.WW'},cadence:'주간'},
 fed_treasuries:{group:'h41',series:{primary:'H41/H41/RESPPALGUO_N.WW'},cadence:'주간'},
 bank_reserves:{group:'h41',series:{primary:'H41/H41/RESH4R_N.WW'},cadence:'주간'},
 tga:{group:'h41',series:{primary:'H41/H41/RESPPLLDT_N.WW'},cadence:'주간'},
 fed_target_range:{group:'fomc',series:{primary:'FOMC_TARGET_RANGE'},cadence:'실제 변경 효력일'},
 us2y:{group:'treasury',series:{primary:'TREASURY_NOMINAL'},cadence:'공식 거래일'},
 cpi_headline:{group:'cpi',series:{NSA:'CUUR0000SA0',SA:'CUSR0000SA0'},cadence:'실제 월간 발표'},
 cpi_core:{group:'cpi',series:{NSA:'CUUR0000SA0L1E',SA:'CUSR0000SA0L1E'},cadence:'실제 월간 발표'},
 ppi_headline:{group:'ppi',series:{NSA:'WPUFD4',SA:'WPSFD4'},cadence:'실제 월간 발표'},
 ppi_core:{group:'ppi',series:{NSA:'WPUFD49104',SA:'WPSFD49104'},cadence:'실제 월간 발표',alternative:'BLS FD49104 식품·에너지 제외 (트래커 정의 일치 미확인)',bootstrap:true},
 pce_headline:{group:'pce',series:{SA:'DPCERG'},cadence:'실제 월간 발표'},
 fear_greed:{group:'crypto-fng',series:{primary:'ALTERNATIVE_ME_BITCOIN_FNG'},cadence:'일간 (UTC 원천 날짜)',alternative:'Alternative.me 비트코인 심리지수 (트래커 공급자 일치 미확인)',bootstrap:true},
 pce_core:{group:'pce',series:{SA:'DPCCRG'},cadence:'실제 월간 발표'},
 on_rrp:{group:REPO_GROUP,series:{primary:REPO_SERIES.on_rrp},cadence:'뉴욕연준 확정 운용 결과 발표일',alternative:REPO_ALTERNATIVE.on_rrp,bootstrap:true},
 srf:{group:REPO_GROUP,series:{primary:REPO_SERIES.srf},cadence:'뉴욕연준 확정 운용 결과 발표일',alternative:REPO_ALTERNATIVE.srf,bootstrap:true},
 btc:{group:BTC_GROUP,series:{primary:BTC_SERIES},cadence:'일간 UTC 완료 관측',alternative:BTC_ALTERNATIVE,bootstrap:true},
 nasdaq100_forward_pe:{group:NDX_PE_GROUP,series:{primary:NDX_PE_SERIES},cadence:'일간 실제 API 공표 관측일',alternative:NDX_PE_ALTERNATIVE,bootstrap:true},
 dram_price:{group:BOK_MEMORY_GROUP,series:{primary:BOK_MEMORY_SERIES.dram_price},cadence:'한국은행 실제 월간 발표',alternative:BOK_MEMORY_ALTERNATIVE.dram_price,bootstrap:true},
 nand_price:{group:BOK_MEMORY_GROUP,series:{primary:BOK_MEMORY_SERIES.nand_price},cadence:'한국은행 실제 월간 발표',alternative:BOK_MEMORY_ALTERNATIVE.nand_price,bootstrap:true},
 ...Object.fromEntries(Object.entries(Z1_FLOWS).map(([id,s])=>[id,{group:Z1_MARGIN_GROUP,series:{primary:s.series},cadence:'실제 분기 발표',alternative:s.alternative,bootstrap:true}])),
 margin_debt:{group:Z1_MARGIN_GROUP,series:{primary:Z1_MARGIN_SERIES},cadence:'실제 분기 발표',alternative:Z1_MARGIN_ALTERNATIVE,bootstrap:true},
 sofr:{group:'nyfed-sofr',series:{primary:SOFR_SERIES},cadence:'뉴욕연준 실제 공표 영업일',bootstrap:true}
});
const reuse={sp500:'market-indices',nasdaq100:'market-indices',us10y:'market-trends',wti:'market-trends',usdkrw:'portfolio-fx',gold:'market-trends',m2:'existing-board-h6'};
const reasons={
 on_rrp:'NY Fed 일반 자동 접근/개인 저장 허용 확인 · 실제 ON RRP 잔액/운용 낙찰액 트래커 정의 일치 확인 대기',
 srf:'NY Fed 일반 자동 접근/개인 저장 허용 확인 · SRF 실제 사용액/동일일 복수 운용 합산·시험 배제 정의 확인 대기',
 sofr:'NY Fed 일별 SOFR 정의 확인 · reference-rate 고지·DTCC 라이선스 기반 데이터 면책/면책보상 특수조건 개인 사용 범위 확인 대기',
 hy_spread:'ICE/FRED 자동수집·DB 저장 권리 미해결',
 margin_debt:'FINRA 자동수집·DB 저장 권리 미해결',
 vix:VIX_HOLD_REASON,
 vxn:'Cboe 개인 비상업 오프라인 한정 · 웹 자동 수집/DB 저장 금지',
 institutional_buying:'트래커 현물 매수 추정 정의·원천 권리 미확인 · CFTC TFF 기존 별도 경로 대체 금지',
 cdx_ig:'CDX 투자등급 계약 지수 이용권 미확인',cdx_hy:'CDX 하이일드 계약 지수 이용권 미확인',
};
export function collectionPlan(id){
 if(Object.hasOwn(OFFICIAL_RECURRING,id)){const x=OFFICIAL_RECURRING[id];return {state:'recurring',route:x.group,cadence:x.cadence,reason:(x.alternative?'공식 대안 · '+x.alternative+' · ':'')+'공식 발표 확인 후 기존 보관본과 대조하고 신규/정정판만 개인 저장'};}
 if(Object.hasOwn(reuse,id))return {state:'reuse',route:reuse[id],reason:'기존 수집/저장 경로만 재사용 · 새 수집기 금지'};
 return {state:'hold',route:null,reason:holdSourceReview(id)?.reason||reasons[id]||'정확한 트래커 원천·정의·공표주기·개인 자동 저장 이용권 확인 대기'};
}
export function assertRecurringRoute(id,route){
 const p=collectionPlan(id);if(p.state!=='recurring'||p.route!==route)throw Error('수집 불가: 기존 경로 재사용 또는 원천/권리 보류');return p;
}
// Metadata-only due hints, not publication evidence. Use provider calendar/current publication.
// H.4.1 uses a verified calendar month and exact ET release time; publication still requires the dated official report.
export function dueGroups({now,blsCpiDates=[],blsPpiDates=[],beaPceDates=[],sofrPublicationDates=[],repoPublicationDates=[],btcPublicationDates=[],ndxPePublicationDates=[],z1PublicationDates=[],bokMemoryPublicationDates=[],lastSeen={},actualFomcNew=false}){
 const et=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',weekday:'short'}).formatToParts(new Date(now));
 const p=Object.fromEntries(et.map(x=>[x.type,x.value])),date=p.year+'-'+p.month+'-'+p.day,w=p.weekday;
 const dates=(list)=>list.filter(x=>typeof x==='string'&&x<=date).sort().at(-1);
 const due=[];
 if(['Mon','Tue','Wed','Thu','Fri'].includes(w)&&lastSeen.treasury!==date)due.push('treasury');
 if(h41Due(now,lastSeen.h41))due.push('h41');
 for(const [g,list] of [['cpi',blsCpiDates],['ppi',blsPpiDates],['pce',beaPceDates],[Z1_MARGIN_GROUP,z1PublicationDates]]){const d=dates(list);if(d&&(!lastSeen[g]||d>lastSeen[g]))due.push(g);}
 const kstDate=new Date(new Date(now).getTime()+9*3600000).toISOString().slice(0,10),bokDay=bokMemoryPublicationDates.filter(x=>typeof x==='string'&&x<=kstDate).sort().at(-1);if(bokDay&&(!lastSeen[BOK_MEMORY_GROUP]||bokDay>lastSeen[BOK_MEMORY_GROUP]))due.push(BOK_MEMORY_GROUP);
 if(actualFomcNew)due.push('fomc');
 const sofrDay=dates(sofrPublicationDates);if(sofrDay&&(!lastSeen['nyfed-sofr']||sofrDay>lastSeen['nyfed-sofr']))due.push('nyfed-sofr');
 const repoDay=dates(repoPublicationDates);if(repoDay&&(!lastSeen[REPO_GROUP]||repoDay>lastSeen[REPO_GROUP]))due.push(REPO_GROUP);
 const btcDay=btcPublicationDates.filter(x=>typeof x==='string'&&x<new Date(now).toISOString().slice(0,10)).sort().at(-1);if(btcDay&&(!lastSeen[BTC_GROUP]||btcDay>lastSeen[BTC_GROUP]))due.push(BTC_GROUP);
 const utcDate=new Date(now).toISOString().slice(0,10);const ndxDay=ndxPePublicationDates.filter(x=>typeof x==='string'&&x<=utcDate).sort().at(-1);if(ndxDay&&(!lastSeen[NDX_PE_GROUP]||ndxDay>lastSeen[NDX_PE_GROUP]))due.push(NDX_PE_GROUP);if(lastSeen['crypto-fng']!==utcDate)due.push('crypto-fng');
 return due;
}

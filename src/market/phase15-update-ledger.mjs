// Read-only status projection. A read can succeed without a proven collection success.
import {INDICATORS,SECTIONS} from './phase15-registry.mjs';
import {officialHold} from './phase15-collection-policy.mjs';
import {collectionState} from './phase15-snapshots.mjs';
import {validDay} from './phase15-model.mjs';

const utc=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(s)&&validDay(s.slice(0,10))&&Number(s.slice(11,13))<24&&Number(s.slice(14,16))<60&&Number(s.slice(17,19))<60&&Number.isFinite(Date.parse(s));
const label=s=>typeof s==='string'&&s.trim()?s:null;
const noEvent='수집 기록 미확인';
const statusNames={success:'수집 성공',failed:'수집 실패',delayed:'수집 지연'};
const offline=id=>id==='vix'||id==='vxn';
function statusFor(def,item,{events,routes,knownAt}){
 const hold=officialHold(def.id),base={id:def.id,label:def.label,category:'indicator',readStatus:item?.status||'미연결',detail:item?.detail||'자료 확인 대기',asOf:validDay(item?.lastAsOf)?item.lastAsOf:null,version:label(item?.version),collectedAt:utc(item?.collectedAt)&&Date.parse(item.collectedAt)<=Date.parse(knownAt)?item.collectedAt:null,hold,collectionStatus:noEvent,lastSuccessAt:null,lastEventAt:null,reasonCode:null};
 if(offline(def.id))return {...base,readStatus:'보류',detail:'개인·비상업·오프라인 연구 한정',asOf:null,version:null,collectedAt:null,collectionStatus:'온라인 수집 제외'};
 const route=routes.get(def.id);
 if(!route)return base;
 const rows=events.filter(r=>r?.itemId===def.id&&r.route===route&&utc(r.at)&&Date.parse(r.at)<=Date.parse(knownAt)&&Object.hasOwn(statusNames,r.status));
 // Resolve same-timestamp conflicting statuses explicitly, never guess success from insertion order.
 const grouped=new Map();
 for(const row of rows){const t=Date.parse(row.at),prior=grouped.get(t);if(prior&&(prior.status!==row.status||prior.reasonCode!==row.reasonCode))return {...base,collectionStatus:'수집 기록 충돌'};grouped.set(t,row);}
 const view=collectionState([...grouped.values()],def.id,knownAt);
 if(!view.latest)return base;
 return {...base,collectionStatus:statusNames[view.latest.status],lastSuccessAt:view.lastSuccessAt,lastEventAt:view.latest.at,reasonCode:view.latest.reasonCode||null};
}
const sectionDefaults=Object.freeze({
 market_summary:['부분 구현','기존 종가 요약의 공통 관측일 확인 대기'],
 fed_briefing:['보류','원문·출처·판본 확인 대기'],
 heatmap_spy:['보류','실제 구성 비중·가격·이용조건 대기'],
 heatmap_qqq:['보류','실제 구성 비중·가격·이용조건 대기'],
 heatmap_dia:['보류','실제 구성 비중·가격·이용조건 대기'],
 heatmap_soxx:['보류','실제 구성 비중·가격·이용조건 대기'],
 watchlist:['부분 구현','본인 인증 후 현재 탭 임시 편집 · 서버 저장/복원 및 소유권 검증 대기'],
 contracts_table:['부분 구현','분기 표 구조, 실제 계약가격 원표 대기'],
 contracts_band:['부분 구현','밴드 그래프 구조, 실제 계약가격 원표 대기'],
 inventory:['보류','재고 원문·추정·판본 대기'],
 glossary:['보류','14개 용어 원문·판본 대기'],
 update_status:['부분 구현','전체 항목 읽기 상태 표시; 실제 수집 이력 연결 대기']
});
export function projectUpdateLedger(items,{briefing=null,events=[],routes=new Map(),knownAt=new Date().toISOString()}={}){
 if(!utc(knownAt)||!(routes instanceof Map)||!Array.isArray(events))throw Error('상태 조회 기준 오류');
 const rows=INDICATORS.map(def=>statusFor(def,items.get(def.id),{events,routes,knownAt}));
 for(const def of SECTIONS){
  const [readStatus,detail]=sectionDefaults[def.id];
  const summary=def.id==='market_summary'&&validDay(briefing?.current);
  rows.push({id:def.id,label:def.label,category:'section',readStatus,detail:summary?'기존 공통 종가 요약 · 뉴스 원문 아님':detail,asOf:summary?briefing.current:null,version:null,collectedAt:null,hold:null,collectionStatus:def.id==='update_status'?'상태 집계 자체':noEvent,lastSuccessAt:null,lastEventAt:null,reasonCode:null});
 }
 return rows;
}

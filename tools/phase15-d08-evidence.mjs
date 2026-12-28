// Read-only transcription of already recorded actual Windows evidence through B101.
// No account access, data source requests, observations, or acceptance verdicts.
import {createHash} from 'node:crypto';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
import {ALL_PRIVATE_IDS} from '../src/market/phase15-official-gap.mjs';
export const D08_FIELDS=Object.freeze(['presence','value_source','history_reference','interpretation','update','storage']);
const note=Object.freeze({
 'not-checked':'해당 기준 실대조 미실시',
 'both-present':'양 화면 항목 존재 확인',
 'investlab-present-tracker-unconfirmed':'InvestLab 항목 존재 · 원본 별도 대응 미확인',
 'display-coordinate-reviewed':'표시 기준일/숫자 후보 확인 · 동일 정의·원천 미판정',
 'watchlist-members-different':'양쪽 4개 · 공통 티커 없음 · 개인 분리 유지',
 'contract-quarter-labels-price-cells-missing':'표시 6분기 좌표 일치 · 원본 가격 숫자 11셀 미연결',
 'investlab-long-chart-absent':'InvestLab 1년·3년 차트 미표시 · 원본 이력 비교 미완료',
 'investlab-long-chart-present':'InvestLab 1년·3년 차트 표시 · 원본 이력/참조선 비교 미완료',
 'investlab-segmented-cdx-long-chart':'CDX 파생 이력 1년·3년 분리 차트 · 기간 변화 보류 · 원표 아님',
 'contract-table-structure-compared':'양쪽 7행 21셀 구조 · 실제 수치·정의 동일성 미판정',
 'investlab-band-tracker-unconfirmed':'InvestLab 밴드 존재 · 원본 별도 대응 미확인',
 'tracker-tabs-present-composition-unchecked':'원본 4탭 존재 · 구성/수치 비교 및 전환 미완료',
 'briefing-scope-different':'Board 선택 보관 요약과 원본 브리핑 전체 범위 동등하지 않음',
 'summary-structure-compared':'양쪽 4문단, 링크 수 차이 · 내용 동일성 미판정',
 'investlab-ledger-tracker-unconfirmed':'InvestLab 갱신대장 표시 · 원본 독립 대장/개별 갱신 대조 미완료',
 'owner-partial-restore':'본인 보관 카드 연결 · 일부 복원 표시',
 'owner-nonpartial-restore':'본인 보관 카드 연결 · 일부 복원 표시 없음(역사 완전성 아님)',
 'public-read-present':'기존 공용 읽기 표시 확인 · 실제 저장/원본 동일성 미판정',
 'watchlist-reversible-save-restore':'본인 기존 원장 4→5→4 가역 저장 및 실제 원래 순서 복원',
 'selected-board-restore':'본인 선택 Board 2/2 보관 요약 복원(전체 이력 아님)',
 'different':'기준일 표시 차이',
 'not-comparable':'직접 비교 불가',
 'label-match':'월 또는 월/일 표시 일치(연도/시각/정의 동일성 아님)',
 'display-match':'숫자 표시 후보 일치(정의·원천 동일성 아님)',
 'display-different':'숫자 표시 후보 차이'
});
const allowed={
 presence:['both-present','investlab-present-tracker-unconfirmed'],
 value_source:['not-checked','display-coordinate-reviewed','watchlist-members-different','contract-quarter-labels-price-cells-missing'],
 history_reference:['not-checked','investlab-long-chart-absent','investlab-long-chart-present','investlab-segmented-cdx-long-chart','contract-table-structure-compared','investlab-band-tracker-unconfirmed','tracker-tabs-present-composition-unchecked'],
 interpretation:['not-checked','briefing-scope-different','summary-structure-compared'],
 update:['not-checked','investlab-ledger-tracker-unconfirmed'],
 storage:['not-checked','owner-partial-restore','owner-nonpartial-restore','public-read-present','watchlist-reversible-save-restore','selected-board-restore']
};
const indicatorIds=new Set(INDICATORS.filter(x=>x.tracker).map(x=>x.id));
const sectionIds=new Set(SECTIONS.map(x=>x.id)),privateIds=new Set(ALL_PRIVATE_IDS);
const exactKeys=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&JSON.stringify(Object.keys(obj).sort())===JSON.stringify([...keys].sort());
const err=()=>{throw Error('D08 실제 기록 전사 계약 불일치');};
const count=(items,key,value)=>items.filter(x=>x[key]===value).length;
const picked=(item,key)=>note[item[key]];
export function validateD08Evidence(raw){
 if(!exactKeys(raw,['format','evidenceDateKst','testedSha','recordThrough','recordSource','transcriptionOnly','finalParityAccepted','items'])||
   raw.format!=='INVESTLAB_PHASE15_D08_EVIDENCE_V1'||raw.evidenceDateKst!=='2026-12-28'||
   raw.testedSha!=='a00801e0d7b76829095985917c7960117b2ea102'||raw.recordThrough!=='71e3431e773e355269e4122828eba5d7b5fbe34c'||
   raw.recordSource!=='docs/phase15-d08-execution-20261228.md'||raw.transcriptionOnly!==true||raw.finalParityAccepted!==0||
   !Array.isArray(raw.items)||raw.items.length!==59||new Set(raw.items.map(x=>x?.id)).size!==59)err();
 for(const item of raw.items){
  if(!exactKeys(item,['id',...D08_FIELDS,'dateLabel','numericDisplay'])||
     (!indicatorIds.has(item.id)&&!sectionIds.has(item.id))||
     D08_FIELDS.some(k=>!allowed[k].includes(item[k])))err();
  const indicator=indicatorIds.has(item.id);
  if(indicator){
   if(item.presence!=='both-present'||item.value_source!=='display-coordinate-reviewed'||!['label-match','different','not-comparable'].includes(item.dateLabel)||
      !['display-match','display-different','not-comparable','not-checked'].includes(item.numericDisplay)||
      !['investlab-long-chart-absent','investlab-long-chart-present','investlab-segmented-cdx-long-chart'].includes(item.history_reference)||
      item.interpretation!=='not-checked'||item.update!=='not-checked'||
      !(privateIds.has(item.id)?['owner-partial-restore','owner-nonpartial-restore'].includes(item.storage):item.storage==='public-read-present')||
      (item.history_reference==='investlab-segmented-cdx-long-chart')!==['cdx_ig','cdx_hy'].includes(item.id))err();
  }else{
   const expected={presence:['contracts_band','update_status'].includes(item.id)?'investlab-present-tracker-unconfirmed':'both-present',
    value_source:item.id==='watchlist'?'watchlist-members-different':item.id==='contracts_table'?'contract-quarter-labels-price-cells-missing':'not-checked',
    history_reference:item.id==='contracts_table'?'contract-table-structure-compared':item.id==='contracts_band'?'investlab-band-tracker-unconfirmed':item.id.startsWith('heatmap_')?'tracker-tabs-present-composition-unchecked':'not-checked',
    interpretation:item.id==='market_summary'?'summary-structure-compared':item.id==='fed_briefing'?'briefing-scope-different':'not-checked',
    update:item.id==='update_status'?'investlab-ledger-tracker-unconfirmed':'not-checked',
    storage:item.id==='watchlist'?'watchlist-reversible-save-restore':item.id==='fed_briefing'?'selected-board-restore':'not-checked'};
   if(item.dateLabel!==null||item.numericDisplay!==null||D08_FIELDS.some(k=>item[k]!==expected[k]))err();
  }
 }
 // B101 transcription is an immutable edition: even swaps preserving counts
 // would falsely attribute a different observation to the item. Later editions
 // must be separate append-only files with their own review; never edit this one.
 if(createHash('sha256').update(JSON.stringify(raw)).digest('hex')!=='b4f975bf0decf353dbb05295580cf7406624f399ad35ea2da3a4bc409675ab81')err();
 const items=raw.items,ind=items.filter(x=>indicatorIds.has(x.id));
 const summary={
  total:items.length,criteria:D08_FIELDS.length,slots:items.length*D08_FIELDS.length,
  // A slot with evidence may be an absence/difference/partial observation, never a pass.
  slotsWithEvidence:items.reduce((n,x)=>n+D08_FIELDS.filter(k=>x[k]!=='not-checked').length,0),
  bothPresence:count(items,'presence','both-present'),investlabPresence:items.length,
  dateLabels:{match:count(ind,'dateLabel','label-match'),different:count(ind,'dateLabel','different'),notComparable:count(ind,'dateLabel','not-comparable')},
  numberDisplay:{match:count(ind,'numericDisplay','display-match'),different:count(ind,'numericDisplay','display-different'),notComparable:count(ind,'numericDisplay','not-comparable'),notChecked:count(ind,'numericDisplay','not-checked')},
  longCharts:{present:count(ind,'history_reference','investlab-long-chart-present')+count(ind,'history_reference','investlab-segmented-cdx-long-chart'),absent:count(ind,'history_reference','investlab-long-chart-absent')},
  ownerIndicators:{partial:count(ind,'storage','owner-partial-restore'),nonpartial:count(ind,'storage','owner-nonpartial-restore'),public:count(ind,'storage','public-read-present')},
  finalParityAccepted:0
 };
 summary.slotsWithoutEvidence=summary.slots-summary.slotsWithEvidence;
 if(summary.bothPresence!==57||summary.slotsWithEvidence!==213||
  JSON.stringify(summary.dateLabels)!==JSON.stringify({match:32,different:14,notComparable:1})||
  JSON.stringify(summary.numberDisplay)!==JSON.stringify({match:9,different:3,notComparable:2,notChecked:33})||
  JSON.stringify(summary.longCharts)!==JSON.stringify({present:32,absent:15})||
  JSON.stringify(summary.ownerIndicators)!==JSON.stringify({partial:19,nonpartial:23,public:5}))err();
 return {summary,byId:new Map(items.map(x=>[x.id,{
  evidenceDateKst:raw.evidenceDateKst,testedSha:raw.testedSha,recordThrough:raw.recordThrough,source:raw.recordSource,
  status:'부분 실증 근거 · 수용 미판정',checks:Object.fromEntries(D08_FIELDS.map(k=>[k,{code:x[k],note:picked(x,k)}])),
  dateLabel:x.dateLabel===null?null:{code:x.dateLabel,note:picked(x,'dateLabel')},
  numericDisplay:x.numericDisplay===null?null:{code:x.numericDisplay,note:picked(x,'numericDisplay')}
 }]))};
}

// B104 is an independent immutable supplement. It records actual displayed
// comparisons only; B101's immutable transcription and acceptance fields are untouched.
export function validateD08Comparison(raw,baseline){
 const base=validateD08Evidence(baseline);
 if(!raw||createHash('sha256').update(JSON.stringify(raw)).digest('hex')!=='712b172b70855018694c544f3f12eca798235f6143383aa2ca39a46fe5adfc23')err();
 const ids=new Set([...indicatorIds,...sectionIds,'gold']);
 const seq=(rows,expected)=>Array.isArray(rows)&&rows.length===expected.size&&new Set(rows.map(x=>x.id)).size===expected.size&&rows.every(x=>expected.has(x.id));
 const outstanding=new Set(baseline.items.filter(x=>x.numericDisplay==='not-checked').map(x=>x.id));
 const revised=[...raw.numeric,...raw.existing],revisedIds=new Set(revised.map(x=>x.id));
 if(!seq(raw.numeric,outstanding)||!seq(revised,revisedIds)||revisedIds.size!==38||!seq(raw.date,revisedIds)||!seq(raw.details,indicatorIds)||!seq(raw.update,ids)||raw.acceptance!==0)err();
 const numbers=new Map(revised.map(x=>[x.id,{comparison:x.comparison,basis:x.basis,edition:'B104'}]));
 const dates=new Map(raw.date.map(x=>[x.id,{result:x.result,precision:x.precision,edition:'B104'}]));
 for(const x of baseline.items.filter(x=>indicatorIds.has(x.id))){
  if(!numbers.has(x.id))numbers.set(x.id,{comparison:x.numericDisplay,basis:'historical-display-only',edition:'B99-B101'});
  if(!dates.has(x.id))dates.set(x.id,{result:x.dateLabel,precision:null,edition:'B99-B101'});
 }
 const counts=(rows,key)=>Object.fromEntries([...new Set(rows.map(r=>r[key]))].map(k=>[k,rows.filter(r=>r[key]===k).length]));
 const details=new Map(raw.details.map(x=>[x.id,x])),updates=new Map(raw.update.map(x=>[x.id,x]));
 return {
  summary:{newNumeric:counts(raw.numeric,'comparison'),recheckedNumeric:counts(raw.existing,'comparison'),allNumeric:counts([...numbers.values()],'comparison'),allDates:counts([...dates.values()],'result'),genericInterpretation:raw.details.filter(x=>x.hasGeneric).length,indicatorDetails:raw.details.length,ledgerRows:raw.update.length,dailyRows:raw.update.filter(x=>x.daily).length,briefingRestored:raw.briefing.restored,finalParityAccepted:0},
  byId:new Map([...ids].filter(id=>id!=='gold').map(id=>[id,{edition:'B104',numeric:numbers.get(id)||null,date:dates.get(id)||null,interpretation:details.get(id)||null,update:updates.get(id)||null}]))
 };
}

// B105 records an actual independent InvestLab runtime check, not new observations,
// tracker equivalence, a complete security audit, or formal acceptance.
export function validateD08Runtime(raw,baseline,comparison){
 const base=validateD08Evidence(baseline);
 validateD08Comparison(comparison,baseline);
 if(!raw||createHash('sha256').update(JSON.stringify(raw)).digest('hex')!=='bf277bed1f64df5ee0af6be9731a6b63ffc87fa64d13696730d10d89c3130483')err();
 const allIndicators=new Set([...indicatorIds,'gold']),allIds=new Set([...allIndicators,...sectionIds]);
 const exact=(rows,ids)=>Array.isArray(rows)&&rows.length===ids.size&&new Set(rows.map(x=>x.id)).size===ids.size&&rows.every(x=>ids.has(x.id));
 if(!exact(raw.interpretations,allIndicators)||!exact(raw.sectionGuidance,sectionIds)||!exact(raw.updates,allIds)||
  raw.interpretations.some(x=>!x.guide||!x.observation||!x.exactGuidance)||raw.sectionGuidance.some(x=>!x.exact)||
  raw.updates.some(x=>!x.read||!x.collected||!x.publication||!x.safe||
   (indicatorIds.has(x.id)?x.daily!==true||x.sectionCheck!==null:x.daily!==null||x.sectionCheck!==true))||
  raw.formalAcceptance!==0||raw.actualNewDataWrites!==0||raw.actualWatchlistWrites!==0)err();
 const guides=new Map([...raw.interpretations,...raw.sectionGuidance].map(x=>[x.id,x]));
 const updates=new Map(raw.updates.map(x=>[x.id,x]));
 const byId=new Map(baseline.items.map(x=>[x.id,{
  edition:'B105',testedCommit:raw.testedCommit,checkedOn:raw.checkedOn,
  interpretation:{verifiedOwnDisplay:true,exactGuidance:true,scope:'InvestLab 자체 표시 확인 · 원본 해석 동등성 미판정'},
  update:{verifiedOwnDisplay:true,crossCheck:true,dailyReview:updates.get(x.id).daily===true,
   separateEvidence:updates.get(x.id).sectionCheck===true,scope:'카드/대장 연결 확인 · 원천 실제 수집 및 갱신 동등성 미판정'},
  formalAcceptance:false
 }]));
 // Union of partial/one-sided observations, never a checklist pass. B105
 // fills interpretation/update evidence columns only, with no N/A reduction.
 const coverage=Object.fromEntries(D08_FIELDS.map(k=>[k,baseline.items.filter(x=>x[k]!=='not-checked'||k==='interpretation'&&guides.has(x.id)||k==='update'&&updates.has(x.id)).length]));
 const slotsWithEvidence=Object.values(coverage).reduce((n,v)=>n+v,0);
 return {summary:{total:59,criteria:6,slots:354,coverage,slotsWithEvidence,slotsWithoutEvidence:354-slotsWithEvidence,
  previousSlotsWithEvidence:base.summary.slotsWithEvidence,ownInterpretation:59,ownUpdate:59,
  supplementGold:{interpretation:guides.has('gold'),update:updates.has('gold')},
  ownerRestore:raw.ownerRestore.connected,boardRestore:raw.ownerRestore.boardRestored,watchlistCount:raw.ownerRestore.watchlistCount,
  fullParityAccepted:0,scope:'부분/한쪽 화면 관찰 포함 · 완전 실대조/수용 아님'},byId};
}

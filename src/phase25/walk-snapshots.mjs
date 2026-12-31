import {preliminary,collectionDayKst} from './observation-status.mjs';
import {marketDay,pairReceipt,receiptTime} from './walk-receipts.mjs';
import {NQ_YAHOO_SOURCE} from '../market/phase15-nq-yahoo-local-history.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {el,fold} from './ui.mjs';

// GitHub saw this exact B160 commit as the head of the public archive.
// Neither the provider's update nor our later download proves that by itself.
const nqRun='https://github.com/Chief-rich/nasdaq100-data/actions/runs/52351427034';
export function archiveWitness(received){
 if(received!==NQ_YAHOO_SOURCE.receipt.retrievedOn||
   NQ_YAHOO_SOURCE.archiveCommit!=='704dfbb06607a7fa7c308dc5ab3368aa7a7e7602')return null;
 return {at:'2026-12-28T17:49:44.000Z',note:'GitHub 공개 판본 확인 · 거래소 정산가·롤 기준 미확인',url:nqRun};
}

// Require one stored version per series and a common reference period
// across the two series. Preliminary PPI is explicitly identified.
export function monthlyWitness(a,b){
 const at=pairReceipt(a,b);
 if(!at||receiptTime(a.collectedAt)!==receiptTime(b.collectedAt)||!a.version||a.version!==b.version||
    a.retrievedOn!==b.retrievedOn||!validDay(a.retrievedOn))return null;
 if(collectionDayKst(at)!==a.retrievedOn)return null;
 return {at,preliminary:[a,b].some(preliminary)};
}

export function snapshotRows(rows,origin){
 if(!validDay(origin))return [];
 const candidates=rows.filter(r=>{
  const day=marketDay(r.witness?.at);
  return day&&day<origin&&(!r.published||validDay(r.published)&&r.published<=day);
 });
 return candidates.filter(r=>{
  if(r.id==='nasdaq100_futures'||r.id==='gpu_price')return true;
  const match=/^(cpi|ppi|pce)_(headline|core)$/.exec(r.id);
  if(!match)return false;
  const other=match[1]+(match[2]==='core'?'_headline':'_core');
  return candidates.some(s=>s.id===other&&s.source===r.source&&s.basis===r.basis&&s.published===r.published);
 });
}

export function snapshotPanel(parent,latest,sample,showMetric){
 if(latest){
  const {rows,receipts}=latest.results[0].daily.lag.choice;
  const {ids,bounds}=receipts.snapshot;
  const box=fold(parent,'제안 v321 · 기준일 전에 확인된 보관판과 공개판');
  el(box,'small',latest.origin+' 뉴욕 기준 · 기존 '+(47-bounds.missing-ids.length)+'개 + 판본 근거 '+ids.length+'개 = '+(47-bounds.missing)+'/47개 · 대안 포함 사후 모의');
  el(box,'small','물가는 전체와 근원이 함께 확인될 때만 추가합니다. 보관판에 이후 정정이 반영됐을 수 있어 최초 발표값과 구분합니다. 공개판 확인 시각은 개인 입수 시각과 다를 수 있습니다.');
  for(const {symbol,daily} of latest.results){
   const {expanded,snapshot}=daily.lag.choice.receipts;
   const {low,high}=snapshot.bounds;
   el(box,'small',symbol+' · 기존 추정 '+expanded.value.toFixed(2)+' → 판본 포함 추정 '+snapshot.estimate.value.toFixed(2)+' · CTA 조건과 미확인 지표 방향에 따른 범위 '+low.toFixed(2)+' ~ '+high.toFixed(2));
  }
  if(ids.length){
   const check=fold(box,'제안 v323 · 추가 자료를 묶음별로 제외한 범위');
   el(check,'small','각 물가 지표의 전체와 근원은 함께 넣거나 뺍니다. 선물과 GPU도 각각 포함 또는 제외합니다. 제외하면 해당 자리는 중립으로 두고 나머지 비중은 유지합니다.');
   for(const {symbol,daily} of latest.results){
    const {low,high,combinations}=daily.lag.choice.receipts.snapshot.stress;
    const close=daily.hold.value;
    el(check,'small',symbol+' · '+combinations+'가지 조합과 CTA 조건 · '+low.toFixed(2)+' ~ '+high.toFixed(2)+' · '+(low>close?'모두 상승':high<close?'모두 하락':'방향 보류'));
   }
  }
  for(const r of rows)if(ids.includes(r.id)){
   const line=el(box,'small',[r.label,r.source,r.basis,r.kind,r.witness.note,'확인 '+r.witness.at].join(' · '));
   if(r.witness.url)el(line,'a',' 공개판 근거').href=r.witness.url;
  }
 }
 if(!sample.length)return;
 const detail=fold(parent,'제안 v322 · 판본을 포함한 같은 기간 비교');
 for(const {symbol} of sample[0].results){
  const rows=sample.map(r=>r.results.find(x=>x.symbol===symbol).daily);
  const read=r=>r.lag.choice.receipts;
  const added=rows.filter(r=>read(r).snapshot.ids.length);
  el(detail,'p',symbol+' · '+sample[0].origin+' → '+sample.at(-1).last+' · '+rows.length+'일 중 추가 근거 사용 '+added.length+'일 · 47개 모두 확인 '+rows.filter(r=>!read(r).snapshot.bounds.missing).length+'일');
  for(const [label,metric] of [['단순 보유',r=>r.hold],['기존',r=>read(r).expanded],['판본 포함',r=>read(r).snapshot.estimate]])showMetric(detail,rows,label,metric);
 }
 el(detail,'small','전체 기간의 평균 절대백분율오차가 단순 보유와 기존 방식보다 모두 낮은지 비교합니다. 아직 결과가 없는 추정은 집계에서 제외합니다.');
}

// Toggle each release as a unit, not a separate switch per series.
// Estimate all combinations, never select the one nearest the outcome.
export function snapshotRange(ids,inputs,bound){
 const keys=new Map(ids.map(id=>[id,id.split('_')[0]]));
 const groups=[...new Set(keys.values())];
 if(groups.length>5||keys.size!==ids.length)return null;
 const combinations=2**groups.length;
 let low=Infinity,high=-Infinity;
 for(let mask=0;mask<combinations;mask++){
  const votes=inputs.map(([id,v])=>[id,keys.has(id)&&!(mask&1<<groups.indexOf(keys.get(id)))?0:v]);
  const result=bound(votes);
  if(!result||!Number.isFinite(result.low)||!Number.isFinite(result.high)||result.low>result.high)return null;
  low=Math.min(low,result.low);
  high=Math.max(high,result.high);
 }
 return {low,high,combinations};
}

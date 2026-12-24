// Local read-only bridge: consume existing Pilot backup formats, not new market data.
// Owner IDs match declarations only; this is not authentication or a verified return series.
import {validateDocument,replayDocument,allocationLimit} from '../strategy/strategy-tracker-document.mjs';
import {validateAllocation} from '../strategy/investment-strategy-tracker.mjs';
import {validateBackupLedger} from '../ledger/pilot-backup-restore-review.mjs';
import {ledgerAsOf} from '../ledger/pilot-portfolio-history.mjs';
import {projectLedger} from '../ledger/pilot-portfolio-projection.mjs';
import {tradeSettlement} from '../ledger/pilot-brokerage-settlement.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const near=(a,b)=>finite(a)&&finite(b)&&Math.abs(a-b)<=Math.max(1e-7,1e-10*Math.max(Math.abs(a),Math.abs(b)));
const key=a=>JSON.stringify([a.kind,a.symbol]);
const external=new Set(['DEPOSIT','WITHDRAW','LINK_IN','LINK_OUT']);
const clean={sourceVerified:false,ownerAuthenticated:false,marketPriceVerified:false,actualPerformanceVerified:false,modelEligible:false,writeAllowed:false};
export function reviewTrackerClosures(tracker,pilot,{consent=false,asOf}={}){
 const now=instant(asOf),t=instant(tracker?.exportedAt),p=instant(pilot?.exportedAt);
 req(consent===true&&now!==null&&t!==null&&p!==null&&t<=now&&p<=now,'개인 이용 동의 및 백업 시각 확인');
 req(tracker?.format==='INVESTLAB_TRACKER_BACKUP'&&tracker.version===1&&pilot?.format==='INVESTLAB_PILOT_BACKUP'&&pilot.version===1&&typeof tracker.ownerId==='string'&&tracker.ownerId.length>0&&tracker.ownerId===pilot.ownerId,'같은 개인 계정의 기존 백업 2개 필요');
 req(pilot.online?.project==='investlab-ledger-test'&&pilot.online.ledger,'기존 TEST 통합원장 포함 백업 필요');
 const ledger=pilot.online.ledger,document=tracker.document;
 validateDocument(document);validateBackupLedger(ledger);
 const entries=new Map(ledger.entries.map(e=>[e.id,e])),originOwners=new Map(),allocations=new Map(),ambiguous=new Set();
 for(const s of document.strategies){
  for(const id of s.actualOrigin?.entryIds??[]){const other=originOwners.get(id);if(other){ambiguous.add(other);ambiguous.add(s.id);}else originOwners.set(id,s.id);}
  for(const a of s.allocations){const group=allocations.get(a.entryId)??[];group.push({id:s.id,quantity:a.quantity});allocations.set(a.entryId,group);}
 }
 for(const [id,group] of allocations){
  const origin=originOwners.get(id),e=entries.get(id);
  if(origin||!e||group.reduce((n,a)=>n+a.quantity,0)>allocationLimit(e)+1e-8){group.forEach(a=>ambiguous.add(a.id));if(origin)ambiguous.add(origin);}
 }
 const rows=[];
 for(const s of document.strategies){
  const start=instant(s.startedAt),c=s.closure,end=instant(c?.endedAt);
  const row={id:s.id,name:s.name,target:s.target.symbol,targetKind:s.target.kind,startedAt:s.startedAt,endedAt:c?.endedAt??null,status:'active',declaredReturnPct:null,actualIncreasePct:null,estimateIncreasePct:null,externalFunding:null,comparisonEligible:false};
  if(s.status!=='closed'){rows.push(row);continue;}
  row.status='review-required';
  if(start===null||end===null||end<start||end>Math.min(t,p)){row.reason='백업 또는 종료시각 경계';rows.push(row);continue;}
  if(ambiguous.has(s.id)){row.reason='동일 거래 중복·배정량 또는 원장 연결 검토';rows.push(row);continue;}
  if(!s.actualOrigin){row.reason='최초 실제 거래 직접 연결 없음';rows.push(row);continue;}
  try{
   const day=new Date(end).toISOString().slice(0,10),historical=ledgerAsOf(ledger,day);
   const active={...s,status:'active'};delete active.closure;
   const account=projectLedger(historical,s.accountId),projected=replayDocument({version:1,strategies:[active]},historical,tradeSettlement,validateAllocation,new Map([[s.accountId,account]]))[0];
   // Compare the frozen holdings/cash and funding to the existing deterministic replay.
   const frozen=new Map(c.assets.map(a=>[key(a),a.quantity]));
   req(frozen.size===c.assets.length&&projected.assets.length===frozen.size&&projected.assets.every(a=>near(a.quantity,frozen.get(key(a)))),'종료 자산 불일치');
   req(near(projected.netFundingUsd,s.netFundingUsd),'투입·회수액 불일치');
   const expected=(c.grossValueUsd-s.baseline.valueUsd-projected.netFundingUsd)/s.baseline.valueUsd*100;
   req(near(expected,c.returnPct)&&near(c.grossValueUsd-c.estimatedDeductionUsd,c.estimatedNetUsd)&&near((c.actualQuantity/s.baseline.quantity-1)*100,c.actualIncreasePct),'종료 기록 산술 불일치');
   row.status='ledger-linked';row.declaredReturnPct=c.returnPct;row.actualIncreasePct=c.actualIncreasePct;row.estimateIncreasePct=(c.estimateQuantity/s.baseline.quantity-1)*100;
   req(finite(row.estimateIncreasePct),'예상 전환 수치 범위 오류');
   row.externalFunding=s.allocations.some(a=>external.has(entries.get(a.entryId)?.type));
   // Do not infer time-weighted returns or compare different actual periods.
   row.comparisonEligible=!row.externalFunding;
  }catch{row.status='review-required';row.reason='기존 원장 재생·종료 자산·입출금 또는 종료 산술 불일치';row.declaredReturnPct=null;row.actualIncreasePct=null;row.estimateIncreasePct=null;row.externalFunding=null;row.comparisonEligible=false;}
  rows.push(row);
 }
 const groups=new Map();
 for(const r of rows.filter(r=>r.comparisonEligible)){
  const k=JSON.stringify([r.targetKind,r.target,instant(r.startedAt),instant(r.endedAt)]);
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r.id);
 }
 const byId=new Map(document.strategies.map(s=>[s.id,s.accountId]));
 // Separate account bounds do not establish simultaneous capacity within one account.
 return {...clean,rows,comparisonGroups:[...groups.values()].filter(g=>g.length>1&&new Set(g.map(id=>byId.get(id))).size===g.length)};
}

// D10 residual review queue: derive from the canonical table, not a competing requirements source.
import {parseQuotedCsv,auditRequirements,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from './audit-phase2-requirements.mjs';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
export function buildResidualQueue(trace,mapping){
 const audit=auditRequirements(trace,mapping);
 req(!audit.issues.length,'요구사항 구조 오류: '+audit.issues.join('; '));
 const by=new Map(parseQuotedCsv(mapping).slice(1).map(r=>[r[0],r[1]]));
 const rows=parseQuotedCsv(trace).slice(1);
 const items=[],completed=[],superseded=[];
 for(const r of rows){
  if(r[7]==='대체됨'){
   req(r[13]!=='완료','대체 행 완료 상태 충돌: '+r[0]);superseded.push(r[0]);continue;
  }
  if(r[13]==='완료'){completed.push(r[0]);continue;}
  req(r[12]?.trim(),'잔여 조건 미기록: '+r[0]);
  items.push({id:r[0],stage:by.get(r[0]),implementationStatus:r[7],acceptanceStatus:r[13],lane:r[7]==='미확인'?'implementation-evidence-needed':'remaining-implementation-and-acceptance',requirement:r[2],acceptanceCriteria:r[8],implementationPaths:r[6],evidence:r[10],remaining:r[12]});
 }
 const stageOrder=x=>Number(x.stage.slice(1));
 const idOrder=(a,b)=>a.localeCompare(b,'en',{numeric:true});
 items.sort((a,b)=>stageOrder(a)-stageOrder(b)||Number(a.lane!=='implementation-evidence-needed')-Number(b.lane!=='implementation-evidence-needed')||idOrder(a.id,b.id));
 const stageCounts={};
 for(const x of items){const c=stageCounts[x.stage]??={total:0,unconfirmed:0,other:0};c.total++;if(x.lane==='implementation-evidence-needed')c.unconfirmed++;else c.other++;}
 req(items.length+completed.length+superseded.length===audit.rows,'작업 목록 누락');
 return {total:audit.rows,remaining:items.length,unconfirmed:items.filter(x=>x.lane==='implementation-evidence-needed').length,completed,superseded,stageCounts,items,actualCompletionVerified:false};
}
const csv=rows=>rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
export function residualCsv(q){return csv([['수정번호','담당 단계','구현 상태','최종 상태','작업 분류','확정 요구사항','검증 기준','구현 위치','검증 근거','미완료 사유'],...q.items.map(x=>[x.id,x.stage,x.implementationStatus,x.acceptanceStatus,x.lane,x.requirement,x.acceptanceCriteria,x.implementationPaths,x.evidence,x.remaining])]);}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const base=new URL('../docs/phase2/',import.meta.url),trace=readFileSync(new URL('requirements-traceability.csv',base),'utf8'),mapping=readFileSync(new URL('integrated-execution-mapping.csv',base),'utf8');
 req(requirementTextFingerprint(trace)===APPROVED_BASELINE_SHA256,'승인 원문 불일치');
 const q=buildResidualQueue(trace,mapping);req(q.total===587,'승인 요구사항 수 불일치');
 if(process.argv.includes('--csv'))process.stdout.write(residualCsv(q));
 else{const {items,...summary}=q;console.log(JSON.stringify(summary,null,2));}
}

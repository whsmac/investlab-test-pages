import {createReviewPreview} from '../market/phase15-review-preview.mjs';
import {FINRA_REFERENCE as finra} from '../market/phase15-finra-reference.mjs';
import {MEMORY_SPOT as spot} from '../market/phase15-memory-spot-reference.mjs';
import {CDX_PUBLIC_DAILY as credit} from '../market/phase15-cdx-public-daily.mjs';
import {FNG_PUBLIC as mood} from '../market/phase15-fng-public-reference.mjs';
import {el,fold} from './ui.mjs';

const sources={'memory-spot':spot,finra,'cdx-note':credit,'fng-source':mood};
export function reviewLines(feed,data){
 if(feed==='memory-spot')return data.groups.flatMap(g=>{
  const reports=[...g.previousReports,g];
  const state=g.conflictOverflow?'판본 한도 초과 · 이전 파일 별도 대조':reports.length>1?
   '같은 시점 판본 충돌':g.status==='revision-review'?'기존 호가 정정 후보':'신규 시점 후보';
  return [g.board+' · '+g.asOf+' · '+state,...reports.map(r=>r.retrievedAt+' 조회 · '+
   r.rows.map(([product,price,pct])=>product+' '+price+' USD ('+pct+'%)').join(' / '))];
 });
 if(feed==='cdx-note')return [data.asOf+' · 공개 거래 표본 · 공식 마감 호가 미확인 · 이전 판본 '+data.previousReports.length+'개',
  ...data.rows.map(r=>r.id==='cdx_ig'?'IG '+r.value+'bp 보고':'HY '+r.value+'pt 보고 · '+r.equivalentSpread+'bp 환산 추정'),
  ...[...new Set([...data.uncovered,...data.mismatch])].map(id=>id+' 원천 누락 또는 불일치')];
 if(feed==='finra')return [finra.unit+' · 발표일 미확인'+(data.gap?' · 중간 월 누락':''),
  ...(data.conflictOverflow?['판본 한도 초과 · 이전 파일 별도 대조']:[]),
  ...(data.olderConflictOverflow?['이전 기준월 판본 한도 초과 · 별도 대조 필요']:[]),
  ...(data.olderReports??[]).flatMap(report=>['이전 기준월 재공표 후보 · '+report.retrievedAt+' 조회 · 최신 월 보관판 유지',
   ...report.additions.map(([month,n])=>month+' 보고 후보 '+n),
   ...report.revisions.map(r=>r.month+' 정정 후보 '+r.previous+' → '+r.reported)]),
  ...[...data.previousReports,data].flatMap(report=>[report.retrievedAt+' 조회',
   ...report.additions.map(([month,n])=>month+' 보고 '+n),
   ...report.revisions.map(r=>r.month+' 정정 후보 '+r.previous+' → '+r.reported)])];
 return [data.asOf+' UTC · '+data.rows[0][1]+'점 보고 · 누락 '+data.missingDays+'일',
  ...(data.previousRows?['같은 날짜 충돌 · 이전 '+data.previousRows[0][1]+'점 · 추가 판본 '+(data.additionalReports?.length??0)+'개']:[])];
}

// Only one user-selected 1.5 file is in scope. The output has no channel
// to forecast(), issue storage, confirmation, exports or external services.
export function reviewPanel(box){
 const panel=fold(box,'제안 · 1.5 원천별 후보와 정정 이력');
 el(panel,'small','FINRA·메모리 현물·CDX·가상자산 심리의 기존 pending 파일 또는 review-replay-state.json을 선택하세요. 미확정 자료로 자동 반영·저장·발행하지 않습니다.');
 const input=el(el(panel,'label','1.5 후보 파일 '),'input');
 input.type='file';input.accept='.json';input.style.maxWidth='100%';
 const output=el(panel,'div');
 output.setAttribute('aria-live','polite');
 const reader=createReviewPreview({onChange:draw});
 function draw(){
  output.replaceChildren();
  for(const [feed,src] of Object.entries(sources)){
   const {status,data}=reader.view(feed);
   if(status==='error')el(output,'p','후보 파일의 형식·원천·시점을 확인하세요.');
   if(status!=='ready')continue;
   const part=fold(output,src.source+' · 보고 후보 · '+data.retrievedAt+' 조회');
   el(part,'a','원천 확인 →').href=src.url;
   for(const line of reviewLines(feed,data))el(part,'p',line);
  }
 }
 function clear(){input.value='';reader.clearAll();}
 input.onchange=()=>{
  const file=input.files[0];clear();
  if(!file)return;
  const feed=file.name==='review-replay-state.json'?'memory-spot':
   Object.keys(sources).find(k=>file.name===k+'-pending.json');
  if(!feed){output.textContent='1.5 원본 파일 이름을 확인하세요.';return;}
  reader.open(feed,file);
 };
 panel.ontoggle=()=>{if(!panel.open)clear();};
 el(panel,'button','후보 해제').onclick=clear;
 return clear;
}

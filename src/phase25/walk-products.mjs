import {TF_SERVER_CONTRACT_SECONDARY as tf} from '../market/phase15-public-gap-followup.mjs';
import {serverOutlook,serverRange,serverRevisionNote} from './chip-references.mjs';
import {DDR5_SOURCE} from '../market/phase15-server-ddr5-contract-local-report.mjs';
import {el,fold,plot} from './ui.mjs';

// Inputs have already passed the 1.5 file or account-release checks.
// Keep conflicting same-day revisions out of the numeric display.
export function productBands(rows){
 const byKey=new Map();
 for(const r of rows){
  const key=[r.product,r.quarter,r.kind,r.published].join('|');
  const prior=byKey.get(key);
  if(!prior)byKey.set(key,{...r});
  else if(prior.lo!==r.lo||prior.hi!==r.hi)prior.conflict=true;
 }
 return [...byKey.values()].sort((a,b)=>b.published.localeCompare(a.published));
}

export function productPanel(parent,{ddr,ssd,bands}){
 const box=fold(parent,'제안 v290 · 서버 DDR5와 기업용 SSD 계약가격 근거');
 el(box,'small','TrendForce · 1.5 보관본 재사용 · 일반 DRAM·전체 NAND와 품목이 달라 모델에 중복 반영하지 않습니다. 재고량과 구분합니다.');
 const grid=el(box,'div');grid.className='risk-grid';
 const server=el(grid,'article');el(server,'p','서버 DDR5 · 전분기 대비 변화율(%)');
 if(ddr.status==='ready'){
  const rows=ddr.rows;
  plot(server,{'하단':rows.map(x=>x.lowPct),'상단':rows.map(x=>x.highPct)},
   rows.map(x=>x.quarter),[[2,'추정'],[3,'전망']]);
  el(server,'small',DDR5_SOURCE.articlePublishedOn+' 기사 · '+DDR5_SOURCE.tableEdition+' 표 · 표 공개 시각 미확인');
  for(const r of rows)el(server,'small',r.quarter+' '+({reported:'보고',estimate:'추정',forecast:'전망'})[r.kind]+' · '+r.lowPct+'~'+r.highPct+'%');
 }else el(server,'small','서버 DDR5 원표 복원 미확인');
 const drive=el(grid,'article');el(drive,'p','기업용 SSD · 분기 종료 후 보고');
 if(ssd.status==='ready'){
  for(const r of ssd.rows){
   const label=r.precision==='direction-only'?'상승 · 수치 미공개':r.precision==='nearly'?
    '전분기 대비 '+r.reportedChangePct+'% 가까이 상승':'약 '+r.reportedChangePct+'% 상승 · 비교 기준 불명확';
   el(drive,'small',r.quarter+' · '+r.publishedOn+' 보고 · '+label);
  }
  el(drive,'small','분기마다 비교 기준이 달라 연속 수치로 연결하지 않습니다.');
 }else el(drive,'small','기업용 SSD 보고 자료 복원 미확인');
 const releases=fold(box,'추가 발표판 · 서버 DRAM과 기업용 SSD');
 const fallback=serverOutlook(bands??[]);
 if(!bands)el(releases,'small','추가 보관판 조회 미완료');
 if(fallback.length){
  const line=el(releases,'p',tf.published+' TrendForce 전망판 · '+tf.product+' 전분기 대비 '+fallback.map(serverRange).join(' / '));
  el(line,'span',' · '+tf.kind+' · ');
  el(line,'a',tf.source).href=tf.url;
  el(line,'span',' / ');
  el(line,'a',tf.corroboration.source+' ('+tf.corroboration.published+')').href=tf.corroboration.url;
  const revision=serverRevisionNote(fallback);
  if(revision)el(releases,'small',revision);
  el(releases,'small',tf.note);
 }
 for(const r of productBands(bands??[])){
  el(releases,'small',r.published+' 발표 · '+r.quarter+' '+(r.product==='SSD'?'기업용 SSD':'서버 DRAM')+' '+r.kind+' · '+
   (r.conflict?'같은 날 수치 불일치 · 보류':'전분기 대비 '+r.lo+'~'+r.hi+'%'));
 }
}

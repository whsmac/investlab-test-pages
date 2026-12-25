import {reviewLinkedOfficialSep,canRecordSepEventReview,sepEventReviewNote} from '../analysis/phase2-event-sep-followup.mjs';
import {SEP_METRICS} from '../analysis/phase2-official-sep-table1.mjs';
const add=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n;};
const val=v=>v===null?'미제공':Array.isArray(v)?v.map(x=>x.toFixed(1)).join('–')+'%':v.toFixed(1)+'%';
export function renderLinkedSepFollowup(parent,record,{consent,asOf,onRecord}){
 const r=reviewLinkedOfficialSep(record,{consent,asOf});
 if(!['baseline-only','reanalysed'].includes(r.status))return;
 const box=add(parent,'details');box.dataset.sepEventFollowup=record.id;box.style.overflowWrap='anywhere';
 box.open=true;
 const last=r.snapshots.at(-1);
 add(box,'summary',r.status==='reanalysed'?'SEP 신규 발표본에 따른 사건 분석 자동 갱신':'SEP 사건 최초 연결 분석');
 add(box,'p','자료 범위: 원래 사건의 연결 SEP와 이후 확보된 같은 표의 전망. 현재 사후 재구성 — 최초 가용 실측, 주가 영향, 전망 적중 및 모델 반영과 별개.');
 for(const s of r.snapshots){
  const p=add(box,'p');const a=add(p,'a',s.date+' 연준 표 1 원문');a.href=s.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
  add(p,'span',' · 발표문 명시 '+s.statedAt+' (실측 최초 가용시각 미확인)');
 }
 const n=r.counts;add(box,'p',r.status==='baseline-only'?'기준 발표본만 있음 · 후속 발표본 대기':'기준→최신 중앙값 상승 '+n.up+' · 하락 '+n.down+' · 동일 '+n.same+' · 미제공 '+n.unavailable+' / 중앙경향 변경 '+n.centralChanged+' · 범위 변경 '+n.rangeChanged);
 if(r.status==='reanalysed')add(box,'p',sepEventReviewNote(r));
 const detail=add(box,'details');add(detail,'summary','동일 지표·목표기간 세부 대조 ('+r.snapshots[0].date+' → '+last.date+')');
 for(const row of r.rows){
  const p=add(detail,'p',SEP_METRICS[row.metric]+' · '+(row.target==='longer-run'?'장기':row.target)+' | 중앙값 '+val(row.before.median)+' → '+val(row.after.median)+' | 중앙경향 '+val(row.before.central)+' → '+val(row.after.central)+' | 전체 범위 '+val(row.before.range)+' → '+val(row.after.range));
  p.dataset.sepReviewKey=row.metric+'-'+row.target;
 }
 if(r.status==='reanalysed'){
  const b=add(box,'button',canRecordSepEventReview(record,r)?'자동 갱신 분석을 새 노트 판본으로 추가':'동일 분석 판본 보존됨');b.type='button';b.disabled=!canRecordSepEventReview(record,r);
  b.onclick=()=>{if(b.isConnected&&!b.disabled)onRecord(r);};
 }
}

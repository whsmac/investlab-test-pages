import {NQ_YAHOO_SOURCE,NQ_YAHOO_DEF} from '../market/phase15-nq-yahoo-local-history.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
export function renderNqYahooHistory(reader,period,expanded=false){
 const s=reader.view(period),r=NQ_YAHOO_SOURCE.receipt,root=el('details','phase15-detail');root.dataset.detailKey='nq-yahoo-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','NQ 장기 일별 Close · 개인 CSV'),
  el('p','muted','Yahoo Finance NQ=F 2차 공개판 '+r.count.toLocaleString('ko-KR')+'행 · '+r.first+'~'+r.last+' · 공식 정산가/월물 교체 기준 아님. 기존 근월물 표본 15일 중 5일 차이 · 합산하지 않음.'));
 const a=el('a','muted','2차 아카이브 원천 안내');a.href=NQ_YAHOO_SOURCE.page;a.target='_blank';a.rel='noopener noreferrer';const pinned=el('a','muted','B160 확인 고정 CSV 판본');pinned.href=NQ_YAHOO_SOURCE.url;pinned.target='_blank';pinned.rel='noopener noreferrer';root.append(a,pinned);
 const label=el('label','',' 개인 이용 가능 CSV 선택 '),input=el('input');input.type='file';input.accept='.csv,text/csv';input.id='phase15-nq-yahoo-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p','muted','개인 장치 일시 조회 · 원시 자료 미보관/서버 전송·DB/공유·정기수집 없음'),el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const q=s.summary,v=s.view;
  root.append(el('p','muted',q.count+'행 · '+q.first+'~'+q.last+' · 현재값/갱신 성공 아님'),el('p','muted',v.status),renderScalarChart(NQ_YAHOO_DEF,v),el('p','muted','원천 제공판 갱신 '+r.providerUpdatedAt+' · 종가 공표시각 미확인 · 입수 확인 '+r.retrievedOn+' KST · 장치 읽기 '+q.readAt));
 }
 return root;
}

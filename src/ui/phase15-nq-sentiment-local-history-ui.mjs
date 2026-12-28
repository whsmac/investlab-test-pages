import {NQ_SENTIMENT_SOURCES,NQ_SENTIMENT_DEFS} from '../market/phase15-nq-sentiment-local-history.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
export function renderNqSentimentHistory(id,reader,period,expanded=false){
 const cnn=id==='cnn_fear_greed',source=NQ_SENTIMENT_SOURCES[id],def=NQ_SENTIMENT_DEFS[id],s=reader.view(period),r=source.receipt;
 const root=el('details','phase15-detail');root.dataset.detailKey='nq-sentiment-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','',cnn?'공포·탐욕지수 과거 아카이브 개인 파일':'NQ 근월물 공개 종가 표본 개인 파일'),
  el('p','muted',cnn?'B151 확인 공개 2차 아카이브 1,296행 · 2021-06-15~2026-08-14 · CNN 공식 최신 이력 아님. 원천 공개 아카이브의 관측 날짜 및 값/점수 기반 구간 분류 표기 유지.':'B151 공개 표 종가 15개 · 2026-12-04~12-24 · 장기 CSV 미입수. NQ 근월물 표기, 월물 교체일·조정·CME 정산가 미확인. 가격 점만 표시.'));
 const a=el('a','muted',cnn?'2차 아카이브 원천 열기':'원천 공개 표 및 CSV 안내 열기');a.href=source.page;a.target='_blank';a.rel='noopener noreferrer';root.append(a);
 const label=el('label','',' 개인 파일 선택 '),input=el('input');input.type='file';input.accept=cnn?'.csv,text/csv':'.json,application/json';input.id='phase15-'+id+'-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p','muted','개인 장치 조회만 · 서버 전송/DB/공유·정기 수집 없음'),el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const q=s.summary,v=s.view;
  root.append(el('p',q.olderEdition?'warning':'muted',q.count+'행 · '+q.first+'~'+q.last+' · '+(q.olderEdition?'오래된 판본 · 현재값/갱신 성공 아님':'최근 공표 표본 · 정식 최신값 아님')),
   el('p','muted',cnn?(v.change?'과거 판본 종료 기준 변화 '+v.change.value.toLocaleString('ko-KR',{maximumFractionDigits:2})+'pt · '+v.baseline+' → '+v.latest.date:v.status):v.status),
   renderScalarChart(def,v));
  root.append(el('p','muted',(q.verified?(r.retrievedAt?'원천 입수 '+r.retrievedAt:'검색 공개판 확인 '+r.retrievedOn+' · 정확 시각 미확인'):'원천 입수 및 판본 미확인')+' · 원천 발표시각 미확인 · 장치 읽기 '+q.readAt));
 }
 return root;
}

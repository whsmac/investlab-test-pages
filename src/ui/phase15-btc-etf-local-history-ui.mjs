import {FARSIDE_B174,FARSIDE_B186} from '../market/phase15-btc-farside-audit.mjs';
import {BTC_ETF_HISTORY_URL,BTC_ETF_HISTORY_DOC,BTC_ETF_HISTORY_RECEIPT} from '../market/phase15-btc-etf-local-history.mjs';
import {byId} from '../market/phase15-registry.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const link=(text,url)=>{const a=el('a','muted',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3});
export function renderBtcEtfHistory(reader,period,expanded=false){
 const s=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='btc-etf-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','BTC ETF 일별 순유입 개인 조회'),el('p','muted','B147 실제 CoinBoss 공개 API '+BTC_ETF_HISTORY_RECEIPT.count+'원천 행 · '+BTC_ETF_HISTORY_RECEIPT.first+' ~ '+BTC_ETF_HISTORY_RECEIPT.last+' · Farside 공개표와 전체 누적 합계는 다름. 트래커 동일 원표 미확인.'),
 link('공개 API 원자료 직접 열기',BTC_ETF_HISTORY_URL),link(' · 원천 정의/공개 API 문서',BTC_ETF_HISTORY_DOC),link(' · Farside 전체 공개표',FARSIDE_B174.sourceUrl));
 const audit=FARSIDE_B174;root.append(el('p','warning','B174 B147 고정판 전체 대조: 공통 '+audit.commonDateRows+'일 중 표시 Total 일치 '+audit.matchedDisplayedTotals+'일 / 차이 '+audit.differentDisplayedTotals+'일(소수 첫째 자리 비교 후에도 '+audit.differentAfterRounding+'일 차이). 개별 ETF 전부 공란 '+audit.allBlankCommonRows+'일은 일치값에 포함된 합계 0 표시이며 실제 0 확인 아님. 차이 구간 '+audit.differentFirst+'~'+audit.differentLast+' · 동일 트래커 데이터 아님. 새 판본에는 이 검증을 승계하지 않음.'));
 root.append(el('p','muted','B186 12/29 입수 검사: CoinBoss 기존 판본 동일 · 마지막 원천 관측 '+FARSIDE_B186.lastValidDate+' · Farside '+FARSIDE_B186.pendingDate+' 개별 ETF 미게재(신규 순유입 미확보). 검사 당시 상태이며 현재 공표 상태 아님.'));
 const label=el('label','',' 개인 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-btc-etf-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const load=el('button','','공개 API 1회 조회'),open=el('button','','개인 JSON 열기'),clear=el('button','','자료 해제');load.type=open.type=clear.type='button';load.disabled=open.disabled=s.status==='loading';clear.disabled=s.status==='idle';
 load.onclick=()=>void reader.load();open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(load,open,clear,el('p','muted','USD 백만 · 순유입/순유출 원천 집계(보고) · AUM·BTC 가격 제외. 원천 미게재 날짜 값 생성 없음. 개인 조회만, 정기 수집/DB 저장/공유 없음.'),el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const v=s.view,a=s.summary;
  root.append(el('p','muted',a.count+'원천 행 · '+a.first+' ~ '+a.last+' · 원천 0 값 '+a.zeroRows+'행 · 미기재 평일 '+a.weekdayMissing+'일(휴장 포함 가능)'),
   el('p',v.latestPending?'warning':'muted','최신 원천 행 '+v.latest.date+(v.latestPending?' · 0 표시(보고 완료 미확인) · 그래프/합계/수치 대조 보류':' · '+fmt(v.latest.value)+' USD 백만 · 현재가 아님')),
   el('p','muted','선택 기간 '+v.start+' ~ '+v.end+' · '+v.points.length+'관측행 · 미기재 평일 '+v.missing+'일 · '+v.status),
   el('p','muted',v.observedTotal===null?'해당 전체 기간 합계 없음':'관측행 합계 '+fmt(v.observedTotal)+' USD 백만'));
  if(v.pendingDates?.length)root.append(el('p','warning','새 판본 말미 0행 '+v.pendingDates.length+'일 · '+v.pendingDates[0]+' ~ '+v.pendingDates.at(-1)+' · 보고 완료 미확인(원본 보존, 실제 0 판정 아님).'));
  if(a.farsideAudit)root.append(el('p','warning','선택 기간 원천 공란 보류 '+v.sourceHeld+'일 (그래프/수치 대조 제외, 원본 행 보존) · Farside와 값 차이 '+v.differentProvider+'일 (CoinBoss 값 별도 표시). 전체 B147 원판 공란 보류 '+a.sourceHeld+'일.'))
  root.append(renderScalarChart({...byId.get('btc_etf'),label:'미국 현물 BTC ETF · 일별 원천 순유입',unit:'USD 백만',binding:{},references:[{value:0}]},v));
  root.append(el('p','muted',(a.same?'확인 원판 입수 '+BTC_ETF_HISTORY_RECEIPT.retrievedAt+' · ':a.mode==='api'?'직접 원천 1회 조회 · ':'선택 파일 입수시각 미확인 · ')+'장치 읽기 '+s.readAt+' · 원천 행별 발표시각 확인 안 됨'));
 }
 return root;
}

import {BTC_ETF_HISTORY_URL,BTC_ETF_HISTORY_DOC,BTC_ETF_HISTORY_RECEIPT,BTC_ETF_HISTORY_SAMPLE} from '../market/phase15-btc-etf-local-history.mjs';
import {byId} from '../market/phase15-registry.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const link=(text,url)=>{const a=el('a','muted',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3});
export function renderBtcEtfHistory(reader,period,expanded=false){
 const s=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='btc-etf-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','BTC ETF 일별 순유입 개인 조회'),el('p','muted','B147 실제 CoinBoss 공개 API '+BTC_ETF_HISTORY_RECEIPT.count+'관측일 · '+BTC_ETF_HISTORY_RECEIPT.first+' ~ '+BTC_ETF_HISTORY_RECEIPT.last+' · Farside 공개표 '+BTC_ETF_HISTORY_SAMPLE.matched+'개 표본 일치, 전체 누적 합계는 다름. 트래커 동일 원표 미확인.'),
 link('공개 API 원자료 직접 열기',BTC_ETF_HISTORY_URL),link(' · 원천 정의/공개 API 문서',BTC_ETF_HISTORY_DOC));
 const label=el('label','',' 개인 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-btc-etf-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const load=el('button','','공개 API 1회 조회'),open=el('button','','개인 JSON 열기'),clear=el('button','','자료 해제');load.type=open.type=clear.type='button';load.disabled=open.disabled=s.status==='loading';clear.disabled=s.status==='idle';
 load.onclick=()=>void reader.load();open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(load,open,clear,el('p','muted','USD 백만 · 순유입/순유출 원천 집계(보고) · AUM·BTC 가격 제외. 원천 미게재 날짜 값 생성 없음. 개인 조회만, 정기 수집/DB 저장/공유 없음.'),el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){
  const v=s.view,a=s.summary;
  root.append(el('p','muted',a.count+'관측일 · '+a.first+' ~ '+a.last+' · 원천 0 값 '+a.zeroRows+'행 · 미기재 평일 '+a.weekdayMissing+'일(휴장 포함 가능)'),
   el('p','muted','최신 원천 행 '+v.latest.date+' · '+fmt(v.latest.value)+' USD 백만 · 현재가 아님'),
   el('p','muted','선택 기간 '+v.start+' ~ '+v.end+' · '+v.points.length+'관측행 · 미기재 평일 '+v.missing+'일 · '+v.status),
   el('p','muted',v.observedTotal===null?'해당 전체 기간 합계 없음':'관측행 합계 '+fmt(v.observedTotal)+' USD 백만'));
  root.append(renderScalarChart({...byId.get('btc_etf'),label:'미국 현물 BTC ETF · 일별 원천 순유입',unit:'USD 백만',binding:{},references:[{value:0}]},v));
  root.append(el('p','muted',(a.same?'확인 원판 입수 '+BTC_ETF_HISTORY_RECEIPT.retrievedAt+' · ':a.mode==='api'?'직접 원천 1회 조회 · ':'선택 파일 입수시각 미확인 · ')+'장치 읽기 '+s.readAt+' · 원천 행별 발표시각 확인 안 됨'));
 }
 return root;
}

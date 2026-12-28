import {byId} from '../market/phase15-registry.mjs';
import {NASDAQ_TRADER_URL,NASDAQ_FRED_FILE_URL,NASDAQ_LOCAL_RECEIPTS,NASDAQ_CROSSCHECK} from '../market/phase15-nasdaq-local-history.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
export function renderNasdaqLocalHistory(reader,period,expanded=false){
 const state=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='nasdaq-local';root.open=expanded||state.status!=='idle';
 root.append(el('summary','','나스닥 공식 종가 개인 파일 그래프'),el('p','muted','2026-12-28 확인: Nasdaq Trader '+NASDAQ_LOCAL_RECEIPTS.trader.count+'거래일 · FRED '+NASDAQ_LOCAL_RECEIPTS.fred.count+'거래일 · 겹치는 '+NASDAQ_CROSSCHECK.matched+'거래일 일치. 현재 탭에서 파일을 열어야 그래프가 표시됩니다.'));
 const link=(name,url)=>{const a=el('a','muted',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
 const choice=(id,label,accept,source)=>{const box=el('p'),l=el('label','',label+' '),input=el('input');input.type='file';input.accept=accept;input.id=id;l.htmlFor=id;box.append(source,l,input);root.append(box);return input;};
 const trader=choice('phase15-nasdaq-trader','Nasdaq Trader TXT','.txt,text/plain',link('공식 TXT 직접 받기 · ',NASDAQ_TRADER_URL));
 const fred=choice('phase15-nasdaq-fred','FRED NASDAQCOM CSV','.csv,text/csv',link('FRED 3년 원본 CSV 직접 받기 · ',NASDAQ_FRED_FILE_URL));
 const open=el('button','','개인 파일 열기'),clear=el('button','','파일 그래프 해제');open.type=clear.type='button';open.disabled=state.status==='loading';clear.disabled=state.status==='idle';
 open.onclick=()=>void reader.open(trader.files?.[0],fred.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(el('p','muted','확인된 판본 중 한 파일 또는 새 판본 두 파일을 선택합니다. Nasdaq Composite 종가만 사용하며 N100·고가·저가를 대신 쓰지 않습니다. 개인 비상업 열람만 · 서버 저장/전송·공유 없음. Copyright © 2021, The Nasdaq, Inc. All rights reserved.'),open,clear,el('p',state.status==='error'?'warning':'muted',state.message));
 if(state.status==='ready'){
  const s=state.summary,v=state.view,p=s.periods,available=Object.values(p).filter(x=>x.available).length;
  root.append(el('p','muted',(s.mode==='fred'?'Nasdaq, Inc. via FRED':'Nasdaq Trader')+' · '+s.count+'거래일 · '+s.first+' ~ '+s.last+' · '+available+'/6 기간 비교 가능 · 현재 종가 아님'),
   el('p','muted','교차 확인 '+s.crosscheck.matched+'거래일 · '+s.crosscheck.first+' ~ '+s.crosscheck.last+' · 이 밖의 FRED 관측은 FRED 단독 출처'),
   el('p','muted','선택 기간 '+(v.change?(v.change.value>0?'+':'')+v.change.value.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+v.change.unit+' · '+v.baseline+' → '+v.latest.date:v.status)));
  root.append(renderScalarChart({...byId.get('nasdaq'),label:'나스닥 종합 · 개인 장치 종가',unit:'지수 포인트',binding:{}},v));
  root.append(el('p','muted',(s.receipt?'확인 원파일 입수 '+s.receipt.retrievedAt+' · ':'원파일 입수시각 미확인 · ')+'장치 열기 '+state.readAt+' · Nasdaq, Inc. 저작권 및 개인용 이용범위 유지'));
 }
 return root;
}

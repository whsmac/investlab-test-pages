import {DJIA_RECEIPT,DJIA_SOURCE_URL} from '../market/phase15-djia-local-history.mjs';
import {byId} from '../market/phase15-registry.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderDjiaLocalHistory(reader,period){
 const r=DJIA_RECEIPT,s=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='djia-local';root.open=s.status!=='idle';
 root.append(el('summary','','S&P DJI · 다우존스 가격지수 개인 XLS 그래프'),el('p','muted','B172 공식 USD Price Return 5년 내보내기 확인 · '+r.first+'~'+r.last+' · '+r.count+'거래일 · 보고 종가 · 현재 시세 아님.'));
 const sources=el('p','muted');sources.append(link('공식 페이지: USD / Price Return / 5 Year / Export',DJIA_SOURCE_URL),el('span','',' · '),link('이용 조건','https://www.spglobal.com/en/terms-of-use'));root.append(sources);
 const label=el('label','',' 개인 원본 XLS '),input=el('input');input.type='file';input.accept='.xls,application/vnd.ms-excel';input.id='phase15-djia-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','원본 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 if(s.status==='ready'){const v=s.view;root.append(el('p',s.summary.verified?'muted':'warning',s.summary.count+'거래일 · '+s.summary.periods+'/6 기간 비교 가능 · 관측 기준 '+v.latest?.date+' · '+(s.summary.verified?'B172 입수 '+r.retrievedOn:'원천/판본 미대조')+' · 장치 읽기 '+s.readAt),el('p','muted','선택 기간 '+(v.change?(v.change.value>0?'+':'')+v.change.value.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+v.change.unit+' · '+v.baseline+' → '+v.latest.date:v.status)),renderScalarChart({...byId.get('dow'),label:'DJIA 개인 XLS',binding:{}},v));}
 root.append(el('p','warning','개인 장치 비상업 열람만 · 원본을 사용자가 직접 내려받아 선택 · 파일 전달/서버 저장/자동 수집/현재값 대체/수용 없음. 새 판본의 정확한 출처 및 통화·가격수익 여부는 실제 대조 필요.'));
 return root;
}

import {researchReference} from '../analysis/research-scenario-reference.mjs';
import {sampleComparisonInput} from '../analysis/local-comparison.mjs';
import {BUNDLE_FORMAT,MAX_BUNDLE_BYTES} from '../analysis/local-research-bundle.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
const $=id=>document.getElementById(id),out=$('moOutput');
let worker=null,generation=0;
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
const number=v=>Number.isFinite(v)?v.toFixed(2):'미확인',percent=v=>Number.isFinite(v)?number(100*v)+'%':'미확인';
const colors={A:'#80b6ff',B:'#61d7a8',C:'#e9b66e',D:'#c5a2f5'};
const label={short:'1개월',long:'3개월',half:'6개월',year:'12개월'};
const reason={RESEARCH_ONLY:'공통 비교 가능',MISSING_QUERY:'관측 구간 부족',MISSING_QUERY_TECHNICAL:'기술 지표 부족',MISSING_QUERY_ENVIRONMENT:'거시환경 부족',MISSING_QUERY_WAVE:'파동 자료 부족',INSUFFICIENT_NONOVERLAP_CAPACITY:'비중복 과거 사례 부족',UNPAIRED_INSUFFICIENT_MATCHES:'공통 표본 부족'};
function reset(msg='자료 없음 · 종합 연구 결과 미확인'){generation++;worker?.terminate();worker=null;out.replaceChildren();$('moStatus').textContent=msg;$('moRun').disabled=false;$('moSample').disabled=false;}
function table(headers,rows){const wrap=document.createElement('div');wrap.className='overview-scroll';const t=document.createElement('table');for(const [i,row] of [headers,...rows].entries()){const tr=document.createElement('tr');for(const v of row)tr.append(node(i?'td':'th',String(v)));t.append(tr);}wrap.append(t);return wrap;}
function render(r,sample){
 $('moStatus').textContent=(sample?'가상 예제 · 실제 시장 아님':'개인 기기 연구 · 실시간 아님 / 자료 권한·공개시점 미검증')+' · '+r.ticker+' · '+r.asOf+' · M2 '+r.regime;
 out.append(node('h3','최근 관측 및 변화'),node('p','종가 '+number(r.close)+' · 1 / 5 / 20일 '+[1,5,20].map(n=>Number.isFinite(r.changes[n])?number(r.changes[n])+'%':'미확인').join(' / ')+' · 전체 결측 '+r.missingPrices+'일'));
 const chart=document.createElement('div');out.append(chart);drawTrackerChart(chart,r.recent,[{key:'close',label:r.ticker+' 종가'}],{title:'최근 252 후보 거래일',researchDates:true});
 out.append(node('h3','관측 위험요인 · 판단 근거'),table(['관측 항목','수치','자료 기준일','20일 전 대비 (금리·M2 %p)'],r.evidence.map(e=>[e.label,Number.isFinite(e.value)?number(e.value)+e.unit:'미확인',e.date??'미확인',number(e.change)])));
 out.append(node('p','5% 파동 방향 후보: '+({up:'상승',down:'하락',undetermined:'미정'}[r.wave?.direction]??'미확인')+' · 마지막 확정일 '+(r.wave?.lastConfirmed??'미확인')+' · 기업이익·신용 등 추가 분야 미연결'));
 out.append(node('h3','향후 기간별 과거 유사사례 연구'));
 for(const p of r.periods){
  out.append(node('h4',label[p.id]+' / '+p.horizon+'거래일 / -'+p.thresholdPct+'% 기준'),node('p',(reason[p.status]??p.status)+' · 공통 후보 '+p.candidateCount+' · 비중복 최대 '+p.capacity));
  out.append(table(['모델','사례 수','종료 중앙값 (%)','하락 관측 빈도'],p.models.map(m=>[m.id,m.count??'미확인',number(m.terminal),percent(m.frequency)])));
  const available=p.models.filter(m=>Array.isArray(m.medianPath)&&m.medianPath.length===p.horizon);
  if(available.length){const plot=document.createElement('div');plot.id='moPath-'+p.id;out.append(plot);const rows=[{date:'기준',...Object.fromEntries(available.map(m=>[m.id,0]))},...Array.from({length:p.horizon},(_,i)=>({date:'D+'+(i+1),...Object.fromEntries(available.map(m=>[m.id,m.medianPath[i]]))}))];drawTrackerChart(plot,rows,available.map(m=>({key:m.id,label:'모델 '+m.id+' (%)',color:colors[m.id]})),{title:label[p.id]+' 과거 유사 사례 중앙 경로',digits:1});}
  else out.append(node('p','경로 그래프: 충분한 사례 없음'));
 }
 out.append(node('h3','별도 단기 기술적 패턴 연구'),node('p','사례 '+r.technical.count+'개 · 종료 중앙값 '+(Number.isFinite(r.technical.terminal)?number(r.technical.terminal)+'%':'미확인')+' · -10% 하락 관측 빈도 '+percent(r.technical.frequency)+' · 공통 복합모델과 직접 비교 불가'));
 const box=document.createElement('section');box.append(node('h3','가상거래 연구 참고자료'),node('p','충분한 사례의 중앙값과 기준 정보만 로컬 JSON으로 저장합니다. 실제 종목 목표가나 주문이 아닙니다.'));
 const select=document.createElement('select');select.setAttribute('aria-label','연구 참고 기간 및 모델');
 const candidates=r.periods.flatMap(p=>p.models.filter(m=>Number.isFinite(m.terminal)&&m.count>=20).map(m=>({period:p.id,model:m.id,label:label[p.id]+' 모델 '+m.id})));
 if(Number.isFinite(r.technical.terminal)&&r.technical.count>=20)candidates.push({period:'short',model:'TECHNICAL',label:'1개월 별도 기술적 연구'});
 for(const [i,c] of candidates.entries()){const opt=node('option',c.label);opt.value=String(i);select.append(opt);}box.append(select);
 const save=node('button','연구 참고 JSON 저장');save.type='button';save.disabled=!candidates.length;
 const notice=node('p',candidates.length?'가상거래 화면에서 파일을 선택하고 종목별 가정을 직접 입력하세요.':'충분한 과거 사례 없음');
 save.onclick=()=>{try{const c=candidates[Number(select.value)];if(!c)return;const confirmed=sample||confirm('이 분석결과를 별도 로컬 파일로 저장·활용할 권한이 확인되었습니까? 원본 가격자료는 포함하지 않습니다.');if(!confirmed)return;
 const ref=researchReference(r,c.period,c.model,{sample,derivedUseConfirmed:confirmed}),url=URL.createObjectURL(new Blob([JSON.stringify(ref,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='INVESTLAB-research-reference-'+ref.ticker+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notice.textContent='로컬 참고파일 저장 요청 완료 · 가상거래 화면에서 선택하세요.';}catch{notice.textContent='참고자료 저장 불가';}};
 const link=node('a','가상거래 시뮬레이터 열기');link.href='virtual-trade-simulator.html#researchScenarioHandoff';link.target='_blank';link.rel='noopener noreferrer';box.append(save,notice,link);out.append(box);
 out.append(node('p','종합 위험등급 및 자동 경보: 미확인 / 비활성. 기간별 그래프는 과거 유사 사례의 중앙 경로이며 미래 확정 경로가 아닙니다. 과거 사례 통계는 검증된 예측 확률이 아니며 관측 지표의 변화 자체는 급락 신호가 아닙니다.'));
}
function run(bundle,sample){reset('종합 연구 계산 중 · 취소 가능');const token=generation;try{worker=new Worker(new URL('./local-market-snapshot-worker.mjs',import.meta.url),{type:'module'});$('moRun').disabled=true;$('moSample').disabled=true;worker.onmessage=e=>{if(token!==generation)return;worker.terminate();worker=null;$('moRun').disabled=false;$('moSample').disabled=false;if(e.data.ok)render(e.data.result,sample);else reset('자료 형식 또는 분석 조건 확인 필요');};worker.onerror=()=>{if(token===generation)reset('종합 연구 계산 실패');};worker.postMessage(bundle);}catch{reset('이 환경에서 로컬 계산 기능을 사용할 수 없습니다.');}}
$('moFile').onchange=()=>reset('자료 변경 · 분석 실행 필요');
$('moConsent').onchange=()=>{if(!$('moConsent').checked){reset('개인 자료 사용 해제');$('moFile').value='';}};
$('moClear').onclick=()=>{reset();$('moFile').value='';$('moConsent').checked=false;};
$('moSample').onclick=()=>{$('moFile').value='';$('moConsent').checked=false;run({format:BUNDLE_FORMAT,regime:'pre_break',...sampleComparisonInput()},true);};
$('moRun').onclick=async()=>{reset('파일 확인 중');const token=generation;try{const f=$('moFile').files[0];if(!$('moConsent').checked||!f||f.size>MAX_BUNDLE_BYTES)throw Error();const b=JSON.parse(await f.text());if(token===generation&&$('moConsent').checked)run(b,false);}catch{if(token===generation)reset('이용권한 확인 및 통합 연구파일 필요');}};

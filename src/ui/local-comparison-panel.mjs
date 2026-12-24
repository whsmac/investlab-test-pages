import {MARKET_INDEX_NAMES} from '../analysis/market-overview.mjs';
import {researchModelDefinition} from '../analysis/phase2-model-definitions.mjs';
const displayModel=id=>{const d=researchModelDefinition(id);return d?d.label+' ('+d.id+')':id+' (명칭 확인 필요)';};
import {prepareLocalComparison,runLocalComparison,sampleComparisonInput} from '../analysis/local-comparison.mjs';
import {mountEventRange} from './phase2-event-range-chart.mjs';
import {readResearchBundle,MAX_BUNDLE_BYTES} from '../analysis/local-research-bundle.mjs';
const $=id=>document.getElementById(id);
let prepared=null,mode=null,generation=0;
const status=s=>{$('lcStatus').textContent=s;};
const node=(tag,t)=>{const e=document.createElement(tag);e.textContent=t;return e;};
function clear(message='자료 없음 — 연구 결과 없음'){generation++;prepared=null;mode=null;$('lcOutput').replaceChildren();$('lcRun').disabled=true;status(message);}
function show(p,kind){
 prepared=p;mode=kind;$('lcRun').disabled=false;
 status((kind==='sample'?'가상 예제 · 실제 시장 아님':'개인 기기 연구자료 · 출처·권한·최초 공개시점 미검증')+' / '+(MARKET_INDEX_NAMES[p.ticker]??p.ticker)+' ('+p.ticker+') / '+p.asOf+' / M2 '+p.regime+' / 결측 종가 '+p.missingPrices+'일 / 공통 거시자료 후보 '+p.coverage.total.bothAvailable+'일');
}
const files=['lcPrice','lcDaily','lcM2','lcBundle'];
for(const id of files)$(id).onchange=()=>clear('자료 선택 변경 · 다시 불러오기');
$('lcConsent').onchange=()=>{if(!$('lcConsent').checked){clear('개인 자료 사용 해제');for(const id of files)$(id).value='';}};
$('lcRegime').onchange=()=>clear('M2 구간 변경 · 다시 불러오기');
$('lcClear').onclick=()=>{clear();for(const id of files)$(id).value='';$('lcConsent').checked=false;};
$('lcSample').onclick=()=>{clear();for(const id of files)$(id).value='';$('lcConsent').checked=false;$('lcRegime').value='pre_break';try{const {packet,daily,m2}=sampleComparisonInput();show(prepareLocalComparison(packet,daily,m2,{consent:true}),'sample');}catch{clear('가상 예제 처리 실패');}};
$('lcLoad').onclick=async()=>{clear();const g=generation;try{if(!$('lcConsent').checked)throw Error();const bundled=$('lcBundle').files[0];if(bundled){if(files.slice(0,3).some(id=>$(id).files[0])||bundled.size>MAX_BUNDLE_BYTES)throw Error();const b=readResearchBundle(JSON.parse(await bundled.text()),{consent:true});if(g!==generation)return;$('lcRegime').value=b.regime;show(b.prepared,'local');return;}const selected=files.slice(0,3).map(id=>$(id).files[0]);if(selected.some(f=>!f||f.size>4_000_000))throw Error();const [p,d,m]=await Promise.all(selected.map(async f=>JSON.parse(await f.text())));if(g!==generation)return;show(prepareLocalComparison(p,d,m,{consent:true,regime:$('lcRegime').value}),'local');}catch{if(g===generation)clear('자료 형식·크기·이용권한·M2 구간 확인 필요');}};
$('lcProfile').onchange=()=>{$('lcOutput').replaceChildren();};
const num=v=>Number.isFinite(v)?v.toFixed(2):'미확인';
$('lcRun').onclick=()=>{if(!prepared)return;const out=$('lcOutput');out.replaceChildren();try{
 const [window,horizon,thresholdPct]=$('lcProfile').value.split('/').map(Number);
 const r=runLocalComparison(prepared,{window,horizon,thresholdPct}),f=r.factorial;
 out.append(node('p',(mode==='sample'?'가상 연구 · ':'로컬 연구 · ')+'공통 후보 '+f.candidateCount+'건 / 비중복 최대 '+f.maxNonoverlapCandidates+'건 / '+f.status+' · 실제 예측 및 경보 아님'));
 const t=document.createElement('table');const header=document.createElement('tr');for(const v of ['모델','사례 수','종료 중앙값 (%)','하락 관측 빈도 (%)'])header.append(node('th',v));t.append(header);
 for(const id of ['A','B','C','D']){const m=f.models?.[id],tr=document.createElement('tr');for(const v of [displayModel(id),m?.matchCount??'미확인',num(m?.medianPath?.at(-1)),num(m?.observedEventFrequency==null?null:100*m.observedEventFrequency)])tr.append(node('td',String(v)));t.append(tr);}
 out.append(t);
 const ids=['A','B','C','D'].filter(id=>Array.isArray(f.models?.[id]?.medianPath));
 if(ids.length){
  out.append(node('h3','과거 유사 사례 이후 중앙 경로 비교'));
  const rows=[{date:'기준',...Object.fromEntries(ids.map(id=>[id,0]))},...Array.from({length:horizon},(_,i)=>({date:'D+'+(i+1),...Object.fromEntries(ids.map(id=>[id,f.models[id].medianPath[i]]))}))];
  const chart=document.createElement('div');chart.id='lcPathChart';out.append(chart);
  const colors={A:'#80b6ff',B:'#61d7a8',C:'#e9b66e',D:'#c5a2f5'};
  mountEventRange(chart,rows,ids.map(id=>({key:id,label:displayModel(id)+' (%)',color:colors[id]})),{title:'과거 사례 중앙 경로 비교',digits:1},{coordinateMode:'ordered',coordinateLabel:'경로 관측점',description:'표시 구간만 바뀝니다. 원래 사례와 기준 종가, 종료 중앙값은 유지됩니다.'});
  out.append(node('p','0%는 각 과거 사례의 기준 종가입니다. 표시된 경로는 역사적 중앙값이지 미래 수익률 예측이 아닙니다.'));
 }
 if(r.short)out.append(node('p','별도 단기 기술/거시 비교: '+r.short.status+' (공통 파동 조건 없는 별도 표본, 위 4개 연구모델과 직접 비교 금지)'));
 out.append(node('p','과거 사례 통계만 표시 · 충분한 사례가 없으면 수치를 제공하지 않습니다.'));
 }catch{out.append(node('p','분석 실패 — 자료 또는 조건 확인'));}};

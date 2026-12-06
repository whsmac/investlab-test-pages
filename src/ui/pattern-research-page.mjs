import {loadPublicHistory,drawTechnicalChart,drawLongHistory} from './phase2-price-chart.mjs';
import {validateResearchDataset,prepareResearchView} from '../analysis/pattern-research-view.mjs';
import {drawTrackerChart} from './pilot-tracker-chart.mjs';
const $=id=>document.getElementById(id),fmt=(v,d=1)=>Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:d}):'—';
let data=null,generation=0;let selectedMatches=[];
const supported=['NDX','SPX','TSLA','TQQQ','QLD','USD','BITU'];const preset=new URLSearchParams(location.search).get('ticker');if(supported.includes(preset))$('symbol').value=preset;else if(preset)$('source').textContent='요청 종목은 아직 연구 대상이 아닙니다. 지원 종목을 선택하세요.';
function chosenData(){if(!data)return null;const years=Number($('lookback').value);const cutoff=new Date(data.asOf+'T00:00:00Z');cutoff.setUTCFullYear(cutoff.getUTCFullYear()-years);const series=data.series[$('symbol').value];if(series?.status!=='ok')return null;return {...series,rows:series.rows.filter(r=>r.date>=cutoff.toISOString().slice(0,10))};}
function charts(){const s=chosenData();$('longStatus').textContent=s?.rows.length?s.rows[0].date+' ~ '+s.rows.at(-1).date+' · '+s.rows.length+'거래일 · '+s.priceBasis+' · USD / 지수 포인트':'공개 시세 없음';drawLongHistory($('longChart'),s?.rows??[],selectedMatches);drawTechnicalChart($('technicalChart'),$('technicalControls'),data?.series[$('symbol').value]?.rows??[],$('symbol').value);}
async function autoLoad(){const token=++generation;try{const next=await loadPublicHistory();if(token!==generation)return;const ny=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const age=(Date.parse(ny)-Date.parse(next.asOf))/86400000;if(!Number.isFinite(age)||age<0||age>7)throw Error('공개 시세 기준일 지연');data=next;$('source').textContent='자동 수집 공개 시세 · 기준일 '+next.asOf+' · Yahoo Finance · 독립 공급자 검증 전';$('analyze').disabled=false;charts();$('analyze').click();}catch(e){if(token===generation)$('source').textContent='자동 공개 시세 미게시 또는 조회 실패 · 수동 파일 선택 가능';}}

const clear=()=>{$('result').hidden=true;$('matches').replaceChildren();$('metrics').replaceChildren();$('historyChart').replaceChildren();$('futureChart').replaceChildren();$('futurePanel').hidden=true;};
const add=(label,value)=>{const div=document.createElement('div');div.className='metric';const s=document.createElement('span'),b=document.createElement('strong');s.textContent=label;b.textContent=value;div.append(s,b);$('metrics').append(div);};
$('file').addEventListener('change',async()=>{
 const token=++generation;data=null;selectedMatches=[];clear();charts();$('analyze').disabled=true;$('source').textContent='';$('status').textContent='';
 try{
  const file=$('file').files[0];if(!file)return;if(file.size>5_000_000)throw Error('공개 연구자료 크기 제한 초과');
  const next=validateResearchDataset(JSON.parse(await file.text()));if(token!==generation)return;
  data=next;$('source').textContent='기준일 '+next.asOf+' · Yahoo Finance · 제출된 파일의 출처와 가격은 독립 검증되지 않음';$('analyze').disabled=false;charts();
 }catch(e){if(token===generation)$('status').textContent='자료 읽기 중단: '+e.message;}
});
for(const id of ['symbol','window','horizon','threshold','lookback'])$(id).addEventListener('change',()=>{clear();selectedMatches=[];charts();$('status').textContent='조건 변경 · 다시 분석하세요.';});
$('analyze').onclick=()=>{
 if(!data)return;clear();
 try{
  const sym=$('symbol').value;const series=chosenData();const r=prepareResearchView({...data,series:{[sym]:series}},sym,{window:Number($('window').value),horizon:Number($('horizon').value),crashThresholdPct:Number($('threshold').value)});
  const labels={RESEARCH_ONLY:'과거 사례 분석 완료 · 연구용',INSUFFICIENT_MATCHES:'유사 사례 부족 · 집계 통계 보류',INSUFFICIENT_HISTORY:'시세 이력 부족',MISSING_QUERY_SESSIONS:'현재 관측 구간 시세 누락',STALE_HISTORY:'시세 지연 · 분석 보류',UNAVAILABLE:'해당 종목 시세 확보 실패'};
  $('status').textContent=labels[r.status]||'분석 보류';
  if(r.status==='UNAVAILABLE')return;
  selectedMatches=r.matches.slice(0,5);charts();$('result').hidden=false;add('유사 사례 수',fmt(r.matchCount,0)+'건');add('과거 하락 관측 빈도',r.statistics?fmt(r.statistics.observedCrashFrequencyPct)+'%':'보류');add('이후 중앙 수익률',r.statistics?fmt(r.statistics.medianReturnPct)+'%':'보류');add('이후 10~90백분위',r.statistics?fmt(r.statistics.p10ReturnPct)+'% ~ '+fmt(r.statistics.p90ReturnPct)+'%':'보류');
  $('limits').textContent='최신 관측 '+(r.observedThrough||'—')+' · 후보 '+fmt(r.candidateCount,0)+'건 · 최소 '+r.minMatches+'개 비중복 사례 필요 · 이후 '+r.horizon+'거래일 중 기준 종가 대비 -'+r.crashThresholdPct+'% 이하 하락 관측 기준';
  if(r.history?.length)drawTrackerChart($('historyChart'),r.history,r.historySeries,{title:'정규화한 관측 구간',digits:1});
  if(r.future?.length){$('futurePanel').hidden=false;drawTrackerChart($('futureChart'),r.future,r.futureSeries,{title:'과거 사례 이후 실제 경로',digits:1});}
  for(const m of r.matches){const tr=document.createElement('tr');for(const v of [m.start,m.end,m.outcomeEnd,fmt(m.distancePct,2),fmt(m.forwardReturnPct)+'%',fmt(m.worstFromStartPct)+'%',m.crashObserved?'관측':'없음']){const td=document.createElement('td');td.textContent=v;tr.append(td);}$('matches').append(tr);}
 }catch(e){clear();$('status').textContent='분석 중단: '+e.message;}
};

autoLoad();

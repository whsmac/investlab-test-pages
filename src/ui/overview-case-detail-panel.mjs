import {statementTracker} from './phase2-statement-dates.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
import {overviewPatternLink} from '../analysis/overview-case-reopen.mjs';
import {researchModelDefinition} from '../analysis/phase2-model-definitions.mjs';
import {compareCaseVolume,overviewCaseList,readOverviewCase,CASE_MA_PERIODS} from '../analysis/overview-case-detail.mjs';
import {anchoredRangeRenderer,mountEventRange} from './phase2-event-range-chart.mjs';
import {MARKET_INDEX_NAMES} from '../analysis/market-overview.mjs';
import {attachSharedLookup} from './shared-knowledge-lookup-panel.mjs';
const el=(t,s)=>{const e=document.createElement(t);if(s!==undefined)e.textContent=s;return e;};
const num=v=>Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:1}):'미확인';
const fmt=v=>Number.isFinite(v)?num(v)+'%':'미확인';
export function renderOverviewCaseChooser(root,snapshot,overview,{sample=false}={}){
 root.replaceChildren();
 const title=el('summary','개별 과거 유사사례 상세 조회');root.append(title);
 const model=el('select');model.id='moCaseModel';model.setAttribute('aria-label','유사사례 연구모델');
 const pick=el('select');pick.id='moCaseRank';pick.setAttribute('aria-label','과거 유사사례');
 const show=el('button','선택 사례 상세 보기');show.type='button';show.id='moCaseOpen';
 const status=el('p');status.id='moCaseStatus';
 const controls=el('div');controls.className='overview-controls';controls.append(model,pick,show);root.append(status,controls);
 for(const m of overview.profiles){const cs=overviewCaseList(snapshot,overview.period,m.id);if(cs.length)model.append(new Option(m.label+' ('+m.id+') · '+cs.length+'개',m.id));}
 function options(){
  pick.replaceChildren();const cs=overviewCaseList(snapshot,overview.period,model.value);for(const c of cs)pick.append(new Option(c.rank+'위 · '+c.start+' ~ '+c.end,c.rank));
  show.disabled=!cs.length;pick.disabled=!cs.length;model.disabled=!model.options.length;
  status.textContent=cs.length?'동일 연구모델이 선택한 '+cs.length+'개 사례 · 낮은 거리부터 정렬. 통계 최소 표본 미달 사례도 개별 조회 가능.':'선택된 과거 사례 없음 · 자료 부족 또는 모델 미연결';
 }
 model.onchange=options;options();
 show.onclick=()=>{
  try{
   const d=readOverviewCase(snapshot,overview.period,model.value,Number(pick.value)),r=d.caseRef;
   const dialog=el('dialog');dialog.id='moCaseDialog';dialog.className='kc-context-popup';dialog.setAttribute('aria-label','과거 유사사례 상세');
   const close=el('button','닫기');close.type='button';close.id='moCaseClose';
   dialog.append(el('h2',MARKET_INDEX_NAMES[d.ticker]+' · 과거 유사사례 '+d.rank+'위'),close,
    el('p',(sample?'가상 예제 · 실제 시장 아님':'로컬 관측 · 출처 및 공개시점 미검증')+' · '+(researchModelDefinition(d.modelId)?.label??d.modelId)+' ('+d.modelId+') · '+d.caseCount+'개 중 '+d.rank+'위 · '+(d.aggregated?'집계 포함':'최소 표본 미달 · 집계 제외')),
    el('p','현재 비교 '+d.currentStart+' ~ '+d.currentEnd+' / 과거 비교 '+r.start+' ~ '+r.end+' / 과거 이후 관측 ~ '+r.outcomeEnd),
    el('p','종합 거리 '+num(r.score)+' · 기술 '+num(r.components[0])+' / 거시 '+num(r.components[1])+' / 파동 '+num(r.components[2])+' (낮을수록 유사, 확률 아님)'),
    el('h3','현재와 과거 비교 · 각 기준 종가 100'));
   const comparison=el('div');comparison.id='moCaseComparison';const point=el('p');point.id='moCasePoint';dialog.append(comparison,point);
   dialog.append(el('p','D0은 과거 사례 종료일과 현재 기준일을 대응시킨 위치입니다. D+는 과거 사례의 '+(sample?'가상 이후 관측':'입력된 이후 관측')+'이며 현재 이후 예측은 표시하지 않습니다.'),el('h3',sample?'가상 사례 종가 및 이동평균':'입력 사례 관측 종가 및 이동평균'));
   const actual=el('div');actual.id='moCaseActual';dialog.append(actual);
   dialog.append(el('p','과거 기준 종가 '+num(d.anchorClose)+' · 현재 기준 종가 '+num(d.currentClose)+' · 과거 이후 종료 '+fmt(d.terminal)+' · 기간 중 최대 상승 '+fmt(d.maxRise)+' / 하락 '+fmt(d.maxDrop)+' · 고점 대비 최대 낙폭 '+fmt(d.mdd)));
   const wrap=el('div');wrap.className='overview-scroll';const t=el('table'),rows=[['비교 항목','과거 기준','현재 기준'],['종가',num(d.anchorClose),num(d.currentClose)],...CASE_MA_PERIODS.map(n=>[n+'일 이동평균',num(d.caseMA?.[n]),num(d.currentMA?.[n])]),['거래량','미확인 (입력 규격 미포함)','미확인 (입력 규격 미포함)'],['VIX',num(d.caseEnvironment?.vix),num(d.currentEnvironment?.vix)],['미국 10년물 금리',fmt(d.caseEnvironment?.yieldPct),fmt(d.currentEnvironment?.yieldPct)],['VIX·금리 관측일',d.caseEnvironment?.dailyDate??'미확인',d.currentEnvironment?.dailyDate??'미확인'],['M2 전년 동월 증가율',fmt(d.caseEnvironment?.m2YoyPct),fmt(d.currentEnvironment?.m2YoyPct)],['M2 문서 발표일',d.caseEnvironment?.m2DocumentDate??'미확인',d.currentEnvironment?.m2DocumentDate??'미확인'],['M2 관측기간 종료일',d.caseEnvironment?.m2PeriodEnd??'미확인',d.currentEnvironment?.m2PeriodEnd??'미확인']];
   rows.forEach((vs,i)=>{const tr=el('tr');for(const x of vs)tr.append(el(i?'td':'th',x));t.append(tr);});wrap.append(t);dialog.append(el('h3','당시와 현재의 지표 비교'),wrap,el('p','240일선은 비교용 추가 지표이며 현재 모델의 가중치에 포함되지 않습니다. 거래일 달력·경제자료 최초 이용가능 시점 미검증.'));
   if(!sample)addCaseVolume(dialog,d,[...t.rows[rows.findIndex(r=>r[0]==='거래량')].cells].slice(1));
   for(const [label,env] of [['과거',d.caseEnvironment],['현재',d.currentEnvironment]]){
    const held=[(!env||env.dailyHeld)&&'일별 지표',(!env||env.monthlyHeld)&&'M2'].filter(Boolean);
    if(held.length)dialog.append(el('p',label+' · '+held.join(', ')+' 표시 보류 · 자료 또는 날짜 누락, 날짜 순서 오류, 기준일 이후 자료는 사용하지 않습니다.'));
   }
   const href=overviewPatternLink(d,{sample});
   if(href){
    const research=el('a','유사패턴에서 같은 날짜 다시 찾기');
    research.href=href;research.id='moCasePattern';research.target='_blank';research.rel='noopener noreferrer';
    dialog.append(research,el('p','같은 시세 파일을 직접 선택한 뒤 최대 40년 범위에서 2000년 이후를 다시 검색합니다. 과거 구간과 후속 종료일까지 일치할 때만 같은 날짜 후보로 표시합니다. 순위와 분석 조건은 달라질 수 있습니다.'));
   }else if(!sample)dialog.append(el('p','유사패턴에서 지원하는 기간과 날짜가 맞지 않아 재검색을 보류합니다.'));
   const link=el('a','공동 지식센터 열기');link.href='knowledge-center.html';link.target='_blank';link.rel='noopener noreferrer';dialog.append(el('h3','관련 연구자료'),el('p','합성 공동자료의 지수와 과거 사례 기준일까지의 등록·발표일 조건을 연결합니다. 사건 의미 일치나 실제 당시 지식 보유 여부는 검증하지 않습니다.'),link);
   attachSharedLookup(link,'08',{ticker:d.ticker,cutoff:r.end,triggerId:'moCaseKnowledge'});
   document.body.append(dialog);
   close.onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
   mountEventRange(comparison,d.comparison,[
    {key:'historical',label:'과거 사례',color:'#e9b66e'},
    {key:'current',label:'현재 비교 구간',color:'#80b6ff'}
   ],{
    title:'기준 종가 100 비교',markers:[{date:'D0',label:'비교 기준'}],
    onSelect:x=>{point.textContent=x.date+' · 과거 '+x.pastDate+' / 현재 '+(x.currentDate??'관측 없음');}
   },{
    coordinateMode:'ordered',coordinateLabel:'비교 관측점',renderChart:anchoredRangeRenderer('D0'),
    description:'표시 구간을 바꿔도 기준 종가 100은 D0에 고정됩니다. D+는 과거 사례만 표시합니다.'
   });
   mountEventRange(actual,d.actual,[
    {key:'close',label:sample?'가상 종가':'관측 종가'},
    ...CASE_MA_PERIODS.map(n=>({key:'ma'+n,label:n+'일선'}))
   ],{
    title:'과거 사례 종가 및 이동평균 (포인트)',researchDates:true,
    markers:[{date:r.end,label:'과거 비교 종료일'}]
   },{
    renderChart:anchoredRangeRenderer(r.end,sample?null:visible=>statementTracker(visible,{
     ticker:d.ticker,through:d.actual.at(-1).date,prices:d.actual
    })),
    description:'과거 종가와 이동평균의 표시 범위만 바뀝니다. 사례 종료일과 계산된 이동평균은 유지됩니다.'
   });
   close.focus();
  }catch{status.textContent='선택 사례 자료 검증 실패 · 다른 사례 또는 자료 확인';}
 };
}

function addCaseVolume(dialog,d,cells){
 const panel=el('details');panel.id='moCaseVolume';panel.style.overflowWrap='anywhere';
 panel.append(el('summary','과거와 현재 거래량 비교'),
  el('p',researchIndexLabel(d.ticker)+' · '+d.caseRef.end+' 및 '+d.currentEnd+' 종가가 모두 같은 CSV만 사용합니다. Date,Close,Volume 순으로 현재 기준일까지 입력하세요. 거래량 정의와 단위는 두 날짜에 동일해야 합니다.'));
 const field=(title,type='text')=>{
  const label=el('label',title),input=el('input');input.type=type;
  label.append(input);panel.append(label);return input;
 };
 const source=field('자료 출처'),definition=field('거래량 정의'),unit=field('단위');
 const consent=field(researchIndexLabel(d.ticker)+' 자료 및 이용조건 확인','checkbox'),file=field('거래량 CSV','file');
 file.accept='.csv';file.disabled=true;
 const status=el('p');status.setAttribute('role','status');
 const clear=el('button','거래량 연결 해제');clear.type='button';
 panel.append(clear,status);dialog.append(panel);
 let revision=0;
 function reset(){
  ++revision;file.value='';file.disabled=!consent.checked;
  status.textContent='거래량 미연결';
  for(const cell of cells)cell.textContent='미확인';
 }
 for(const input of [source,definition,unit])input.oninput=reset;
 consent.onchange=reset;
 clear.onclick=()=>{source.value=definition.value=unit.value='';consent.checked=false;reset();};
 dialog.addEventListener('close',reset,{once:true});
 file.onchange=async()=>{
  const f=file.files[0];reset();const token=revision;
  try{
   if(!f||f.size>4000000||!consent.checked)throw Error('파일과 이용조건을 확인하세요.');
   const raw=await f.text();
   if(token!==revision||!dialog.open||!consent.checked)return;
   const r=compareCaseVolume(d,raw,{ticker:d.ticker,consent:true,source:source.value,volumeDefinition:definition.value,volumeUnit:unit.value});
   const value=v=>v===null?'미확인':v.toLocaleString('ko-KR',{maximumSignificantDigits:15})+' '+r.unit;
   r.rows.forEach((x,i)=>{cells[i].textContent=value(x.volume);});
   status.textContent=r.source+' · '+r.definition+' · 과거 대비 현재 변화율 '+fmt(r.changePct)+' · 직전 20개 관측 평균 대비 변화율은 과거 '+fmt(r.rows[0].changePct)+' / 현재 '+fmt(r.rows[1].changePct)+' · 원자료와 거래일 미검증 · 모델 미반영';
  }catch(e){if(token===revision)status.textContent='비교 보류 · '+e.message;}
 };
 reset();
}

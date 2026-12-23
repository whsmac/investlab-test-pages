import {researchIndexLabel,researchModelLabel} from './phase2-research-display.mjs';
import {compareForecastSnapshots} from '../analysis/phase2-forecast-snapshot-audit.mjs';
const el=(root,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;root.append(e);return e;};
const labels={unchanged:'동일',changed:'변경',missing:'누락',added:'추가'};
export function mountForecastSnapshotAudit(root,{getSource}){
 const panel=el(root,'details');panel.id='fvSnapshotAudit';el(panel,'summary','이전 예측 원본과 현재 파일 비교 (로컬)');
 el(panel,'p','현재 불러온 파일과 이전에 직접 보존한 파일을 비교합니다. 최초·수정 버전의 내용 변경, 누락, 추가 및 관측값 변경을 분리합니다. 두 파일의 실제 생성 순서·독립 원본·영구 보존은 증명하지 않습니다.');
 const cl=el(panel,'label',' 이전 파일 이용조건 및 로컬 비교 확인');const consent=document.createElement('input');consent.id='fvSnapshotConsent';consent.type='checkbox';cl.prepend(consent);
 const file=el(el(panel,'label','이전 예측 JSON'),'input');file.id='fvSnapshotFile';file.type='file';file.accept='.json,application/json';
 const clearButton=el(panel,'button','이전 파일 비교 지우기');clearButton.id='fvSnapshotClear';clearButton.type='button';
 const status=el(panel,'p');status.id='fvSnapshotStatus';status.setAttribute('role','status');
 const output=el(panel,'div');output.id='fvSnapshotResult';let epoch=0;
 function reset(){++epoch;file.value='';output.replaceChildren();status.textContent='이전 파일 미연결 · 실제 검증 0건';file.disabled=!consent.checked||!getSource();}
 function sourceChanged(){consent.checked=false;reset();consent.disabled=!getSource();}
 consent.onchange=reset;clearButton.onclick=()=>{consent.checked=false;reset();};
 const count=x=>'동일 '+x.counts.unchanged+' · 변경 '+x.counts.changed+' · 누락 '+x.counts.missing+' · 추가 '+x.counts.added;
 function render(r){status.textContent='로컬 파일 대조 · 실제 검증 0건';
  el(output,'p','예측 버전: '+count(r.forecast));el(output,'p','최초 버전 동일 '+r.retainedFirstCount+'/'+r.priorFirstCount+'건 · '+(!r.forecast.priorCount?'이전 예측 없음':r.priorForecastContentRetained?'이전 예측 내용과 일치':'이전 예측 변경 또는 누락'));
  for(const m of r.modes)el(output,'p',(m.mode==='declared-issued'?'선언 발행':'과거 모의예측')+' · '+count({counts:m}));
  const audit=r.lineage;
  const summary=el(output,'p','기존 전체 버전 보존 후 수정 '+audit.extended+'개 계열 · 수정본 '+audit.preservedExtensions+'건 · 신규 계열 '+audit.newSeries+'개 · 변경·누락 '+audit.conflicts+'개 · 발행 구분 변경 '+audit.modeChanges+'개');
  summary.dataset.seriesAudit='true';
  const mode=x=>x==='historical-simulation'?'과거 모의':x==='declared-issued'?'선언 발행':'없음';
  const state={new:'신규 계열',missing:'계열 누락',rewritten:'기존 버전 변경',shortened:'후속 버전 누락',extended:'기존 버전 보존 후 수정'};
  const history=el(output,'details');history.id='fvSeriesChanges';
  el(history,'summary','계열별 보존 여부와 추가된 모델 버전');
  el(history,'p','파일 간 내용만 비교합니다. 입력한 발행·기록 시각과 모델 변경 시점은 독립 검증 전입니다.');
  for(const x of audit.series.filter(x=>x.status!=='same').sort((a,b)=>Number(b.modeChanged)-Number(a.modeChanged))){
   const item=el(history,'details');
   el(item,'summary',x.seriesId+' · '+state[x.status]+' · 버전 수 '+x.priorVersions+' → '+x.currentVersions+' · '+mode(x.priorMode)+' → '+mode(x.currentMode));
   if(x.modeChanged)el(item,'p','발행 구분 변경 · 실제 발행 증거로 사용할 수 없습니다.');
   for(const v of x.additions){
    const model=v.previousModelVersion===null?v.modelVersion:v.previousModelVersion+' → '+v.modelVersion;
    el(item,'p','v'+v.version+' · 모델 '+model+' · 발행 '+v.issuedAt+' · 기록 '+v.recordedAt+(v.parametersChanged?' · 설정 변경':'')+(v.inputChanged?' · 입력 변경':''));
    if(v.path){
     const p=v.path,d=el(item,'details');d.dataset.revisionPath='true';
     el(d,'summary','v'+(v.version-1)+' → v'+v.version+' · 목표값 차이 '+signed(p.targetDelta)+' · 공통 '+p.common.length+'일');
     el(d,'p','직전 예측 대비 상향 '+p.up+' · 하향 '+p.down+' · 유지 '+p.flat+'일');
     el(d,'p','수정 발행일(UTC)까지 제외 '+p.elapsed+'일 · 이후 직전 버전에만 '+p.priorOnly+'일 · 수정본에만 '+p.currentOnly+'일. 공통 날짜만 비교하며 실제 성과 평가는 포함하지 않습니다.');
     pointList(d,p.common);
    }
   }
  }
  el(output,'p','관측값 별도: '+count(r.observation));
  renderModelChanges(output,r.modelChanges,mode);
  renderPathEdits(output,r.pathEdits);
  renderImpact(output,r.impact);
  for(const [key,label] of [['forecast','예측 버전 차이'],['observation','관측 자료 차이']]){const d=el(output,'details');el(d,'summary',label);const changed=r[key].audit.filter(x=>x.status!=='unchanged');for(const x of changed.slice(0,100))el(d,'p',(key==='forecast'?x.seriesId+' v'+x.version+' · '+x.mode:researchIndexLabel(x.ticker)+' '+x.date)+' · '+labels[x.status]+(x.changedFields.length?' · 변경 필드 '+x.changedFields.join(', '):''));if(!changed.length)el(d,'p','차이 없음');if(changed.length>100)el(d,'p','처음 100건 표시');}
 }
 file.onchange=async()=>{const f=file.files[0],source=getSource();reset();const token=epoch;try{if(!consent.checked||!source||!f||f.size>6000000)throw Error('이전 파일 및 이용조건 확인');const prior=JSON.parse(await f.text());if(token!==epoch||!consent.checked||getSource()?.packet!==source.packet)return;render(compareForecastSnapshots(prior,source.packet,{consent:true,asOf:source.asOf}));}catch(e){if(token===epoch)status.textContent='비교 보류: '+e.message;}};
 sourceChanged();return {sourceChanged};
}

function renderImpact(root,rows){
 if(!rows.length)return;
 const box=el(root,'details');box.id='fvObservationImpact';box.style.overflowWrap='anywhere';
 const issued=rows.filter(x=>x.mode==='declared-issued').length;
 el(box,'summary','같은 예측 버전의 관측자료 변경 · 선언 발행 '+issued+'건 · 과거 모의 '+(rows.length-issued)+'건');
 el(box,'p','이전 파일 → 현재 파일 순서로 같은 검토 시각을 적용합니다. 기간 수가 아닌 예측 버전 수이며 모델 개선으로 해석하지 않습니다.');
 const status={baseline:'기준 종가 또는 가용시각 불일치',pending:'목표일 미종료',missing:'목표 종가 미입력',retrospective:'실제값 공개 이후 기록',invalid:'수치 범위 초과',available:'대조 가능'};
 const field={availableAt:'가용시각',sourceRef:'출처',close:'종가'};
 const change=x=>x.status==='changed'?x.changedFields.map(k=>field[k]).join('·')+' 변경':labels[x.status];
 const show=x=>x===null?'미입력':String(x);
 const fmt=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:6});
 const more=el(box,'button','다음 20건');more.type='button';
 let offset=0;
 function page(){
  more.remove();
  for(const x of rows.slice(offset,offset+20)){
   const node=el(box,'article');node.dataset.impactMode=x.mode;
   el(node,'strong',(x.mode==='declared-issued'?'선언 발행':'과거 모의')+' · '+researchIndexLabel(x.ticker)+' · '+x.seriesId+' v'+x.version);
   if(x.baseChange)el(node,'p',x.baseDate+' 기준 '+change(x.baseChange)+' · '+show(x.before.base)+' → '+show(x.after.base));
   if(x.targetChange)el(node,'p',x.targetDate+' 목표 '+change(x.targetChange)+' · '+show(x.before.close)+' → '+show(x.after.close));
   if(x.errorChange===null)el(node,'p',status[x.before.status]+' → '+status[x.after.status]+' · 오차 차이 미산출');
   else el(node,'p','절대오차 '+fmt(x.before.error)+' → '+fmt(x.after.error)+'%p · 방향 '+(x.before.hit?'일치':'불일치')+' → '+(x.after.hit?'일치':'불일치'));
   if(x.flatComparison){
    const g=x.flatComparison;
    const label=n=>n===0?'동률':(n>0?'모델 우세 ':'보합 우세 ')+Math.abs(n).toLocaleString('ko-KR',{maximumSignificantDigits:6})+'%p';
    el(node,'p','보합 예측과의 절대오차 비교 · '+label(g.before)+' → '+label(g.after)+(g.reversal?' · 관측 정정으로 우열 역전':''));
   }
  }
  offset+=20;if(offset<rows.length)box.append(more);
 }
 more.onclick=page;page();
}

function renderPathEdits(root,edits){
 if(!edits.length)return;
 const panel=el(root,'details');panel.id='fvPathEdits';
 el(panel,'summary','기존 예측 경로 변경 '+edits.length+'건 · 비교 보류 '+edits.filter(x=>x.blocked.length).length+'건');
 el(panel,'p','이전 파일 → 현재 파일 순서입니다. 새로 추가한 수정 버전은 제외합니다.');
 const names={ticker:'지수',modelId:'모델',mode:'발행 구분',baseDate:'기준일',baseClose:'기준 종가',targetDate:'목표일'};
 const kind={added:'추가',removed:'삭제',modified:'변경'};
 for(const x of edits){
  const d=el(panel,'details');
  el(d,'summary',x.seriesId+' · '+(x.version===1?'최초':'수정')+' v'+x.version+' · '+(x.blocked.length?'비교 보류':researchIndexLabel(x.ticker)+' · '+x.changes.length+'일 변경'));
  if(x.blocked.length){el(d,'p',x.blocked.map(k=>names[k]).join('·')+' 변경으로 수치 비교 보류');continue;}
  pointList(d,x.changes,kind);
 }
}

const signed=value=>(value>0?'+':'')+Number(value.toPrecision(12));
function pointList(d,rows,kind){
  const list=el(d,'ol'),more=el(d,'button','다음 20건 보기');more.type='button';
  let cursor=0;
  function append(){
   for(const c of rows.slice(cursor,cursor+20)){
    const delta=c.delta===null?'':' · 차이 '+signed(c.delta);
    el(list,'li',c.date+' · '+(c.target?'목표일':'중간일')+(kind?' '+kind[c.kind]:'')+' · '+(c.from??'없음')+' → '+(c.to??'없음')+delta);
    cursor++;
   }
   more.hidden=cursor>=rows.length;
  }
  more.onclick=append;
  d.ontoggle=()=>{if(d.open&&!cursor)append();};
 }

function renderModelChanges(root,rows,mode){
 if(!rows.length)return;
 const d=el(root,'details');d.id='fvModelChanges';d.style.overflowWrap='anywhere';
 const labels={settings:'버전명 유지·설정 변경',label:'버전명 변경·설정 유지',both:'버전명과 설정 변경'};
 el(d,'summary','모델 변경 이력 '+rows.length+'건 · 이번에 추가 '+rows.filter(x=>x.appended).length+'건');
 el(d,'p','기존 버전이 모두 일치하는 계열에서 직전 수정 단계와 비교합니다. 설정은 파일의 식별값으로 대조합니다. 발행 시각은 실제 모델 적용일을 증명하지 않습니다.');
 const filter=el(d,'select');filter.setAttribute('aria-label','모델 변경 유형');
 for(const [value,label] of Object.entries({all:'전체 변경',...labels}))el(filter,'option',label).value=value;
 const list=el(d,'ol'),more=el(d,'button','다음 20건 보기');more.type='button';
 let chosen=[],cursor=0;
 function append(){
  for(const x of chosen.slice(cursor,cursor+20)){
   const li=el(list,'li',researchIndexLabel(x.ticker)+' · '+x.seriesId+' v'+x.version+' · '+mode(x.mode)+(x.appended?' · 이번에 추가':' · 기존 기록'));
   el(li,'p',researchModelLabel(x.modelId)+' · '+x.from+' → '+x.to+' · '+labels[x.kind]+(x.inputChanged?' · 입력 변경':' · 입력 유지'));
   el(li,'p','발행 '+x.issuedAt+' · 기록 '+x.recordedAt);
   cursor++;
  }
  more.hidden=cursor>=chosen.length;
 }
 function refresh(){
  list.replaceChildren();cursor=0;
  chosen=rows.filter(x=>filter.value==='all'||x.kind===filter.value);
  if(!chosen.length)el(list,'li','해당 변경 없음');
  append();
 }
 filter.onchange=refresh;more.onclick=append;refresh();
}

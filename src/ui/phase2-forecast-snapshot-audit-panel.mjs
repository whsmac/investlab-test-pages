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
  el(output,'p','관측값 별도: '+count(r.observation));
  for(const [key,label] of [['forecast','예측 버전 차이'],['observation','관측 자료 차이']]){const d=el(output,'details');el(d,'summary',label);const changed=r[key].audit.filter(x=>x.status!=='unchanged');for(const x of changed.slice(0,100))el(d,'p',(key==='forecast'?x.seriesId+' v'+x.version+' · '+x.mode:x.ticker+' '+x.date)+' · '+labels[x.status]+(x.changedFields.length?' · 변경 필드 '+x.changedFields.join(', '):''));if(!changed.length)el(d,'p','차이 없음');if(changed.length>100)el(d,'p','처음 100건 표시');}
 }
 file.onchange=async()=>{const f=file.files[0],source=getSource();reset();const token=epoch;try{if(!consent.checked||!source||!f||f.size>6000000)throw Error('이전 파일 및 이용조건 확인');const prior=JSON.parse(await f.text());if(token!==epoch||!consent.checked||getSource()?.packet!==source.packet)return;render(compareForecastSnapshots(prior,source.packet,{consent:true,asOf:source.asOf}));}catch(e){if(token===epoch)status.textContent='비교 보류: '+e.message;}};
 sourceChanged();return {sourceChanged};
}

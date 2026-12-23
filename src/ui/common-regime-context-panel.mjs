import {researchPeriodLabel,normalizeResearchIndex} from '../analysis/phase2-common-contracts.mjs';
import {researchModelDefinition} from '../analysis/phase2-model-definitions.mjs';
import {patternReopenLink} from '../analysis/pattern-reopen-context.mjs';
import {reviewRegimeContext,combineRegimeProducerPackets} from '../analysis/shared-regime-context-review.mjs';
const model=id=>{const d=researchModelDefinition(id);return d?d.label+' ('+d.id+')':id+' (명칭 확인 필요)';};
const index=id=>({NDX:'나스닥100 (NDX)',SPX:'S&P500 (SPX)'})[normalizeResearchIndex(id)]??id;
const period=n=>{const label=researchPeriodLabel(n);return label?label+' ('+n+'관측일)':n+' 관측일';};
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function attachRegimeContextReview(dialog){
 const root=el('details');root.id='caRegimeContext';root.append(el('summary','시장 국면·유사사례·예측성과 검토'),el('p','09·10번 참고자료와 11번 이벤트, 12번 예측 사례의 지수 및 날짜를 비교합니다. 개별 09번 사례와 12번 예측 버전을 펼쳐 확인할 수 있습니다. 기존 묶음 JSON 하나 또는 11번 이벤트와 09·10·12번에서 저장한 개별 JSON 여러 개를 함께 선택하세요. 합성 연구용이며 국면 전환을 확정하지 않습니다.'));
 const consent=el('input');consent.type='checkbox';consent.id='rgConsent';const label=el('label',' 합성 자료 이용조건 확인');label.prepend(consent);
 const file=el('input');file.type='file';file.id='rgFile';file.multiple=true;file.style.maxWidth='100%';file.accept='.json,application/json';const fl=el('label','국면 연구 JSON (여러 개 선택 가능)');fl.append(file);
 const run=el('button','관련 근거 확인');run.type='button';run.id='rgRun';
 const clear=el('button','자료 지우기');clear.type='button';clear.id='rgClear';
 const status=el('p','국면 연구자료 미연결');status.id='rgStatus';status.setAttribute('role','status');
 const out=el('div');out.id='rgResults';root.append(label,fl,run,clear,status,out);dialog.append(root);
 let epoch=0;function invalidate(){epoch++;out.replaceChildren();status.textContent='국면 연구자료 미연결';file.disabled=!consent.checked;run.disabled=!consent.checked||!file.files.length;}
 function reset(){file.value='';invalidate();}
 consent.onchange=reset;file.onchange=invalidate;clear.onclick=()=>{consent.checked=false;reset();};dialog.addEventListener('close',reset,{once:true});
 run.onclick=async()=>{invalidate();const g=epoch;try{const files=[...file.files];if(!consent.checked||!files.length||files.length>118||files.reduce((n,f)=>n+f.size,0)>2000000)throw Error('파일 수·크기 및 이용조건 확인');run.disabled=true;const packets=await Promise.all(files.map(async f=>JSON.parse(await f.text())));if(g!==epoch||!dialog.open||!consent.checked)return;const p=combineRegimeProducerPackets(packets,{consent:true});const r=reviewRegimeContext(p,{asOf:new Date().toISOString(),consent:true});status.textContent='시장 이벤트 '+r.rows.length+'건 · 실제 국면 판단 보류';
 for(const row of r.rows){const a=el('article');a.append(el('h4',index(row.event.ticker)+' · '+row.event.title),el('p','관측 '+row.event.observationDate+' · 확인 '+row.event.confirmationDate+' · 전환 미검증'));
 const t=row.contextTiming;
 const phase={before:'관측 전',during:'관측일부터 확인일까지',after:'확인 후',simulation:'과거 모의'};
 a.append(el('p','09·10 연결 자료 기준일 · 관측 전 '+t.before+'건 · 관측일부터 확인일까지 '+t.during+'건 · 확인 후 '+t.after+'건'),
  el('p','연결 항목 수이며 당시 공개 여부와 독립성은 미확인입니다.'));
 if(row.referencePairs.length){
  const pairs=el('details');pairs.className='rgReferencePairs';
  pairs.append(el('summary','09·10 동일 조건 대조 '+row.referencePairs.length+'건 · 불일치 '+row.referencePairs.filter(x=>x.status==='conflict').length+'건'),
   el('p','지수·기준일·기간·모델이 같은 요약끼리 비교합니다. 원자료의 독립성을 확인할 수 없어 표본 수를 합산하지 않습니다.'));
  for(const pair of row.referencePairs){
   const {pattern:p,longTerm:l}=pair;
   const why=[pair.countDiffers?'사례 수':'',pair.medianDiffers?'중앙값':''].filter(Boolean);
   pairs.append(el('h5',p.asOf+' · '+period(p.horizon)+' · '+model(p.model)),
    el('p','09번 '+p.matchCount+'개 / '+p.historicalMedianPct+'% · 10번 '+l.matchCount+'개 / '+l.historicalMedianPct+'%'),
    el('p',why.length?why.join('·')+' 불일치 · 결합 판단 보류':'요약값 일치 · 독립 근거 미확인'));
  }
  a.append(pairs);
 }
 for(const x of row.relatedRefs){const v=x.reference;a.append(el('p',x.module+'번 선언 · '+model(v.model)+' · '+v.asOf+' · '+period(v.horizon)+' · 사례 '+v.matchCount+'개 · 중앙값 '+v.historicalMedianPct.toFixed(2)+'% · '+(x.timing==='before-observation'?phase.before:x.timing==='after-confirmation'?phase.after:phase.during)+' · 당시 가용시점 미확인'));}for(const x of row.relatedPatterns){
 const v=x.packet.case,s=v.selected,d=el('details');d.className='rgPatternCase';
 d.append(el('summary','09번 개별 사례 · '+v.queryEnd+' · '+s.rank+'/'+v.matchCount+'위'),el('p','비교 구간 '+v.queryStart+' ~ '+v.queryEnd+' · 검색 시작 '+v.searchFrom),el('p','과거 사례 '+s.start+' ~ '+s.end+' · 결과 확인 '+s.outcomeEnd+' · '+period(v.horizon)),el('p','거리 '+s.distancePct.toFixed(2)+'% · 과거 수익률 '+s.forwardReturnPct.toFixed(2)+'% · 최대 낙폭 '+s.maxDrawdownPct.toFixed(2)+'%'),el('p',(x.timing==='after-confirmation'?'이벤트 확인일 이후 비교 구간 종료':x.timing==='before-observation'?'이벤트 관측일 이전 비교 구간 종료':'관측~확인일 내 비교 구간 종료')+' · 당시 자료 가용시점 미확인'));
 if(v.context)for(const k of v.context)d.append(el('p',k.date+' · '+({ 'historical-start':'과거 시작','historical-end':'과거 종료','historical-followup':'과거 결과 확인','current-start':'비교 시작','current-end':'비교 종료'}[k.role])+' · 확보 '+k.availableIndicators+' · 지연 '+k.staleIndicators+' · 미확보 '+k.missingIndicators));
 else d.append(el('p','시점별 위험분야 상세자료 미연결'));
 d.append(el('p','거래일·원본·출처 독립성 미검증 · 사례 수익률은 미래 확률이 아님'));const save=el('button','개별 유사사례 요약 JSON 저장');save.type='button';save.className='rgPatternSave';
 save.onclick=()=>{if(!consent.checked||!dialog.open||g!==epoch||!d.isConnected)return;const url=URL.createObjectURL(new Blob([JSON.stringify(x.packet,null,2)],{type:'application/json'})),link=el('a');link.href=url;link.download='INVESTLAB-pattern-case.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};d.append(save);
 const href=patternReopenLink(x.packet,{asOf:new Date().toISOString(),consent:true});if(href){const link=el('a','09번 선언된 사례 조회 조건 다시 열기');link.href=href;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';d.append(link);}a.append(d);
 }
 if(!row.relatedPatterns.length)a.append(el('p','연관 개별 09번 사례 미확보'));
 for(const g of row.forecastResults){
  const d=el('details');d.className='rgCommonResults';
  const reason=g.status==='nonfinite'?'계산 범위 초과':g.status==='observation-conflict'?'기준가·실측값 또는 출처와 가용 시각 불일치':g.status==='multiple-versions'?'동일 모델의 복수 기록':null;
  d.append(el('summary','12번 모델 비교 · '+g.baseDate+' → '+g.targetDate+' · '+(g.mode==='declared-issued'?'발행 선언':'과거 모의')+' · '+(reason?'비교 보류':g.models.length+'개 모델')),
   el('p','발행 '+g.issuedAt+' · 입력 기준 '+g.inputThrough));
  if(reason)d.append(el('p',reason+' · 개별 사례에서 원본을 확인하세요.'));
  else{
   d.append(el('p','실측 수익률 '+g.actualReturnPct.toFixed(2)+'% · 실측 가용 선언 '+phase[g.outcomePhase]+' (UTC)'));
   const results=el('div');
   function drawModels(strict){
    results.replaceChildren();
    const selected=strict?g.models.filter(m=>m.atIssue&&m.recordPhase==='before'):g.models;
    if(selected.length<2){
     results.append(el('p','조건을 충족한 모델이 2개 미만이어서 비교를 보류합니다.'));
     return;
    }
   for(const m of selected){
     results.append(el('p',model(m.modelId)+' '+m.modelVersion+' · '+m.seriesId+' 버전 '+m.version+' · 예측 '+m.predictedReturnPct.toFixed(2)+'% · 오차 '+m.errorPctPoints.toFixed(2)+'%p · 방향 '+(m.directionMatch?'일치':'불일치')));
     const timing=m.delaySeconds===null?'과거 모의':m.atIssue?'발행·기록 일치':'발행 후 '+m.delaySeconds+'초 뒤 기록';
     results.append(el('p','기록 '+m.recordedAt+' · '+phase[m.recordPhase]+' · '+timing));
    }
   }
   if(g.preEventAtIssueCount!==null){
    const filter=el('input');filter.type='checkbox';
    const label=el('label');label.append(filter,' 관측일 전 발행·기록 일치 모델만 보기 ('+g.preEventAtIssueCount+' / '+g.models.length+'개)');
    filter.onchange=()=>drawModels(filter.checked);
    d.append(label,el('p','UTC 날짜와 입력 시각 기준입니다. 실제 발행 또는 사건 당시 이용 가능 여부는 미확인입니다.'));
   }
   d.append(results);drawModels(false);
   d.append(el('p','동일 관측 기준의 사후 비교입니다. 단일 사례로 모델 순위나 미래 확률을 판단할 수 없습니다.'));
  }
  a.append(d);
 }
 for(const x of row.relatedCases){const v=x.packet.case,d=el('details');d.className='rgForecastCase';d.append(el('summary','12번 · '+model(v.modelId)+' '+v.modelVersion+' · '+v.mode+' · '+v.targetDate+' · 오차 '+x.errorPctPoints.toFixed(2)+'%p'+(x.confirmationAfterTarget?' · 목표일 이후 확인':'')),el('p','사례 '+v.seriesId+' · 버전 '+v.version),el('p','기준일 '+v.baseDate+' · 목표일 '+v.targetDate),el('p','발행 선언 '+v.issuedAt+' · 기록 '+v.recordedAt),el('p','입력 가용 선언 '+v.inputAvailableThrough+' · 실측 가용 선언 '+v.targetAvailableAt),el('p','기준 '+v.baseClose+' · 예측 '+v.predictedClose+' · 실측 '+v.observedClose+' · 오차 '+x.errorPoints.toFixed(2)+' 포인트'),el('p','발행·실측·원본 독립 검증 전'));
 d.append(el('p','UTC 기준 예측 기록 · '+phase[x.recordPhase]+' / 실측 가용 선언 · '+phase[x.outcomePhase]));
 const save=el('button','개별 예측 사례 요약 JSON 저장');save.type='button';save.className='rgForecastSave';
 save.onclick=()=>{if(!consent.checked||!dialog.open||g!==epoch||!d.isConnected)return;const url=URL.createObjectURL(new Blob([JSON.stringify(x.packet,null,2)],{type:'application/json'})),link=el('a');link.href=url;link.download='INVESTLAB-forecast-case.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const link=el('a','12번 개별 사례 원본 대조 열기');link.href='model-review.html#fvCaseRecall';link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';d.append(save,link,el('p','사례 JSON과 별도 예측·관측 파일을 직접 선택해야 합니다. URL에 사례 식별자·값은 전달하지 않습니다.'));a.append(d);}
 if(!row.relatedCases.length)a.append(el('p','연관 12번 상세 사례 미확보'));
 for(const x of row.relatedLongScenarios){
  const c=x.context,d=el('details');d.className='rgLongScenario';
  d.append(el('summary','10번 가상 전망 · '+c.baseDate+' · '+c.months+'개월'),el('p','전망 '+c.id+' · '+index(c.ticker)+' · UTC 기준 '+c.cutoff),el('p','당시 선언 지수 가정: 낙관 '+c.indexAssumptions.optimistic+'% · 기준 '+c.indexAssumptions.base+'% · 비관 '+c.indexAssumptions.pessimistic+'%'),el('p',(x.timing==='after-confirmation'?'이벤트 확인일 이후 기준일':x.timing==='before-observation'?'이벤트 관측일 이전 기준일':'관측~확인일 내 기준일')+' · 당시 자료 가용시점 독립 검증 전'));
  const labels={'used':'활용 선언','not-used':'미활용 선언',upward:'상향 근거',downward:'하향 근거',mixed:'상충 근거',uncertainty:'불확실성',none:'영향 없음'};
  for(const r of x.rows)d.append(el('p','연구 '+r.researchId+' v'+r.version+' · 사건 '+r.event.date+' · '+labels[r.disposition]+' · '+labels[r.impact]+' · 당시 선언 근거 '+r.evidenceCount+'건'));
  d.append(el('p','최신 연구기록 미연결 · 실제 전망·발행·미래 확률이 아니며 원래 가정 자동 변경 없음'));
  const save=el('button','가상 전망 참조 전체 스냅샷 JSON 저장');save.type='button';save.className='rgLongSave';
  save.onclick=()=>{if(!consent.checked||!dialog.open||g!==epoch||!d.isConnected)return;const url=URL.createObjectURL(new Blob([JSON.stringify(x.packet,null,2)],{type:'application/json'})),link=el('a');link.href=url;link.download='INVESTLAB-forecast-reference.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);};
  const link=el('a','10번 기존 전망 참조 다시 열기');link.href='long-risk-research.html#forecastReferences';link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';d.append(el('p','저장 파일은 기준시각 연구 스냅샷 전체를 포함합니다. 합성 자료만 사용하며 자동 전달되지 않습니다.'),save,link);a.append(d);
 }
 if(!row.relatedLongScenarios.length)a.append(el('p','연관 10번 가상 전망 참조 미확보'));out.append(a);}
 out.append(el('p','사례 중앙값은 미래 확률이 아님 · 인과관계 및 실제 전환 미검증 · 실제 알림 없음'));for(const [name,href] of [['09 유사패턴','pattern-research.html'],['10 중장기 전망','long-risk-research.html'],['11 이벤트 연구','market-inflection-research.html'],['12 예측성과','model-review.html']]){const a=el('a',name);a.href=href;a.target='_blank';a.rel='noopener noreferrer';const line=el('p');line.append(a);out.append(line);}
 }catch(e){if(g===epoch)status.textContent='검토 보류: '+e.message;}finally{if(g===epoch)run.disabled=!consent.checked||!file.files.length;}};
 invalidate();
}

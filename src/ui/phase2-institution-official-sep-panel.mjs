import {renderInstitutionBlsVintages} from './phase2-institution-bls-vintage-panel.mjs';
import {mountPrivateSepEventReference} from './phase2-private-sep-event-reference-panel.mjs';
import {renderSepHistoricalErrorRanges} from './phase2-sep-historical-error-ranges-panel.mjs';
import {renderSepInflationPolicy} from './phase2-sep-inflation-policy-panel.mjs';
import {renderInvestmentVintageStudy} from './phase2-weo-investment-vintage-panel.mjs';
import {historicalInstitutionGdp} from '../analysis/phase2-institution-gdp-history.mjs';
import {historicalWeoUnemployment} from '../analysis/phase2-weo-unemployment-history.mjs';
import {historicalSepUnemployment} from '../analysis/phase2-sep-unemployment-history.mjs';
import {mountSepRevisionHistory} from './phase2-sep-revision-history-panel.mjs';
import {officialSepDots} from '../analysis/phase2-official-sep-dots.mjs';
import {officialSepTable1,SEP_METRICS} from '../analysis/phase2-official-sep-table1.mjs';
const add=(parent,tag,value='')=>{const node=document.createElement(tag);node.textContent=value;parent.append(node);return node;};
export function mountOfficialSep(tab,anchor){
 const panel=document.createElement('section');panel.id='institutionOfficialSep';anchor.after(panel);
 add(panel,'h2','확보한 기관 전망 · 연준 FOMC SEP (거시경제)');
 add(panel,'p','연준 참가자 전망 중앙값이며 위원회 확정 계획·주가지수 전망·실제 성과가 아닙니다. 공표문 명시 시각 기준이며 실제 최초 게시 시각은 미확인입니다.');
 const label=add(panel,'label','연구 기준시각 (UTC ISO) '),cutoff=add(label,'input');cutoff.type='text';cutoff.value=new Date().toISOString();cutoff.autocomplete='off';
 const root=add(panel,'div');root.setAttribute('aria-live','polite');
 mountSepRevisionHistory(panel,tab,cutoff);
 mountPrivateSepEventReference(panel,{cutoff,tab,active:()=>!panel.hidden});
 const fmt=v=>v===null?'미제공':Array.isArray(v)?v.map(x=>x.toFixed(1)).join('~'):v.toFixed(1);
 function render(){
  panel.hidden=!['comparison','monetary','collection','performance'].includes(tab.value);
  root.replaceChildren();if(panel.hidden)return;
  try{
   const releases=officialSepTable1(cutoff.value.trim());
   if(tab.value==='collection'){const w=historicalWeoUnemployment(cutoff.value.trim());add(root,'p','확보 '+releases.length+'개 SEP 공식 발표 · IMF WEO 과거 연간 실업률 표 B1 선택 셀 '+w.releaseCount+'개 발표 · 다른 기관 미확보는 전망 미발표를 뜻하지 않습니다.');return;}
   if(tab.value==='performance'){
    add(root,'p','2026년 확보 SEP '+releases.length+'개 발표 · 실제 결과·동일 기준 평가표 및 복수 기관 성과 전체 검증 전. 전망 수정은 예측성과가 아닙니다.');
    const history=historicalSepUnemployment(cutoff.value.trim()),box=add(root,'section');box.id='sepHistoricalUnemployment';
    add(box,'h3','과거 SEP 실업률 전망 · 실제 Q4 평균 대조');
    add(box,'p','공식 표 1의 선택 전망과 기존 BLS 월별 발표값으로 현재 사후 연구. 발표일 다음 UTC일 06:00 이후만 표시(실측 최초 가용 시각 아님). 같은 목표연도의 여러 수정 발표는 독립 성과 표본이 아닙니다.');
    const link=(parent,label,url)=>{const a=add(parent,'a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';};
    const value=n=>(n/10).toFixed(1);
    add(box,'p','표시 전망 '+history.releaseCount+'개 발표 · 실제 결과 대조 가능 목표연도 '+history.evaluatedTargets+'개 · 자체 및 다기관 성과 미검증');
    for(const t of history.targets){
     const d=add(box,'article');d.dataset.sepHistoricalYear=t.year;
     add(d,'h4',t.year+'년 Q4');
     add(d,'p',t.status==='retrospective-complete'?'실제 월별 발표값 평균 약 '+t.meanPercent.toFixed(3)+'% · 전망 표기 정밀도로 '+value(t.actualTenths)+'%':t.status==='missing-month'?'공식 미발표 월 포함 · 분기 평균·오차 평가 보류':'월별 발표 대기 · 분기 평균·오차 평가 보류');
     for(const m of t.months){const p=add(d,'p',m.month+' · '+(m.state==='published-headline'?value(m.value)+'%':m.state==='not-published'?'미발표':'기준시각 이전 확인 불가'));if(m.url)link(p,' · BLS '+m.releaseDate,m.url);}
     for(const f of t.forecasts){
      const p=add(d,'p',f.date+' · 중앙값 '+value(f.median)+'% · 중앙경향 '+f.central.map(value).join('~')+'% · 범위 '+f.range.map(value).join('~')+'%'+(f.errorTenths===null?' · 오차 평가 보류':' · 오차(전망−실제) '+(f.errorTenths>0?'+':'')+value(f.errorTenths)+'%p · 중앙경향 '+(f.centralHit?'포함':'벗어남')+' · 범위 '+(f.rangeHit?'포함':'벗어남')+(f.precisionSensitive?' · 반올림 경계 민감':'')));
      p.dataset.sepHistoricalForecast=f.date;link(p,' · 연준 표 1',f.url);
     }
    }
    const w=historicalWeoUnemployment(cutoff.value.trim()),weo=add(root,'section');weo.id='weoHistoricalUnemployment';
    add(weo,'h3','IMF WEO · 미국 연간 실업률 전망');
    add(weo,'p','IMF 공식 WEO 표 B1 1쪽의 선택 자료. 연간 기준이며 위 SEP 4분기 평균과 동일 표본으로 비교하지 않습니다. 당시 최초 가용시각 및 독립적 예측 기여도 미검증. 발표일 다음 UTC일 06:00 이후 표시.');
    for(const t of w.targets){
     const d=add(weo,'article');d.dataset.weoHistoricalYear=t.year;add(d,'h4',t.year+'년 연간');
     if(t.historical){const p=add(d,'p','IMF 후속 발표의 과거 값 '+value(t.historical.value)+'%');link(p,' · IMF '+t.historical.date+' 표 B1',t.historical.url);}
     else add(d,'p','후속 과거 값 확인 전 · 오차 평가 보류');
     for(const f of t.forecasts){const p=add(d,'p',f.date+' · 전망 '+value(f.value)+'%'+(f.errorTenths===null?' · 오차 평가 보류':' · IMF 후속값 대비 오차 '+(f.errorTenths>0?'+':'')+value(f.errorTenths)+'%p'));p.dataset.weoForecast=f.date;link(p,' · IMF 표 B1',f.url);}
    }
    const b=add(weo,'details');add(b,'summary','기존 BLS 2024년 월별 자료 대조');
    add(b,'p',w.blsMeanPercent===null?'12개월 전체 발표 대기':'월별 발표치 단순 평균 약 '+w.blsMeanPercent.toFixed(3)+'% · 0.1% 단위 '+value(w.blsRoundedTenths)+'%'+(w.roundedMatch===null?'':w.roundedMatch?' · IMF 후속 연간 값과 표시 정밀도 일치':' · IMF 후속 연간 값과 표시 정밀도 불일치')+' · 별도 공식 연간 통계값은 아님');
    for(const m of w.blsMonths){const p=add(b,'p',m.month+' · '+value(m.value)+'%');link(p,' · BLS '+m.releaseDate,m.url);}
    const gdp=historicalInstitutionGdp(cutoff.value.trim()),g=add(root,'section');g.id='institutionHistoricalGdp';
    add(g,'h3','SEP·IMF WEO · 미국 실질 GDP 동일 목표기간 대조');
    add(g,'p','Q4/전년 Q4 성장률만 비교 (연간 평균 제외). 게시일 다음 UTC일 06:00 이후 표시. 선택 판본이며 전체 발표 일정 및 실측 최초 가용시각 미확인.');
    add(g,'p','공통 결과 대조 가능 '+gdp.evaluatedTargets+'개 목표연도 · 선택 발표쌍 '+gdp.matchedSnapshots+'개 (같은 목표 반복, 독립 표본 아님). 발표일 차이·발표 당시 정보 차이가 있어 기관 우열·자체 모델 기여도로 해석하지 않습니다.');
    const err=n=>n===null?'오차 평가 보류':(n>0?'+':'')+value(n)+'%p';
    for(const t of gdp.targets){
     const a=add(g,'article');a.dataset.institutionGdpYear=t.year;add(a,'h4',t.year+'년 Q4/전년 Q4');
     if(t.benchmark){const p=add(a,'p','공통 기준: 연준 후속 발표 실제값 '+value(t.benchmark.value)+'%');link(p,' · '+t.benchmark.date+' 그림 4.A',t.benchmark.url);}
     else add(a,'p','공통 기준 후속 연준 실제값 미확인 · 오차 평가 보류');
     if(t.imfHistorical){const p=add(a,'p','IMF 후속 과거 값 '+value(t.imfHistorical.value)+'%'+(t.agreeAtDisplayPrecision===null?'':t.agreeAtDisplayPrecision?' · 공통 기준과 표시 정밀도 일치':' · 공통 기준과 표시 정밀도 불일치'));link(p,' · '+t.imfHistorical.date+' 표 A2',t.imfHistorical.url);}
     if(t.outcomeVintages.length){const d=add(a,'details');add(d,'summary','후속 실제/과거 값 판본별 이력');for(const o of t.outcomeVintages){const p=add(d,'p',o.source+' '+o.date+' · '+value(o.value)+'%');link(p,' · 출처',o.url);}}
     if(!t.matched.length)add(a,'p','표시 기준시각 전 선택 발표쌍 없음');
     for(const pair of t.matched){
      const d=add(a,'div');d.dataset.institutionGdpPair=pair.cutoff.slice(0,10);
      add(d,'p','공통 조회 기준 '+pair.cutoff+' · 두 발표일 차이 '+pair.publicationGapDays+'일');
      for(const f of [pair.fed,pair.imf]){const p=add(d,'p',f.source+' · '+f.date+' · 전망 '+value(f.value)+'% · '+err(f.errorTenths));link(p,' · '+(f.source==='SEP'?'연준 표 1':'IMF 표 A2'),f.url);}
     }
     if(t.forecasts.length){const d=add(a,'details');add(d,'summary','선택 전망 전체 (발표쌍 외 판본 포함)');for(const f of t.forecasts){const p=add(d,'p',f.source+' '+f.date+' · '+value(f.value)+'% · '+err(f.errorTenths));link(p,' · 출처',f.url);}}
    }
    add(g,'p','오차=전망−연준 후속 발표값. IMF 과거 값의 수정 이력과 대조하며 원통계의 최초 발표값·독립 성과 검증·자체 전망 발행/모델 반영은 별개입니다.');
    renderInstitutionBlsVintages(root,cutoff.value.trim());
    renderSepInflationPolicy(root,cutoff.value.trim());
    renderSepHistoricalErrorRanges(root,cutoff.value.trim());
    renderInvestmentVintageStudy(root,cutoff.value.trim());
    return;
   }
   if(!releases.length){add(root,'p','기준시각 전에 확인 가능한 공식 SEP 없음');return;}
   const dots=tab.value==='monetary'?officialSepDots(cutoff.value.trim()):[];
   for(const r of releases.slice().reverse()){
    const box=add(root,'article');box.dataset.officialSepRelease=r.releaseDate;
    add(box,'h3',r.releaseDate+' · 공식 발표 '+r.publisherReleaseAt);
    for(const [name,url] of [['연준 원문 표 1',r.sourceUrl],['연준 발표 원본 PDF',r.pdfUrl]]){const a=add(box,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';add(box,'p');}
    add(box,'p','단위 % · GDP·물가 Q4/Q4, 실업률 Q4 평균, 금리 연말 적정 수준 · 중앙경향은 상하위 각 3명 제외');
    const details=add(box,'details');details.open=r===releases.at(-1);add(details,'summary','전망 중앙값 · 중앙경향 · 범위 · 직전 발표 대비');
    for(const t of r.targets){
     const p=add(details,'p',SEP_METRICS[t.metric]+' · '+(t.target==='longer-run'?'장기':t.target)+' · 중앙값 '+fmt(t.median)+' · 중앙경향 '+fmt(t.central)+' · 범위 '+fmt(t.range)+' · 직전 '+fmt(t.previous)+' · 수정 '+(t.change===null?'비교 불가':(t.change>0?'+':'')+fmt(t.change)+'%p'));
     p.dataset.sepMetric=t.metric;
    }
    const plotted=dots.find(x=>x.releaseDate===r.releaseDate);
    if(plotted){
     const figure=add(box,'details');figure.dataset.sepDotRelease=r.releaseDate;figure.open=r===releases.at(-1);
     add(figure,'summary','원본 그림 2 · 익명 점도표 분포');
     add(figure,'p','공식 PDF 4쪽 벡터 원의 표시값(12.5bp 단위) · 각 목표의 응답 인원은 다를 수 있습니다. 표시점 분산이며 반올림 전 원값은 알 수 없습니다. 위원 개인 귀속·회의별 확률·시장 내재금리 비교 불가.');
     const n=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2});
     const signed=v=>(v>0?'+':'')+n(v);
     for(const t of plotted.targets){
      const section=add(figure,'section');section.dataset.sepDotTarget=t.target;
      add(section,'h4',(t.target==='longer-run'?'장기':t.target+'년 말')+' · '+t.participantCount+'명');
      add(section,'p','표시 중앙값 '+n(t.medianBp)+'bp · 최하/최상 '+t.rangeBp.map(n).join('~')+'bp · 중앙경향 '+t.centralBp.map(n).join('~')+'bp');
      add(section,'p','중앙값 아래 '+t.below+'명 / 동일 '+t.at+'명 / 위 '+t.above+'명 · 모집단 분산 '+n(t.populationVarianceBp2)+'bp²');
      add(section,'p',t.distribution.map(d=>n(d.rateBp)+'bp: '+d.count+'명').join(' · '));
      if(t.change)add(section,'p',t.change.from+' 대비 중앙값 '+signed(t.change.medianBp)+'bp · 분산 '+signed(t.change.varianceBp2)+'bp² · 응답 인원 '+signed(t.change.participantCount)+'명 · 중앙값 아래 '+signed(t.change.below)+'명 / 위 '+signed(t.change.above)+'명');
     }
    }
   }
  }catch{add(root,'p','표시 보류: 기준시각 또는 원문 판본을 확인하세요.');}
 }
 cutoff.addEventListener('input',render);tab.addEventListener('change',render);render();
}

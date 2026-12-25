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
 const fmt=v=>v===null?'미제공':Array.isArray(v)?v.map(x=>x.toFixed(1)).join('~'):v.toFixed(1);
 function render(){
  panel.hidden=!['comparison','monetary','collection','performance'].includes(tab.value);
  root.replaceChildren();if(panel.hidden)return;
  try{
   const releases=officialSepTable1(cutoff.value.trim());
   if(tab.value==='collection'){add(root,'p','확보 '+releases.length+'개 SEP 공식 발표 · IMF WEO 미수집 · 다른 기관 미확보는 전망 미발표를 뜻하지 않습니다.');return;}
   if(tab.value==='performance'){add(root,'p','SEP 확보 '+releases.length+'개 발표 · 실제 결과·동일 기준 평가표 및 복수 기관 성과 미검증. 전망 수정은 예측성과가 아닙니다.');return;}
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

import {reviewOfficialSepContexts} from '../analysis/phase2-official-sep-context.mjs';
import {SEP_METRICS} from '../analysis/phase2-official-sep-table1.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
const add=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n;};
const number=v=>v===null?'미제공':v.toFixed(1)+'%';
const range=v=>v===null?'미제공':v.map(x=>x.toFixed(1)).join('~')+'%';
export function mountOfficialSepContext(anchor){
 if(!anchor)return {setContexts(){}};
 const box=document.createElement('details');box.id='officialSepResearchContext';box.style.overflowWrap='anywhere';
 anchor.after(box);add(box,'summary','연준 공식 SEP 거시 전망 참조');
 add(box,'p','선택 연구 기준일 UTC 시작 전의 확보 발표만 조회합니다. 지수 전망이나 사후 실적이 아니며 실제 최초 가용시각은 미확인입니다. 모형·위험 점수·경보에는 사용하지 않습니다.');
 const output=add(box,'div');output.dataset.sepContextOutput='';output.setAttribute('aria-live','polite');
 function setContexts(contexts,{asOf=new Date().toISOString()}={}){
  output.replaceChildren();
  try{
   const r=reviewOfficialSepContexts(contexts,{asOf});
   if(!r.rows.length){add(output,'p','선택된 연구 기준일 없음');return;}
   for(const g of r.rows){
    const article=add(output,'article');article.dataset.sepContextDate=g.date;article.dataset.sepContextStatus=g.status;
    add(article,'h4',g.tickers.map(researchIndexLabel).join(' · ')+' · 기준일 '+g.date);
    if(!g.release){add(article,'p',g.status==='future-context'?'아직 도래하지 않은 기준일 · 조회 보류':'기준일 이전 확보 SEP 없음 · 전망 부재를 뜻하지 않음');continue;}
    const p=add(article,'p','확보 목록의 기준일 이전 마지막 발표 '+g.release.date+' · 발표문 명시 '+g.release.statedAt);
    const a=add(p,'a',' · 연준 표 1 원문');a.href=g.release.sourceUrl;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
    if(!g.targets.length){add(article,'p','기준연도 및 다음연도 목표 미제공 · 다른 목표로 대체하지 않음');continue;}
    for(const f of g.targets)add(article,'p',f.target+'년 · '+SEP_METRICS[f.metric]+' · 중앙값 '+number(f.median)+' · 중앙경향 '+range(f.central)+' · 범위 '+range(f.range));
    add(article,'p','PDF·추가 원문과 전체 목표는 기관 전망 화면에서 확인할 수 있습니다.');
   }
  }catch{add(output,'p','연구 기준일 또는 원본 참조 확인 필요 · 조회 보류');}
 }
 setContexts([]);
 return {setContexts};
}

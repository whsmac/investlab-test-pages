import {HBM_ASP_REFERENCE as HBM} from '../market/phase15-hbm-asp-reference.mjs';
import {trackerSourceRoute} from '../market/phase15-tracker-source-routes.mjs';
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
export function renderTrackerSourceRoute(id,expanded=false){
 const r=trackerSourceRoute(id);if(!r)return null;
 const p=el('details','phase15-detail');p.dataset.detailKey='tracker-source-route';p.open=expanded;
 p.append(el('summary','','트래커 방식 · 공개 출처/정의'),el('p','muted','기존 Muse/개발 기록 및 공개 원천 기준 · 트래커 원화면 출처 직접 확인 전'),el('p','',r.definition),el('p','muted','보관/조사 기준 '+r.asOf+' · '+r.kind),el('p','warning',r.limitation));
 if(id==='hbm_price')p.append(el('p','','별도 전망 · '+HBM.population+' '+HBM.target+' '+HBM.comparison+' +'+HBM.value+'% · '+HBM.kind),el('p','muted',HBM.source+' · 추정 기준 '+HBM.reportAsOf+' · 보도 '+HBM.publishedOn+' · 조회 '+HBM.checkedOn+' · '+HBM.definition+' '+HBM.note));
 for(const route of r.routes){const line=el('p',''),a=el('a','',route.source);a.href=route.url;a.target='_blank';a.rel='noopener noreferrer';line.append(a,el('span','',' · '+route.method+' · '+route.access));p.append(line);}
 return p;
}

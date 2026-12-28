import {HY_BOUNDARY_RECEIPT,HY_BOUNDARY_SOURCES} from '../market/phase15-hy-boundary-local-report.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
export function renderHyBoundaryReport(reader,expanded=false){
 const s=reader.view(),root=el('details','phase15-detail');root.dataset.detailKey='hy-boundary-local';root.open=expanded||s.status!=='idle';
 root.append(el('summary','','HY 3년 비교 기준점(개별 공개 자료)'),el('p','muted','ICE BofA US High Yield OAS · BAMLH0A0HYM2 · 보고 관측값, 추정 아님. 2023-12-24 일요일의 이전 공개 관측(12/22)과 2026-12-24 비교; 앞 관측은 Equibles 2차 공개 자료이며 이전 ALFRED 원판 직접 미확인.'));
 const label=el('label','',' 개인 HY 기준점 JSON '),input=el('input');input.type='file';input.accept='.json,application/json';input.id='phase15-hy-boundary-local';label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();root.append(open,clear,el('p',s.status==='error'?'warning':'muted',s.message));
 for(const f of s.status==='ready'?s.data.rows:HY_BOUNDARY_SOURCES){
  const p=el('p','muted','기준일 '+f.asOf+(s.status==='ready'?' · '+f.value.toFixed(2)+'% (보고)':'')+' · '+f.source+' · '+(f.publicationDate?'공표판 '+f.publicationDate:'공표일 미확인')+' · ');p.append(link('출처',f.url));root.append(p);
 }
 if(s.status==='ready'){const d=s.data;root.append(el('p','phase15-change','두 기준점 차이 '+(d.changeBp>0?'+':'')+d.changeBp+' bp (참고 계산)'),el('p','muted','입수일 '+HY_BOUNDARY_RECEIPT.retrievedOn+' · 장치 열기 '+s.readAt));}
 root.append(el('p','warning','B146 CSV의 결측 행 추가 없음 · 공식 3년 시계열·기간 변화·현재값·정기 갱신·수용 판정으로 승격하지 않음.'));return root;
}

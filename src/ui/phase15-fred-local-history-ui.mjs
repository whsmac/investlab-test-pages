import {FRED_LOCAL_SOURCES} from '../market/phase15-fred-local-history.mjs';
import {byId} from '../market/phase15-registry.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
export function renderFredLocalHistory(id,reader,period,expanded=false){
 const spec=FRED_LOCAL_SOURCES[id],latest=spec.additionalReceipts.at(-1)??spec.receipt,state=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='fred-local';root.open=expanded||state.status!=='idle';
 root.append(el('summary','','FRED 원자료 개인 파일 그래프'),el('p','muted',(latest.batch??'B146')+' 원천 입수 확인 '+latest.count+'관측일 · '+latest.first+' ~ '+latest.last+' · '+spec.symbol+' · 개인 파일을 열어야 그래프가 표시됩니다.'+(spec.additionalReceipts.length?' · 이전 확인 판본도 열기 가능.':'')));
 const link=el('a','muted','FRED 원본 CSV 직접 받기');link.href=spec.fileUrl;link.target='_blank';link.rel='noopener noreferrer';root.append(link);
 const label=el('label','',' '+spec.symbol+' CSV '),input=el('input');input.type='file';input.accept='.csv,text/csv';input.id='phase15-fred-local-'+id;label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 CSV 열기'),clear=el('button','','장치 파일 해제');open.type=clear.type='button';open.disabled=state.status==='loading';clear.disabled=state.status==='idle';
 open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p','muted',spec.label+' · 개인 비상업 장치 열람 · 서버 전송/DB 저장/재배포 없음.'),el('p',state.status==='error'?'warning':'muted',state.message));
 if(state.status==='ready'){
  const s=state.summary,v=state.view,available=Object.values(s.periods).filter(Boolean).length,def=byId.get(id);
  root.append(el('p','muted',s.count+'관측일 · '+s.first+' ~ '+s.last+' · '+available+'/6 기간 비교 가능 · 현재 시장 관측값 아님'),el('p','muted','원천 무관측 표시 '+s.missing+'일'+(s.weekend?' · 원천 주말 기록 '+s.weekend+'일 (임의 삭제하지 않음)':'')+' · 공백 수치 생성 없음'),el('p','muted','선택 기간 '+(v.change?(v.change.value>0?'+':'')+v.change.value.toLocaleString('ko-KR',{maximumFractionDigits:2})+' '+v.change.unit+' · '+v.baseline+' → '+v.latest.date:v.status)));
  root.append(renderScalarChart({...def,label:def.label+' · 개인 장치 원자료',binding:{}},v));
  root.append(el('p','muted',(s.receipt?'확인 원파일 입수 '+s.receipt.retrievedAt+' · ':'선택 파일 원천 입수시각 미확인 · ')+'장치 열기 '+state.readAt+' · 데이터 권리자 및 FRED 출처 표시'));
 }
 return root;
}

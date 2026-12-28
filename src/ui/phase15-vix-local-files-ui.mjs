import {byId} from '../market/phase15-registry.mjs';
import {referenceSettingsFor} from '../market/phase15-reference-settings.mjs';
import {renderScalarChart} from './phase15-scalar-chart.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const n=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2});
export function renderVixLocalFiles(reader,period,expanded=false){
 const state=reader.view(period),root=el('details','phase15-detail');root.dataset.detailKey='vix-local';root.open=expanded||state.status!=='idle';
 root.append(el('summary','','내 VIX 보관 CSV 그래프'),el('p','muted','기존 VIX_History.csv 및 VIXCLS.csv를 장치에서 직접 열어 두 파일의 일치 종가만 그래프로 표시합니다. 서버 전송·DB 저장·공유·정기 수집 없음. 탭 이탈 시 해제.'));
 const choice=(id,label)=>{const box=el('p'),l=el('label','',label+' '),input=el('input');input.type='file';input.accept='.csv,text/csv';input.id=id;l.htmlFor=id;box.append(l,input);root.append(box);return input;};
 const cboe=choice('phase15-vix-local-cboe','Cboe 형식 VIX_History.csv'),fred=choice('phase15-vix-local-fred','FRED 형식 VIXCLS.csv');
 const open=el('button','','두 CSV 열기'),clear=el('button','','파일 그래프 해제');open.type=clear.type='button';open.disabled=state.status==='loading';clear.disabled=state.status==='idle';
 open.onclick=()=>void reader.open(cboe.files?.[0],fred.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p',state.status==='error'?'warning':'muted',state.message));
 if(state.status==='ready'){
  const {audit,view}=state,periods=Object.values(audit.periods).filter(x=>x.available).length;
  root.append(el('p','muted','일치 종가 '+audit.overlap.matchingCloses.toLocaleString('ko-KR')+'일 · '+audit.overlap.first+' ~ '+audit.overlap.last+' · '+periods+'/6 기간 비교 가능 · 현재 시장 종가가 아닌 보관 종료일'),el('p','muted','선택 기간 '+(view.change?(view.change.value>0?'+':'')+n(view.change.value)+' pt · '+view.baseline+' → '+view.latest.date:view.status)));
  root.append(el('p','muted','Cboe 종가 종료 '+(audit.cboeFormat.lastObserved??'없음')+' · FRED 종가 종료 '+(audit.fredFormat.lastObserved??'없음')+' · 공통 종가 종료 '+audit.overlap.last));
  if(audit.overlap.tailCboeOnly||audit.overlap.tailFredOnly)root.append(el('p','warning','공통 종료 이후 Cboe만 '+audit.overlap.tailCboeOnly+'일 / FRED만 '+audit.overlap.tailFredOnly+'일 · 그래프·기간 계산 제외 · 최신 갱신 성공 아님'));
  root.append(renderScalarChart({...byId.get('vix'),label:'VIX 장치 보관 일치 종가',unit:'포인트',references:referenceSettingsFor('vix').lines,binding:{}},view));
  root.append(el('p','muted','관측 차이 '+audit.overlap.differentCloses+' · 구간 중 불일치/한쪽 관측 '+audit.overlap.interiorUnmatched+' · 보관 파일 읽기 '+state.readAt+' · 공급자 원천 수집시각 미확인'));
 }
 return root;
}

import {readPrivateMarketReference,selectPrivateMarketReferences,MAX_PRIVATE_MARKET_REF_BYTES} from '../analysis/private-report-market-reference.mjs';
import {appendReportOverviewView} from './shared-report-overview-panel.mjs';
import {researchIndexLabel} from './phase2-research-display.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const fmt=v=>Number.isFinite(v)?v.toLocaleString('ko-KR',{maximumFractionDigits:2}):'미입력';
export function mountPrivateReportMarketReferences(anchor){
 const panel=el('section');panel.id='brief-marketReferences';panel.style.overflowWrap='anywhere';
 const box=el('details'),heading=el('summary','08·10번 개인 시장연구 참고');
 const consent=el('input');consent.type='checkbox';consent.id='brief-marketConsent';
 const label=el('label',' 본인 이용권 확인 · 개인 브리핑에서만 연결');label.prepend(consent);
 const file=el('input');file.type='file';file.accept='.json,application/json';file.multiple=true;file.id='brief-marketFiles';file.setAttribute('aria-label','08·10번 개인 시장연구 파일');file.style.maxWidth='100%';
 const clear=el('button','시장연구 연결 해제');clear.type='button';clear.id='brief-marketClear';
 const status=el('p','시장연구 미연결');status.id='brief-marketStatus';status.setAttribute('role','status');
 const output=el('div');output.id='brief-marketOutput';
 const include=el('input');include.type='checkbox';include.id='brief-marketInclude';const includeLabel=el('label',' 개인 브리핑 JSON에 선택된 시장연구도 포함 (선택)');includeLabel.prepend(include);
 box.append(heading,el('p','08번 로컬 연구 경로와 10번 사용자 지수 가정에서 직접 저장한 파일을 선택하세요. 같은 지수·기간별로 연결 자료 중 기준일과 기록 시각이 최신인 경우만 표시합니다. 실제 최신 시장 전망·공식 발표로 인정하지 않습니다.'),label,file,clear,status,output,includeLabel);
 panel.append(box);anchor.after(panel);
 let packets=[],report=null,result=null,epoch=0,loading=false;
 function controls(){file.disabled=!consent.checked||!report||loading;clear.disabled=!packets.length&&!consent.checked;include.disabled=!result?.selected.length;}
 function draw(){
  include.checked=false;output.replaceChildren();result=null;
  if(!report||!consent.checked||!packets.length){status.textContent='시장연구 미연결';controls();return;}
  try{
   result=selectPrivateMarketReferences(packets,{consent:true,asOf:new Date().toISOString(),start:report.start,end:report.end,ticker:report.ticker});
   status.textContent='연결 '+packets.length+'파일 · 표시 '+result.selected.length+'건 · 조건 밖 '+result.excluded.length+'건 · 같은 기준 충돌 '+result.conflicts.length+'건 · 독립 검증 전';
   for(const conflict of result.conflicts)output.append(el('p',conflict.key+' · '+conflict.baseDate+' · 동일 기록 시각의 내용 충돌 · 표시 보류'));
   for(const r of result.selected){
    const section=el('section');section.dataset.privateMarketModule=r.module;section.dataset.privateMarketTicker=r.ticker;
    section.append(el('p','연결 자료 중 최신 · '+researchIndexLabel(r.ticker)+' · 기준 '+r.baseDate+' · 기록 '+r.recordedAt+(r.beforePeriod?' · 보고서 시작일 이전 자료':'')+' · 당시 가용성 미검증'));
    if(r.module==='08'){appendReportOverviewView(section,r,{sample:false});}
    else{
     section.dataset.privateMarketMonths=String(r.long.months);
     section.append(el('h4','10번 사용자 지수 가정 · '+r.long.months+'개월'),el('p','목표 달력일 '+r.long.targetDate+' · 기준 지수 '+fmt(r.long.indexLevel)+' · 예측 경로·확률·개인 평가액 없음'));
     const names={optimistic:'낙관',base:'기준',pessimistic:'비관'};
     for(const row of r.long.rows){const p=el('p',names[row.scenario]+' · 등락 '+fmt(row.indexReturnPct)+(row.indexReturnPct===null?'':'%')+' · 지수 가정 '+fmt(row.indexEndpoint));p.dataset.privateLongScenario=row.scenario;section.append(p);}
    }
    output.append(section);
   }
   if(!result.selected.length)output.append(el('p','현재 보고서 조건에 맞는 참조 없음 · 실제 전망 없음이라는 뜻은 아닙니다.'));
  }catch(e){status.textContent='시장연구 연결 보류: '+e.message;result=null;}
  controls();
 }
 function reset(){epoch++;loading=false;packets=[];file.value='';consent.checked=false;draw();}
 consent.onchange=()=>{if(!consent.checked)reset();else controls();};
 clear.onclick=reset;
 file.onchange=async()=>{
  const files=[...file.files],t=++epoch;file.value='';loading=true;controls();
  try{if(!consent.checked||!report||!files.length||files.length>24||files.some(f=>f.size<1||f.size>MAX_PRIVATE_MARKET_REF_BYTES)||files.reduce((n,f)=>n+f.size,0)>24*MAX_PRIVATE_MARKET_REF_BYTES)throw Error('파일 개수·용량 확인 필요');
   // A new set is an explicit replacement. Commit only after every file passes.
   const next=[];for(const f of files){const raw=JSON.parse(await f.text());if(t!==epoch||!consent.checked)return;next.push(readPrivateMarketReference(raw,{consent:true,asOf:new Date().toISOString()}).packet);}
   if(t!==epoch)return;packets=next;draw();
  }catch(e){if(t===epoch)status.textContent='새 연결 보류: '+e.message+' · 이전 연결 유지';}finally{if(t===epoch){loading=false;controls();}}
 };
 reset();
 return {reset,setReport(r){if(report!==r&&loading){epoch++;loading=false;}report=r;draw();},
  exportSelection(){return include.checked&&result?.selected.length?result.selected.map(x=>x.packet):null;}};
}

// Local event review, intentionally separate from active notices and popup controller.
import {recentMarketEventReview} from '../analysis/shared-market-event-review.mjs';
import {MAX_EVENT_FILE} from '../analysis/event-claim-context.mjs';
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export function attachMarketEventReview(dialog){
 const root=el('details');root.id='caEventReview';root.append(el('summary','시장 이벤트 연구 후보 (실제 알림 아님)'),el('p','11번 이벤트 앵커 파일의 관측일 및 확인 기준일을 비교합니다. 예정 이벤트와 실제 경보는 미연결입니다.'));
 const consent=el('input');consent.type='checkbox';consent.id='ceConsent';const label=el('label',' 연구 자료 이용조건 확인');label.prepend(consent);
 const file=el('input');file.type='file';file.id='ceFiles';file.multiple=true;file.accept='.json,application/json';file.disabled=true;const fl=el('label','11번 이벤트 JSON (최대 6개)');fl.append(file);
 const days=el('select');days.id='ceDays';for(const n of [7,30,90])days.append(new Option(n+'일',String(n)));const dl=el('label','확인 기준일 기간');dl.append(days);
 const run=el('button','연구 후보 확인');run.type='button';run.id='ceRun';run.disabled=true;
 const clearBtn=el('button','자료 지우기');clearBtn.type='button';clearBtn.id='ceClear';
 const status=el('p','시장 이벤트 연구자료 미연결');status.id='ceStatus';status.setAttribute('role','status');const result=el('div');result.id='ceResults';root.append(label,fl,dl,run,clearBtn,status,result);
 dialog.append(root);
 let epoch=0;function clear(){epoch++;result.replaceChildren();status.textContent='시장 이벤트 연구자료 미연결';run.disabled=!consent.checked||!file.files.length;}
 function reset(){file.value='';file.disabled=!consent.checked;clear();}
 consent.onchange=reset;file.onchange=clear;days.onchange=clear;clearBtn.onclick=()=>{consent.checked=false;reset();};
 dialog.addEventListener('close',()=>{epoch++;result.replaceChildren();file.value='';},{once:true});
 run.onclick=async()=>{clear();const g=epoch;try{const files=[...file.files];if(!consent.checked||!files.length||files.length>6||files.some(f=>f.size>MAX_EVENT_FILE)||files.reduce((n,f)=>n+f.size,0)>6000000)throw Error('파일 개수·용량 및 이용조건 확인');run.disabled=true;
 const packets=await Promise.all(files.map(async f=>JSON.parse(await f.text())));if(g!==epoch||!dialog.open||!consent.checked)return;const r=recentMarketEventReview(packets,{asOf:new Date().toISOString(),days:Number(days.value),consent:true});status.textContent=r.start+' ~ '+r.end+' · 연구 후보 '+r.total+'건 · 실제 알림 없음';for(const c of r.coverage)result.append(el('p',c.ticker+' · '+c.mode+' · 자료 범위 '+c.from+' ~ '+c.to));for(const row of r.rows){const a=el('article');a.append(el('h4',row.ticker+' · '+row.title),el('p','관측 '+row.observationDate+' · 확인 '+row.confirmationDate+' · 자료 기준 '+row.dataAsOf),el('p','출처 '+row.source+' · 최초 가용시점 미검증'));result.append(a);}
 if(r.omittedCount)result.append(el('p','미표시 '+r.omittedCount+'건'));result.append(el('p','자료 없음은 이벤트 없음 또는 안전을 뜻하지 않음 · 실제 팝업·이메일·모델 반영 없음'));const link=el('a','11번 시장 주요 이벤트 연구 열기');link.href='market-inflection-research.html';link.target='_blank';link.rel='noopener noreferrer';result.append(link);
 }catch(e){if(g===epoch)status.textContent='검토 보류: '+e.message;}finally{if(g===epoch)run.disabled=!consent.checked||!file.files.length;}};
}

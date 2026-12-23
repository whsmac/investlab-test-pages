import {researchIndexLabel} from './phase2-research-display.mjs';
import {referenceCaption} from './phase2-research-display.mjs';
import {terminalUsdText,validateResearchReference,manualTerminalAssumption} from '../analysis/research-scenario-reference.mjs';
export function wireResearchScenarioReference({getStrategies,getSymbols,applyTerminal,getRevision=()=>null}){
 const $=id=>document.getElementById(id);let reference=null,preview=null,serial=0,choices=[];
 const status=t=>{$('rsStatus').textContent=t;};
 function clearPreview(){preview=null;$('rsApply').disabled=true;$('rsPreview').textContent='';}
 function resetAssumption(){
  clearPreview();$('rsBase').value='';$('rsReturn').value='';
 }
 function refresh(){
  clearPreview();
  const selected=choices[$('rsStrategy').selectedIndex];
  choices=[...getStrategies()];$('rsStrategy').replaceChildren();for(const [i,s] of choices.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=s.name;$('rsStrategy').append(o);}
 if(selected)$('rsStrategy').selectedIndex=choices.indexOf(selected);
 const old=$('rsTicker').value;$('rsTicker').replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='종목 선택';$('rsTicker').append(blank);for(const t of getSymbols()){const o=document.createElement('option');o.value=t;o.textContent=t;$('rsTicker').append(o);}if([...$('rsTicker').options].some(o=>o.value===old))$('rsTicker').value=old;else resetAssumption();}
 function clear(){serial++;reference=null;clearPreview();$('rsReference').textContent='연구 참고자료 없음';$('rsBase').value='';$('rsReturn').value='';status('파일을 선택한 뒤 직접 가정값을 입력하세요.');}
 function consentChanged(){clear();$('rsFile').value='';$('rsFile').disabled=!$('rsConsent').checked;}
 $('rsConsent').onchange=consentChanged;
 $('rsFile').onchange=async()=>{clear();const id=serial;try{const f=$('rsFile').files[0];if(!$('rsConsent').checked||!f||f.size>8192)throw Error();const r=validateResearchReference(JSON.parse(await f.text()));if(id!==serial||!$('rsConsent').checked)return;reference=r;$('rsReference').textContent=(r.sample?'가상 예제 · ':'사용자 제공 연구 참고 · 미검증 · ')+referenceCaption(r)+' / 과거 중앙값 '+r.historicalMedianPct.toFixed(2)+'% / '+r.matchCount+'사례';refresh();status('지수 수익률을 종목에 자동 적용하지 않습니다. 종목과 가격·등락률을 직접 입력하세요.');}catch{if(id===serial)status('연구 참고파일을 확인하세요.');}};
 $('rsRefresh').onclick=()=>{refresh();status('목록을 갱신했습니다. 적용할 전략과 종목을 확인하세요.');};
 $('rsTicker').addEventListener('change',()=>{resetAssumption();status('선택한 종목의 기준가격과 등락률을 입력하세요.');});
 $('rsClear').onclick=()=>{clear();$('rsFile').value='';};
 for(const id of ['rsStrategy','rsTicker','rsBase','rsReturn'])$(id).addEventListener('input',clearPreview);
 $('rsPreviewButton').onclick=()=>{clearPreview();try{if(!$('rsConsent').checked||!reference||$('rsStrategy').value===''||!$('rsBase').value.trim()||!$('rsReturn').value.trim())throw Error('참고파일 및 모든 가정 입력 필요');
 if(!$('rsBase').validity.valid||!$('rsReturn').validity.valid)throw Error('기준가격은 0.01 USD 이상, 가정 등락률은 -100% 이상이어야 합니다.');
 const index=$('rsStrategy').selectedIndex,target=choices[index];if(!target||getStrategies()[index]!==target)throw Error('전략 목록 다시 확인 필요');
 const a=manualTerminalAssumption({ticker:$('rsTicker').value,baseUsd:Number($('rsBase').value),assumedPct:Number($('rsReturn').value)});
 if(!getSymbols().includes(a.ticker))throw Error('종목 목록 다시 확인 필요');
 const existing=target.terminalPrices?.[a.ticker]??null;
 preview={target,a,existing,index,revision:getRevision(),ref:reference,name:target.name};$('rsPreview').textContent=target.name+' / '+researchIndexLabel(a.ticker)+' / 기존 전략별 '+(existing===null?'공통 가격 사용':existing+' USD')+' → 새 가정 '+terminalUsdText(a.terminalUsd)+' USD · 참고 기준일 '+reference.asOf+' (수익률 자동 적용 없음)';$('rsApply').disabled=false;status('내용 확인 후 선택 전략의 최종 가정주가에만 반영하세요.');}catch(e){status(e.message);}};
 $('rsApply').onclick=()=>{try{if(!$('rsConsent').checked||!preview||preview.ref!==reference||getRevision()!==preview.revision||$('rsStrategy').selectedIndex!==preview.index||getStrategies()[preview.index]!==preview.target||preview.name!==preview.target.name||choices[Number($('rsStrategy').value)]!==preview.target||$('rsTicker').value!==preview.a.ticker||!$('rsBase').value.trim()||!$('rsReturn').value.trim()||Number($('rsBase').value)!==preview.a.baseUsd||Number($('rsReturn').value)!==preview.a.assumedPct||!getSymbols().includes(preview.a.ticker)||(preview.target.terminalPrices?.[preview.a.ticker]??null)!==preview.existing)throw Error('전략·종목 또는 계좌 입력이 바뀌었습니다. 목록을 갱신하고 다시 검토하세요.');
 const {target,a}=preview;if(!confirm(target.name+'의 '+researchIndexLabel(a.ticker)+' 최종 가정주가를 USD '+terminalUsdText(a.terminalUsd)+'로 반영하시겠습니까? 실제 주문·원장·다른 전략은 변경하지 않습니다.'))return;
 applyTerminal(target,a);clearPreview();status('선택 전략의 가정가격만 반영했습니다. 기존 계산 버튼으로 다시 계산하세요. 참고파일은 이 화면에서만 참조합니다.');}catch(e){clearPreview();status(e.message);}};
 consentChanged();refresh();
}

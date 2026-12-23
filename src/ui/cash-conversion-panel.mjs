import {compareCashConversion,compareConversionCosts} from '../analysis/cash-conversion-comparison.mjs';
import {validateResearchReference} from '../analysis/research-scenario-reference.mjs';
const $=id=>document.getElementById(id);
let state=null,key=null,scope=null,reference=null,serial=0;
const num=(v,m)=>Number.isFinite(v)?m+' '+v.toLocaleString('en-US',{maximumFractionDigits:m==='KRW'?0:2}):'미확인';
const pct=v=>Number.isFinite(v)?v.toFixed(2)+'%':'미확인';
function clearResult(){$('ccSequential')?.remove();const box=$('ccResult');if(box){box.hidden=true;for(const x of box.querySelectorAll('[data-cc-value]'))x.textContent='—';}}
function clearInputs(){serial++;reference=null;$('ccReferenceFile').value='';$('ccReference').textContent='연구 참고자료 없음';for(const id of ['ccRatio','ccDecline','ccRebound','ccAlternative','ccFee'])$(id).value='';$('ccTarget').value='';clearResult();}
export function clearCashConversion(){const box=$('cashConversion');if(!box)return;state=null;key=null;scope=null;$('ccBasis').textContent='';clearInputs();$('ccTarget').replaceChildren(new Option('대상 선택',''));$('ccRun').disabled=true;$('ccStatus').textContent='로그인된 현재 평가자료 확인 필요';box.hidden=true;box.open=false;}
export function renderCashConversion(allocation,{asOf=null,authorized=false}={}){
 const box=$('cashConversion');if(!box)return;
 if(authorized!==true||asOf||!allocation?.complete||!allocation.rows.some(r=>r.kind==='security')||!(allocation.total>0)){clearCashConversion();return;}
 const nextScope=JSON.stringify([allocation.selected,allocation.mode,allocation.rows.filter(r=>r.kind==='security').map(r=>[r.ticker,r.quantity]).sort()]);
 const nextKey=JSON.stringify([nextScope,allocation.total,allocation.rows.map(r=>[r.kind,r.ticker,r.amount]).sort()]);
 const changed=nextScope!==scope;
 if(changed){clearInputs();const s=$('ccTarget');s.replaceChildren(new Option('대상 선택',''),new Option('선택 계좌 전체 주식·ETF','ALL_SECURITIES'));for(const r of allocation.rows.filter(r=>r.kind==='security'))s.append(new Option(r.ticker,r.ticker));}
 if(nextKey!==key){clearResult();$('ccStatus').textContent='현재 평가액 기준 · 대상과 비율 및 가정 입력 후 비교하세요.';}
 scope=nextScope;key=nextKey;state=allocation;box.hidden=false;$('ccRun').disabled=false;
 $('ccBasis').textContent=(allocation.selected==='ALL'?'전체 계좌':'선택 계좌')+' · 총 평가액 '+num(allocation.total,allocation.mode)+' · '+allocation.notice;
 for(const id of ['ccTarget','ccRatio','ccDecline','ccRebound','ccAlternative','ccFee'])$(id).oninput=()=>{clearResult();$('ccStatus').textContent='조건 변경 · 다시 비교하세요.';};
 $('ccReset').onclick=()=>{clearInputs();$('ccStatus').textContent='초기화 완료 · 다시 입력하세요.';};
 $('ccReferenceFile').onchange=async()=>{clearResult();reference=null;$('ccReference').textContent='연구 참고자료 없음';const token=++serial;try{const f=$('ccReferenceFile').files[0];if(!f||f.size>8192)throw Error();const r=validateResearchReference(JSON.parse(await f.text()));if(token!==serial||!state||box.hidden)return;reference=r;$('ccReference').textContent=(r.sample?'가상 연구 참고':'사용자 제공 미검증 연구 참고')+' · '+r.ticker+' · '+r.asOf+' · '+r.horizon+'후보 관측일 · 모델 '+r.model+' · 사례 '+r.matchCount+'개 · 종료 중앙값 '+pct(r.historicalMedianPct)+' (개별 보유종목 가정에 자동 반영하지 않음)';}catch{if(token===serial)$('ccReference').textContent='연구 참고파일 형식 확인 필요';}};
 $('ccRun').onclick=()=>{clearResult();try{
  if(!state||box.hidden||$('portfolioPrivate').hidden)throw Error('현재 계좌 평가자료 확인 필요');
  const inputs=['ccRatio','ccDecline','ccRebound'];if(inputs.some(id=>$(id).value.trim()===''))throw Error('전환 비율 및 두 가정 등락률을 직접 입력하세요.');
  const options={target:$('ccTarget').value,conversionPct:Number($('ccRatio').value),declinePct:Number($('ccDecline').value),reboundPct:Number($('ccRebound').value)};
  const r=compareCashConversion(state,options);
  const fields=[$('ccAlternative'),$('ccFee')];
  let comparisons=[];
  if(fields.some(f=>f.value!==''||f.validity.badInput)){
   if(fields.some(f=>!f.validity.valid||!f.value)){
    $('ccOther').open=true;
    throw Error('다른 전환 비율(0~100%)과 비용(0~10000bp)을 모두 확인하세요.');
   }
   comparisons=compareConversionCosts(state,options,...fields.map(f=>f.valueAsNumber));
  }
  const m=r.mode;for(const [id,val] of Object.entries({ccSelected:r.selectedValue,ccConverted:r.converted,ccRemaining:r.remaining,ccCashBefore:r.initialCash,ccCashAfter:r.afterCash,ccDownHold:r.decline.holdValue,ccDownConvert:r.decline.convertedValue,ccAvoided:r.decline.lossAvoided,ccUpHold:r.rebound.holdValue,ccUpConvert:r.rebound.convertedValue,ccForgone:r.rebound.upsideForgone}))$(id).textContent=num(val,m);
  $('ccCashShare').textContent=pct(r.initialCashPct)+' → '+pct(r.afterCashPct);$('ccDownRates').textContent=pct(r.decline.holdChangePct)+' / '+pct(r.decline.convertedChangePct);$('ccUpRates').textContent=pct(r.rebound.holdChangePct)+' / '+pct(r.rebound.convertedChangePct);
  const path=document.createElement('section');path.id='ccSequential';
  const line=(tag,s)=>{const el=document.createElement(tag);el.textContent=s;path.append(el);};
  const x=r.sequential;
  line('h4','하락 후 반등이 이어질 때');
  line('p','선택 자산에 두 변동률을 차례로 적용합니다. 전환한 현금은 재투자하지 않고 이자·세금·거래비용은 제외합니다.');
  line('p','선택 자산 누적 등락률 '+pct(x.assumedPct)+' · 하락 전 가격 회복에 필요한 반등률 '+(x.recoveryPct===null?'산출 불가':pct(x.recoveryPct)));
  line('p','총 평가액 · 보유 유지 '+num(x.holdValue,m)+' · 가상 전환 '+num(x.convertedValue,m));
  line('p','줄어든 하락 손실 '+num(r.decline.lossAvoided,m)+' · 놓친 반등액 '+num(x.missedRebound,m)+' · 전환 후 차액(전환 − 유지) '+num(x.difference,m));
  if(comparisons.length){
   line('h4','비용을 뺀 두 비율 비교 · 전환 시 '+fields[1].value+'bp 한 번 적용');
   line('p','차액은 보유 유지 대비입니다. 양수는 전환이 유리하고 음수는 보유가 유리합니다. 반등 기회비용은 최종 차액에 이미 반영했습니다.');
   for(const c of comparisons){
    line('h5','가상 전환 '+String(c.conversionPct)+'% · 비용 '+num(c.cost,m));
    line('p','하락 직후 차액 '+num(c.afterDrop,m)+' · 반등 기회비용 '+num(c.missedRebound,m));
    line('p','반등 후 평가액 '+num(c.endingValue,m)+' · 최종 차액 '+num(c.afterRecovery,m));
   }
  }
  $('ccResult').append(path);
  $('ccResult').hidden=false;$('ccStatus').textContent='가상 비교 완료 · 실제 거래 및 저장 없음';
 }catch(e){$('ccStatus').textContent=e.message;}};
}

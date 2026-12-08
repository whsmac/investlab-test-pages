"use strict";
(()=>{
 const api=globalThis.INVESTLAB_RESEARCH_SCENARIO,$=id=>document.getElementById(id);let result=null;
 const prompt="실제 계좌나 보유 수량을 사용하지 말고 가상의 투자 시나리오 JSON만 작성해 주세요. format=INVESTLAB_HYPOTHETICAL_SCENARIO_V1, hypothetical=true, positions 배열. 각 항목 symbol(NDX,SPX,TSLA,MSFT,GOOGL,AMZN,META,CRWV,NBIS,QLD,TQQQ,BITU,USD_CASH,KRW_CASH,OTHER 중 하나), weight_bps(0~10000 정수, 합계 10000), shock_bps(-10000~100000 정수). 100bp=1%. 공통 평가 통화 가정. 종목 중복 금지. 실제 계좌정보와 매매 지시 금지.";
 $("scenarioPrompt").textContent=prompt;
 function el(tag,value,cls){const e=document.createElement(tag);e.textContent=value;if(cls)e.className=cls;return e}
 function invalidate(){result=null;$("scenarioConsent").checked=false;$("scenarioExport").disabled=true;$("scenarioResults").replaceChildren()}
 function set(raw){$("scenarioRaw").value=raw;invalidate();$("scenarioStatus").textContent="입력 변경 — 다시 계산하세요."}
 $("scenarioRaw").addEventListener("input",()=>{invalidate();$("scenarioStatus").textContent="입력 변경 — 다시 계산하세요."});
 $("scenarioSample").addEventListener("click",()=>set(JSON.stringify(api.sample(),null,2)));
 $("scenarioClear").addEventListener("click",()=>{set("");$("scenarioStatus").textContent="초기화했습니다."});
 $("scenarioCalc").addEventListener("click",()=>{invalidate();try{
  result=api.calculate($("scenarioRaw").value);const r=result;
  $("scenarioResults").append(el("h3","가상 수익률: "+(r.return_bps/100).toFixed(2)+"%"),el("p","평가 지수: 100 → "+r.end_index.toFixed(2)));
  for(const p of r.positions){const c=el("article","","claim");c.append(el("h3",p.symbol),el("p","비중 "+(p.weight_bps/100).toFixed(2)+"% · 가정 변동률 "+(p.shock_bps/100).toFixed(2)+"% · 수익률 기여 "+(p.contribution_bps/100).toFixed(2)+"%p","muted"));$("scenarioResults").append(c)}
  $("scenarioStatus").textContent="가상 계산 완료. 실제 투자 결과가 아닙니다.";
 }catch(e){invalidate();$("scenarioStatus").textContent="계산 실패: "+e.message}});
 $("scenarioConsent").addEventListener("change",()=>{$("scenarioExport").disabled=!(result&&$("scenarioConsent").checked)});
 $("scenarioExport").addEventListener("click",()=>{if(!result||!$("scenarioConsent").checked)return;const u=URL.createObjectURL(new Blob([JSON.stringify(result,null,2)+"\n"],{type:"application/json"}));const a=document.createElement("a");a.href=u;a.download="investlab-hypothetical-result.json";a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);$("scenarioStatus").textContent="가상 결과 파일 저장 요청 완료. 자동 전송 없음."});
 $("scenarioCopy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(prompt);$("scenarioCopyStatus").textContent="복사했습니다."}catch{$("scenarioCopyStatus").textContent="위 문구를 직접 복사하세요."}});
})();

import {contractReportFacts,contractReportBand} from '../market/phase15-daily-report-facts.mjs';
import {renderReportTimelines} from './phase15-report-timelines-ui.mjs';
import {renderContractBand} from './phase15-contracts-ui.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const kinds={'forecast-range':'발표 전망','reported-range':'실적 보도','forecast-estimate':'전망/근사값','reported-estimate':'보도 추정','reported-spot':'현물 보도','forecast-direction':'방향 전망','forecast-one-sided':'한쪽 경계 전망'};
const num=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3});
export function renderDailyReportFacts(target,facts,{contracts=false}={}){
 if(!facts.length)return;
 const detail=el('details','phase15-detail');detail.open=contracts;
 detail.append(el('summary','','개별 보도 누적 기록 ('+facts.length+'건) – 본인 자료'),el('p','muted','출처·관측/발표일·전망/보도 구분 · 기존 원표 및 정기 수집 결과와 별도'));
 for(const f of facts.slice().sort((a,b)=>(b.sourceDate||b.asOf).localeCompare(a.sourceDate||a.asOf))){
  const value=f.kind==='forecast-direction'?'수치 미공개':f.kind==='forecast-one-sided'?num(f.values[0])+' '+f.unit+' 초과 (상한 미공개)':f.values.map(num).join(' ~ ')+' '+f.unit;
  const row=el('p','muted'),link=el('a','muted',f.source);link.href=f.url;link.target='_blank';link.rel='noopener noreferrer';
  row.append(el('strong','',[(f.target||''),f.label,kinds[f.kind],value].filter(Boolean).join(' · ')),el('span','',' · 기준일 '+(f.asOf||'미확인')+' · '+f.dateKind+' '+(f.sourceDate||'')+' · 보관 '+f.retrievedOn+' · '),link,el('span','',' · '+f.note));
  detail.append(row);
 }
 target.append(detail);
 renderReportTimelines(target,facts);
}
export function renderContractReportSupplement(tableTarget,bandTarget,facts){
 const reportFacts=contractReportFacts(facts);if(!reportFacts.length)return;
 renderDailyReportFacts(tableTarget,reportFacts,{contracts:true});
 const context=el('div');context.append(el('h4','','공개 보도 범위 (참고 · 원표 아님)'));
 const band=el('div');renderContractBand(band,contractReportBand(reportFacts),{reportOnly:true});context.append(band);bandTarget.append(context);
}

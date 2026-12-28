import {contractReportFacts,contractReportBand} from '../market/phase15-daily-report-facts.mjs';
import {renderReportTimelines} from './phase15-report-timelines-ui.mjs';
import {renderContractBand} from './phase15-contracts-ui.mjs';
import {publicTableEvidence} from '../market/phase15-contract-public-editions.mjs';
const el=(tag,cls,t)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(t!==undefined)n.textContent=t;return n;};
const kinds={'forecast-range':'발표 전망','reported-range':'실적 보도','forecast-estimate':'전망/근사값','reported-estimate':'보도 추정','reported-spot':'현물 보도','reported-close':'종가 보도','reported-index':'지수 보도','reported-flow':'순유입 보도','reported-spread':'OAS 관측 보도','reported-ask':'매물 호가 표본','scenario-estimate':'조건부 모델 전망','forecast-direction':'방향 전망','forecast-one-sided':'한쪽 경계 전망'};
const num=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:3});
export function renderDailyReportFacts(target,facts,{contracts=false,expanded=new Set()}={}){
 if(!facts.length)return;
 const detail=el('details','phase15-detail');detail.dataset.detailKey='daily-facts';detail.open=contracts||expanded.has('daily-facts');
 detail.append(el('summary','','개별 보도 누적 기록 ('+facts.length+'건) – 본인 자료'),el('p','muted','출처·관측/발표일·전망/보도 구분 · 기존 원표 및 정기 수집 결과와 별도'));
 for(const f of facts.slice().sort((a,b)=>(b.sourceDate||b.asOf).localeCompare(a.sourceDate||a.asOf))){
  const value=f.kind==='forecast-direction'?'수치 미공개':f.kind==='forecast-one-sided'?num(f.values[0])+' '+f.unit+' 초과 (상한 미공개)':f.values.map(num).join(' ~ ')+' '+f.unit;
  const row=el('p','muted'),link=el('a','muted',f.source);link.href=f.url;link.target='_blank';link.rel='noopener noreferrer';
  row.append(el('strong','',[(f.target||''),f.label,kinds[f.kind],value].filter(Boolean).join(' · ')),el('span','',' · 기준일 '+(f.asOf||'미확인')+' · '+f.dateKind+' '+(f.sourceDate||'')+' · 보관 '+f.retrievedOn+' · '),link,el('span','',' · '+f.note));
  detail.append(row);
 }
 target.append(detail);
 renderReportTimelines(target,facts,{expanded});
}
export function renderContractReportSupplement(tableTarget,bandTarget,facts){
 const reportFacts=contractReportFacts(facts);if(!reportFacts.length)return;
 renderDailyReportFacts(tableTarget,reportFacts,{contracts:true});
 const context=el('div');context.append(el('h4','','공개 보도 범위 (참고 · 원표 아님)'),el('p','muted','분기별 선택된 개별 발표판 범위 · 서로 다른 발표판 사이 보간/연속 밴드 없음. 원본 출처·발표일은 표에서 확인.'));
 const band=el('div');renderContractBand(band,contractReportBand(reportFacts),{reportOnly:true,pointsOnly:true});context.append(band);
 const publicReview=publicTableEvidence(reportFacts),coverage=publicReview.coverage;
 if(coverage.connected){
  const details=el('details','phase15-detail');details.open=true;
  details.append(el('summary','','공개 원천 발표표 확인 · '+coverage.connected+'/11'),el('p','muted','TrendForce 공식 공개 발표표의 선택된 개별 사실 · E/F는 발표 당시 추정/전망 · 미표지 과거 분기는 보고 범위 · 동일 트래커 원표·실제 체결·최신 단일 판본 아님'));
  for(const e of publicReview.coordinates){
   const line=el('p','muted'),a=el('a','muted','공개 원천 발표표');a.href=e.image;a.target='_blank';a.rel='noopener noreferrer';
   const f=e.fact;
   line.append(el('strong','',e.quarter+' · '+e.label+' · '+(f?f.values.map(num).join(' ~ ')+' % QoQ':e.status)),el('span','',' · '+e.sourceDate+' 발표 · '+e.printed+' · '),a);
   if(e.newer)line.append(el('span','warning',' · 후속 보도 '+e.newer+' 있음; 같은 수치의 최신판으로 간주하지 않음'));
   details.append(line);
  }
  tableTarget.append(details);
  const publicBand=el('div');publicBand.append(el('h4','','공개 원천 발표표의 개별 범위 · '+coverage.connected+'/11'),el('p','muted','여러 발표판의 별도 좌표 · 보고 '+coverage.reported+' / 추정·전망 '+coverage.forecast+' · 판본 사이 보간·연속 밴드·공식 원표 자동 연결 없음'));
  const plot=el('div');renderContractBand(plot,publicReview.table,{reportOnly:true,pointsOnly:true});publicBand.append(plot);bandTarget.append(publicBand);
  const old=el('details');old.append(el('summary','','기존 보도 범위 및 최신판 참고'),context);bandTarget.append(old);
 }else bandTarget.append(context);
}

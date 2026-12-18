// Local user-declared research agenda, not a forecast, public posting or private account analysis.
import {planPeriod} from './phase2-quarterly-plan.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const STRATEGY_BRIEF_TOPICS=Object.freeze([
 ['outlook','중기 시장전망','상승 추세가 연구 기간 동안 지속될 근거와 반대 근거는?','long-risk-research.html#longScenario'],
 ['structural','구조적 위험','기업 신용위험 등 구조 위험이 누적되거나 완화되고 있는가?','long-risk-research.html#regimeReview'],
 ['earnings','기업실적','AI 투자 대비 수익성 및 실적 전망의 근거와 반대 자료는?','company-investment-analysis.html'],
 ['institution','기관 전망','최초 전망과 최신 수정 전망에서 달라진 전제 및 위험은?','institution-outlook.html#institutionHistory'],
 ['cash','현금 보유','현금 비중별 상승 기회비용과 하락 방어효과를 어떻게 비교할 것인가?','long-risk-research.html#portfolioPaths'],
 ['growth','성장주 비중','산업 집중위험과 분산 가정을 어떻게 검토할 것인가?','long-risk-research.html#portfolioPaths'],
 ['leverage','레버리지 자산','조정 시 손실과 회복 경로의 가정·한계는?','long-risk-research.html#portfolioPaths'],
 ['capacity','추가 매수 여력','추가 투자를 검토할 조건과 무효화 조건을 어떻게 구분할 것인가?','long-risk-research.html#cashDeploymentResearch']
].map(([id,label,question,href])=>Object.freeze({id,label,question,href})));
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const req=(v,m)=>{if(!v)throw Error(m);};
export function buildStrategyBrief(input,{consent=false,asOf}={}){
 req(consent===true&&instant(asOf)!==null&&exact(input,['ticker','start','months','notes'])&&['NDX','SPX'].includes(input.ticker),'연구 초안 이용조건·지수 확인');
 const period=planPeriod(input.start,input.months);
 req(exact(input.notes,STRATEGY_BRIEF_TOPICS.map(x=>x.id)),'8개 연구항목 확인');
 const rows=STRATEGY_BRIEF_TOPICS.map(t=>{const note=input.notes[t.id];req(typeof note==='string'&&note.length<=500&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(note),'연구 메모 형식·길이 오류');return {...t,note:note.trim(),status:note.trim()?'user-declared':'missing'};});
 const name=input.ticker==='NDX'?'나스닥100':'S&P500',kind=input.months===1?'월간':'분기',lines=[kind+' 투자전략 연구자료 초안 · '+name,period.start+' ~ '+period.end+' · 작성기준 '+asOf,'사용자 입력/미확인 자료 · 독립 검증 및 실제 전망 아님'];
 for(const row of rows){lines.push('',row.label+' — '+(row.status==='missing'?'자료 미연결':'사용자 입력 · 독립 검증 전'),row.question);if(row.note)lines.push(row.note);}
 lines.push('','개인 투자정보 제외 여부를 직접 확인. 자동 모델·계좌 반영, 공동 등록 또는 실제 승인 없음.');
 return {period,ticker:input.ticker,asOf,rows,text:lines.join('\n'),actualForecast:false,modelEligible:false,actualDelivery:false};
}

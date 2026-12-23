// Approved display names only; identifiers, algorithms, periods and verification remain unchanged.
import {researchModelDefinition} from '../analysis/phase2-model-definitions.mjs';
import {researchPeriodLabel} from '../analysis/phase2-common-contracts.mjs';
export function researchModelLabel(id){const d=researchModelDefinition(id);return d?d.label+' ('+d.id+')':String(id)+' (명칭 확인 필요)';}
export function researchIndexLabel(ticker){return ticker==='NDX'?'나스닥100 (NDX)':ticker==='SPX'?'S&P500 (SPX)':String(ticker);}
export function researchObservationPeriod(n){const label=researchPeriodLabel(n);return label?label+' ('+n+' 관측일)':n+' 관측일';}
export function researchTradingPeriod(n){
 const label=researchPeriodLabel(n);
 return label?label+' ('+n+'거래일)':n+'거래일';
}
export function referenceCaption(r){
 const legacy={63:'3개월',126:'6개월',252:'1년'}[r.horizon];
 const period=legacy?legacy+' 연구 (기존 '+r.horizon+'관측일)':researchObservationPeriod(r.horizon);
 const model=r.model==='TECHNICAL'?'별도 기술적 패턴 연구 (TECHNICAL)':researchModelLabel(r.model);
 return [researchIndexLabel(r.ticker),r.asOf,period,model].join(' / ');
}

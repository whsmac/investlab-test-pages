import {researchIndexLabel,researchModelLabel,researchObservationPeriod} from '../analysis/phase2-research-labels.mjs';
export {researchIndexLabel,researchModelLabel,researchObservationPeriod,researchTradingPeriod} from '../analysis/phase2-research-labels.mjs';
export function referenceCaption(r){
 const legacy={63:'3개월',126:'6개월',252:'1년'}[r.horizon];
 const period=legacy?legacy+' 연구 (기존 '+r.horizon+'관측일)':researchObservationPeriod(r.horizon);
 const model=r.model==='TECHNICAL'?'별도 기술적 패턴 연구 (TECHNICAL)':researchModelLabel(r.model);
 return [researchIndexLabel(r.ticker),r.asOf,period,model].join(' / ');
}

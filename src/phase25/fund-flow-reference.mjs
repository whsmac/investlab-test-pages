import {LIPPER_US_EQUITY as fund} from '../market/phase15-use-followup.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {adjacentPeriods} from './observation-status.mjs';
import {trackerAges} from './tracker-model.mjs';

// Reuters rounded its later account of the week ended September 9.
export const roundedFlow=p=>p.date==='2026-09-09'&&p.published==='2026-09-18'&&p.value===-32;

// A dated news report does not establish that it was available at that
// day's close. Never overwrite the original or look past a disputed week.
export function fundFlowAt(asOf){
 if(!validDay(asOf))return null;
 const known=r=>validDay(r.date)&&validDay(r.published)&&r.date<=r.published&&r.published<asOf;
 const rows=fund.points.filter(known);
 const [prior,latest]=rows.slice(-2);
 if(!prior||!latest||!adjacentPeriods('주간',prior,latest)||
    Date.parse(asOf)-Date.parse(latest.date)>trackerAges['주간']*86400000||
    ![prior,latest].every(r=>Number.isFinite(r.value)&&r.url))return null;
 const conflicts=[...fund.otherVintages,fund.priorVintage].filter(r=>known(r)&&
  [prior,latest].some(p=>p.date===r.date&&p.value!==r.value));
 const change=conflicts.length?null:Number((latest.value-prior.value).toFixed(2));
 const summary=conflicts.length?'후속 보도 수치 불일치 · 증감 보류':
  '전주 대비 '+(change>0?'+':'')+change.toFixed(2)+' 십억 USD';
 const describe=r=>r.date+' 종료 '+r.value+' ('+r.published+' 보도)';
 return {prior,latest,change,conflicts,observations:rows.length,source:fund.source,kind:fund.kind,
  detail:fund.source+' · 미국 주식형 펀드 순유입 보고(십억 USD) · '+describe(prior)+' → '+
   describe(latest)+' · '+summary+' · 기관 순매매와 구분 · ICI와 합산 및 모델 입력 제외'};
}

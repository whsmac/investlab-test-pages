// B320, 1.5 commit 41e89acc. Review metadata only, never market values.
import {trackerSourceGap,trackerSourceGapLabel} from '../market/phase15-tracker-source-gap-register.mjs';

export const reviewedAt='2026-12-29T16:28:02.348Z';
export function sourceGap(id,now=Date.now()){
 if(!(Number(now)>=Date.parse(reviewedAt)))return null;
 const gap=trackerSourceGap(id);
 return gap?{...gap,label:trackerSourceGapLabel(id)}:null;
}

import snapshot from './gap-snapshot.mjs';
const categories={
 'free-exact-unconfirmed':'동일 정의의 무료 원표 미확인',
 'basis-unverified':'원행·산식·비교 기준 미대조',
 'license-limited':'특정 원표의 제품 이용권 제한',
 'paid-detail-observed':'일부 상세표 유료 확인'
};
const conditions={'paid-detail':'상세 자료 유료','product-license':'제품 사용 조건 별도 · 비용 미확인','access-failed':'접근 실패 · 유료 여부 미확인'};
export function disposition(now=Date.now()){
 if(!(+now>=Date.parse(snapshot.preparedAt)))return null;
 const items=snapshot.items.map(r=>({...r,label:r.unavailable?'확보 불가 확정':categories[r.classification],
  constraints:r.constraints.map(c=>({...c,label:conditions[c.condition]}))}));
 const tracked=items.filter(r=>r.id!=='inventory');
 const counts=new Map();
 for(const r of tracked)counts.set(r.label,(counts.get(r.label)??0)+1);
 const summary=[...counts].map(([label,n])=>label+' '+n+'개');
 if(!tracked.some(r=>r.unavailable))summary.push('확보 불가 확정 0개');
 return {items,checkedOn:snapshot.checkedOn,summary:summary.join(' · ')};
}

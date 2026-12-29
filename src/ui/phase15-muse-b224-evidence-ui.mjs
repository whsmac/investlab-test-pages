import {MUSE_HANDOFF,ndxReferences,ndxMarginStatus,cdxSettlement} from '../market/phase15-muse-b224-evidence.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function renderNdxPublicEvidence(expanded=false){
 const root=el('details');root.className='phase15-detail';root.dataset.detailKey='ndx-public-evidence';root.open=expanded;
 root.append(el('summary','Nasdaq-100 2027 EPS 전망 비교 · 순이익률 미확보'));
 root.append(el('p',MUSE_HANDOFF+' · B223/B224 보강 자료 재사용. 원래 트래커 판본과 동일하다고 확정하지 않음.'));
 for(const r of ndxReferences){
  const p=el('p',r.title+' '+r.value+' · 추정/전망 · '+r.basis+' · ');
  const a=el('a',r.source);a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';p.append(a);root.append(p);
 }
 root.append(el('p',ndxMarginStatus));return root;
}
export function renderCdxSettlementReference(expanded=false){
 const r=cdxSettlement;
 const root=el('details');root.className='phase15-detail';root.dataset.detailKey='cdx-settlement-reference';root.open=expanded;
 const a=el('a',r.source);a.href=r.url;a.target='_blank';a.rel='noopener noreferrer';
 root.append(el('summary','CDX HY 공식 정산가격 참고 (bp와 별도)'),
  el('p',r.instrument+' · Series '+r.series+' V'+r.version+' · 만기 '+r.maturity+' · fixed coupon 원자료 '+r.fixedCouponRaw),
  el('p',r.rawPrice+' · '+r.unit+' · 평가 '+r.valuation+' · 게시 '+r.publication),a,
  el('p','B223 공개자료 재사용 · 트래커의 거래 표본 등가 스프레드(bp)와 동일값 아님. V1/V2·마감시각·가격 단위 확인 전 환산하거나 수치 대조를 통과 처리하지 않음.'));
 return root;
}

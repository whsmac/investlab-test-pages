import {eventCandidateComposeLink} from '../analysis/shared-compose-context.mjs';
// Explicit local candidate coordinate only; never send source text, private records or price data.
export function appendEventOpinionLink(container,ticker,event){
 const href=eventCandidateComposeLink(ticker,event);if(!href)return null;
 const a=document.createElement('a');a.textContent='동일 사건번호로 지식센터 연구 입력';
 a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';
 a.dataset.eventOpinionNumber=new URLSearchParams(href.split('#')[1]).get('number');
 a.style.cssText='display:flex;align-items:center;min-height:48px;overflow-wrap:anywhere;margin-block:4px';
 container.append(a);return a;
}

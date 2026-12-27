// Direct NY Fed official overnight operations. A deliberate alternative to outstanding balances
// and regular-only SRF usage: include every qualifying finalized operation, even exercises.
export const REPO_GROUP='nyfed-overnight-ops';
export const REPO_SOURCE='Federal Reserve Bank of New York';
export const REPO_RIGHTS='https://www.newyorkfed.org/privacy/termsofuse.html';
export const repoNotice=retrievedOn=>'© '+retrievedOn.slice(0,4)+' Federal Reserve Bank of New York. Content from the New York Fed subject to the Terms of Use at newyorkfed.org.';
export const REPO_SERIES=Object.freeze({on_rrp:'NYFED_OVERNIGHT_RRP_TREASURY_ACCEPTED_ALL',srf:'NYFED_OVERNIGHT_REPO_ACCEPTED_ALL'});
export const REPO_ALTERNATIVE=Object.freeze({
 on_rrp:'뉴욕연준 당일 국채 담보 Overnight Reverse Repo 낙찰액 합계 (시험 포함; 잔액 아니며 트래커 정의 미대조)',
 srf:'뉴욕연준 당일 모든 Overnight Repo 낙찰액 합계 (국채·기관채·MBS, 시험 포함; 정규 SRF 사용액과 동일 여부 미대조)'
});
export const REPO_FIELDS=Object.freeze(['operationDate','acceptedUSDMillions','operationIds']);
const valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function repoSourceWindow(url){
 const m=typeof url==='string'&&url.match(/^https:\/\/markets\.newyorkfed\.org\/api\/rp\/results\/search\.json\?startDate=(\d{4}-\d\d-\d\d)&endDate=(\d{4}-\d\d-\d\d)&operationTypes=Repo%2CReverse%20Repo&term=overnight$/);
 if(!m||!valid(m[1])||!valid(m[2])||m[1]>m[2]||Date.parse(m[2])-Date.parse(m[1])>1100*86400000)return null;
 return {first:m[1],last:m[2]};
}
export function validRepoRow(r){
 if(!Array.isArray(r)||r.length!==3||!valid(r[0])||[0,6].includes(new Date(r[0]+'T00:00:00Z').getUTCDay())||typeof r[1]!=='string'||!/^\d+(\.\d{1,6})?$/.test(r[1])||!Number.isFinite(+r[1])||+r[1]>1e7||typeof r[2]!=='string')return false;
 const ids=r[2].split(';'),date=r[0].slice(5,7)+r[0].slice(8,10)+r[0].slice(2,4);
 return ids.length>=1&&ids.length<=20&&ids.every((v,i)=>new RegExp('^RP '+date+' [1-9]\\d*$').test(v)&&(!i||v>ids[i-1]));
}

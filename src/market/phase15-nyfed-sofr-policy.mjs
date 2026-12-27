// Direct NY Fed published SOFR, not FRED, underlying DTCC records, averages or index.
export const SOFR_SERIES='NYFED_SOFR';
export const SOFR_RIGHTS='https://www.newyorkfed.org/privacy/termsofuse.html';
export const SOFR_SOURCE='Federal Reserve Bank of New York';
export const SOFR_PAGE='https://www.newyorkfed.org/markets/reference-rates/sofr/';
export const SOFR_METHOD='https://www.newyorkfed.org/markets/reference-rates/additional-information-about-reference-rates';
export const SOFR_NOTICE='The Secured Overnight Financing Rate (SOFR) Data is subject to the Terms of Use posted at newyorkfed.org. The New York Fed is not responsible for publication of the SOFR Data by InvestLab, does not endorse any particular republication, and has no liability for your use. InvestLab is not affiliated with the New York Fed. The New York Fed does not sanction, endorse, or recommend any products or services offered by InvestLab. The SOFR Data is calculated using data provided under a license granted to the New York Fed by DTCC Solutions LLC (Solutions), an affiliate of The Depository Trust & Clearing Corporation. Solutions, its affiliates, and third parties from which they obtained data have no liability for the content of this material.';
const valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function sofrSourceWindow(url){
 const m=typeof url==='string'&&url.match(/^https:\/\/markets\.newyorkfed\.org\/api\/rates\/secured\/sofr\/search\.json\?startDate=(\d{4}-\d\d-\d\d)&endDate=(\d{4}-\d\d-\d\d)&type=rate$/);
 if(!m||!valid(m[1])||!valid(m[2])||m[1]>m[2]||Date.parse(m[2])-Date.parse(m[1])>1100*86400000)return null;
 return {first:m[1],last:m[2]};
}
export function validSofrRow(r){
 return Array.isArray(r)&&r.length===3&&valid(r[0])&&![0,6].includes(new Date(r[0]+'T00:00:00Z').getUTCDay())&&typeof r[1]==='string'&&/^-?\d+(\.\d+)?$/.test(r[1])&&Number.isFinite(+r[1])&&+r[1]>-100&&+r[1]<100&&['','Y'].includes(r[2]);
}

// Descriptive statistics from the EXACT selected historical case paths, not predictive probabilities.
import {FACTORIAL_POLICY} from './wave-factorial.mjs';
const finite=Number.isFinite,mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const quantile=(a,p)=>{const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*p,k=Math.floor(i);return s[k]+(s[Math.min(k+1,s.length-1)]-s[k])*(i-k);};
export function summarizeOverviewCases(matches,{horizon,thresholdPct}={}){
 if(!Array.isArray(matches)||!Number.isInteger(horizon)||horizon<1||horizon>252||!finite(thresholdPct)||thresholdPct<=0||thresholdPct>=100||matches.length>FACTORIAL_POLICY.maxMatches)throw Error('사례 통계 조건 오류');
 const paths=matches.map(m=>m.futurePathPct);
 if(paths.some(p=>!Array.isArray(p)||p.length!==horizon||p.some(v=>!finite(v)||v<=-100)))throw Error('사례 경로 오류');
 if(paths.length<FACTORIAL_POLICY.minMatches)return null;
 const n=paths.length,end=paths.map(p=>p.at(-1)),up=end.filter(v=>v>0).length,down=end.filter(v=>v<0).length;
 const highs=paths.map(p=>Math.max(0,...p)),lows=paths.map(p=>Math.min(0,...p));
 const mdds=paths.map(p=>{let peak=100,dd=0;for(const v of p){const price=100+v;peak=Math.max(peak,price);dd=Math.min(dd,100*(price/peak-1));}return dd;});
 const events=lows.filter(v=>v<=-thresholdPct).length;
 return {count:n,horizon,thresholdPct,median:quantile(end,.5),mean:mean(end),p10:quantile(end,.1),p90:quantile(end,.9),minEnd:Math.min(...end),maxEnd:Math.max(...end),up,down,flat:n-up-down,events,frequency:events/n,maxRise:Math.max(...highs),maxDrop:Math.min(...lows),worstDrawdown:Math.min(...mdds),medianDrawdown:quantile(mdds,.5),modelEligible:false};
}
// Reject summary inconsistent with plotted cohort. Missing summaries never inferred from a median path.
export function checkedOverviewSummary(s,{count,horizon,thresholdPct,terminal,frequency}={}){
 if(!s||!Number.isInteger(count)||count<FACTORIAL_POLICY.minMatches||count>FACTORIAL_POLICY.maxMatches||!Number.isInteger(horizon)||horizon<1||horizon>252||!finite(thresholdPct)||thresholdPct<=0||thresholdPct>=100||!finite(terminal)||terminal<=-100||!finite(frequency)||frequency<0||frequency>1)return null;
 const nums=['median','mean','p10','p90','minEnd','maxEnd','maxRise','maxDrop','worstDrawdown','medianDrawdown'];
 if(s.count!==count||s.horizon!==horizon||s.thresholdPct!==thresholdPct||s.modelEligible!==false||!nums.every(k=>finite(s[k]))||![s.up,s.down,s.flat,s.events].every(n=>Number.isInteger(n)&&n>=0&&n<=count)||s.up+s.down+s.flat!==count||Math.abs(s.median-terminal)>1e-8||Math.abs(s.events/count-frequency)>1e-8||Math.abs(s.frequency-frequency)>1e-8||!finite(s.frequency)||s.minEnd>s.p10||s.p10>s.median||s.median>s.p90||s.p90>s.maxEnd||s.mean<s.minEnd-1e-8||s.mean>s.maxEnd+1e-8||s.maxRise<Math.max(0,s.maxEnd)||s.maxDrop>Math.min(0,s.minEnd)||s.worstDrawdown>s.medianDrawdown||s.medianDrawdown>0||s.worstDrawdown<=-100||s.maxDrop<=-100)return null;
 // Necessary internal consistency conditions; not proof of source authenticity.
 if(s.minEnd<=-100||s.maxRise<0||s.maxDrop>0||s.worstDrawdown>s.maxDrop+1e-8||((s.up>0)!==(s.maxEnd>0))||((s.down>0)!==(s.minEnd<0))||(s.flat>0&&(s.minEnd>0||s.maxEnd<0))||(s.up>count/2&&s.median<=0)||(s.down>count/2&&s.median>=0)||((s.events>0)!==(s.maxDrop<=-thresholdPct)))return null;
 return s;
}

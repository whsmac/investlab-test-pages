// Local-only presentation adapter, no network, persistence, or forecast.
import {analyzeMultiTimeframeWaves,buildCompletedWaveBars} from '../analysis/wave-timeframes.mjs';
import {researchWaveFeatures} from '../analysis/wave-features.mjs';
import {researchImpulseCandidates} from '../analysis/wave-impulse.mjs';
import {researchWaveStructure} from '../analysis/wave-structure.mjs';
export const MAX_WAVE_FILE=2_000_000;
export function validateWaveInput(p){
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).sort().join('|')!=='asOf|calendarSessions|format|rows|ticker'||p.format!=='INVESTLAB_LOCAL_WAVE_INPUT_V1')throw Error('wave input format');
 const {ticker,calendarSessions,rows,asOf}=p;
 if(!Array.isArray(calendarSessions)||calendarSessions.some(d=>[0,6].includes(new Date(d).getUTCDay())))throw Error('candidate trading sessions required');
 const multi=analyzeMultiTimeframeWaves({ticker,calendarSessions,rows,asOf});
 return {ticker,calendarSessions,rows,asOf,multi};
}
export function sampleWaveInput(ticker='NDX'){
 const calendarSessions=[];for(let i=0;calendarSessions.length<800;i++){const d=new Date(Date.UTC(2022,0,3+i));if(![0,6].includes(d.getUTCDay()))calendarSessions.push(d.toISOString().slice(0,10));}
 const rows=calendarSessions.slice(0,-1).map((date,i)=>({date,close:i===620?null:Math.round(100*(1+i*.0008)*(1+.12*Math.sin(i/17)+.06*Math.sin(i/6))*100)/100}));
 return {format:'INVESTLAB_LOCAL_WAVE_INPUT_V1',ticker,calendarSessions,rows,asOf:rows.at(-1).date};
}
export function waveView(p,frame='WEEK',thresholdPct=5){
 if(!['DAY','WEEK','MONTH'].includes(frame)||![3,5,10].includes(thresholdPct))throw Error('wave controls');
 const {multi,...input}=validateWaveInput(p),f=multi.frames.find(x=>x.frame===frame),scale=f.scales.find(x=>x.thresholdPct===thresholdPct);
 const bars=frame==='DAY'?input:buildCompletedWaveBars(input,frame);
 const features=researchWaveFeatures(input).frames.find(x=>x.frame===frame).scales.find(x=>x.thresholdPct===thresholdPct)?.features??null;
 const impulses=researchImpulseCandidates(input).candidates.filter(x=>x.frame===frame&&x.thresholdPct===thresholdPct);
 const structure=bars.rows.length?researchWaveStructure({ticker:input.ticker,calendarSessions:bars.calendarSessions,rows:bars.rows,asOf:bars.rows.at(-1).date,thresholdPct}):null;
 // Plot latest 240 observed/expected bars, preserving missing bars as explicit gaps.
 const visible=bars.rows.slice(-240),dates=new Set(visible.map(r=>r.date));
 const pivots=(scale?.segments??[]).flatMap(s=>s.pivots).filter(p=>dates.has(p.date));
 return {ticker:input.ticker,inputAsOf:input.asOf,frame,asOf:f.asOf,thresholdPct,visible,pivots,provisional:scale?.active?.provisional??null,missingCount:scale?.missingCount??0,barCount:bars.rows.length,features,impulses,events:(structure?.segments??[]).flatMap(s=>s.events).slice(-12).reverse(),support:structure?.active?.support??null,calendarVerified:false,modelEligible:false,alertsEnabled:false,probability:null};
}

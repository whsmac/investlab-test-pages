// Exploratory close-only rules, not the original analyst's visual classifications,
// real-time issued signals or an investment model. Fixed research rules; no fitting.
import {TOP_PATTERNS} from './phase2-pattern-claims.mjs';
import {splitEventRows,RESEARCH_START} from './phase2-event-discovery.mjs';
const ids=TOP_PATTERNS.map(p=>p[0]),req=(ok,msg)=>{if(!ok)throw Error(msg)},mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const drop=(a,b)=>100*(a/b-1),day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export const PRICE_TOP_RULES=Object.freeze({version:'close-only-v1',lookback:60,pivotConfirmation:2,nearPct:3,minimumDepthPct:3,signalRecent:5,horizon:20,outcomeDropPct:5});
export const PRICE_TOP_DESCRIPTIONS=Object.freeze({
 'single-top':'최근 확인 고점 1개, 이전 확인 저점보다 3% 이상 높고 이전 저점 하향 이탈(최근 5점). 유사 쌍봉 제외.',
 'double-top':'5점 이상 떨어진 최근 고점 2개가 3% 이내, 중간 저점 낙폭 3% 이상, 목선 하향 이탈(최근 5점).',
 'head-shoulders':'5점 이상 떨어진 최근 고점 3개, 양 어깨 3% 이내·머리 3% 이상 높음, 두 저점 중 낮은 목선 하향 이탈(최근 5점).',
 'rounded-top':'최근 5점 직전 25점의 5점 평균 5개가 상승 2단계·하락 2단계, 중간 고점 높이 3% 이상, 첫 평균 하향 이탈.',
 'inverse-cup-handle':'최근 5점 직전 30점의 5점 평균 6개가 2단계 상승·2단계 하락·반등, 고점 높이 3% 이상, 손잡이 저점 평균 하향 이탈.',
 'rising-wedge':'확인 고점 3개·저점 3개 상승, 상승 기울기 하단이 상단보다 큼, 3점의 고저 간격 수렴, 마지막 저점 이후 추정 하단 하향 이탈.',
 'broadening-rising-wedge':'확인 고점 3개·저점 3개 상승, 상승 기울기 상단이 하단보다 큼, 3점의 고저 간격 확산, 마지막 저점 이후 추정 하단 하향 이탈.'
});
function points(a){const high=[],low=[];for(let i=2;i<a.length-2;i++){const p=a[i],near=[a[i-2],a[i-1],a[i+1],a[i+2]];if(near.every(x=>x<p))high.push({i,p});if(near.every(x=>x>p))low.push({i,p});}return {high,low};}
const similar=(a,b)=>a>0&&b>0&&100*(Math.max(a,b)/Math.min(a,b)-1)<=PRICE_TOP_RULES.nearPct;
const depth=(high,low)=>drop(low,high)<=-PRICE_TOP_RULES.minimumDepthPct;
const spaced=p=>p.every((x,i)=>i===0||x.i-p[i-1].i>=5);
function crossed(a,line,after){for(let i=Math.max(a.length-5,after+1,1);i<a.length;i++){const p=line(i-1),q=line(i);if(a[i-1]>=p&&a[i]<q&&q>0)return true;}return false;}
const increasing=p=>p.every((v,i)=>i===0||v.p>p[i-1].p);
function wedge(a,high,low){
 const h=high.slice(-3),l=low.slice(-3);if(h.length!==3||l.length!==3||!increasing(h)||!increasing(l)||!spaced(h)||!spaced(l))return null;
 // Three chronological alternating pairs, not unrelated unpaired extrema.
 const order=[...h.map(x=>({...x,k:'h'})),...l.map(x=>({...x,k:'l'}))].sort((x,y)=>x.i-y.i);if(order.some((x,i)=>i&&x.k===order[i-1].k))return null;
 const widths=h.map((x,i)=>x.p-l[i].p);if(widths.some(x=>x<=0))return null;
 const hs=(h[2].p-h[0].p)/(h[2].i-h[0].i),ls=(l[2].p-l[0].p)/(l[2].i-l[0].i),line=i=>l[2].p+ls*(i-l[2].i);
 if(!crossed(a,line,Math.max(h[2].i,l[2].i)))return null;
 if(ls>hs&&widths[0]>widths[1]&&widths[1]>widths[2])return 'rising-wedge';
 if(hs>ls&&widths[0]<widths[1]&&widths[1]<widths[2])return 'broadening-rising-wedge';return null;
}
function rounded(a,count){const end=a.length-5,start=end-count*5,b=[];for(let i=start;i<end;i+=5)b.push(mean(a.slice(i,i+5)));if(!(b[0]<b[1]&&b[1]<b[2]&&b[2]>b[3]&&b[3]>b[4]&&depth(b[2],Math.max(b[0],b[4]))))return false;
 if(count===5)return crossed(a,()=>b[0],end-1);
 return b[5]>b[4]&&b[5]<b[2]&&crossed(a,()=>b[4],end-1);
}
export function recognizeCloseTopPatterns(a){
 req(Array.isArray(a)&&a.length===PRICE_TOP_RULES.lookback&&a.every(x=>Number.isFinite(x)&&x>0),'직전 60개 종가 필요');const {high,low}=points(a),out=Object.fromEntries(ids.map(id=>[id,false]));const top=high.at(-1),prior=top&&low.filter(x=>x.i<top.i).at(-1);
 if(top&&prior&&top.i>=a.length-15&&depth(top.p,prior.p)&&!high.slice(0,-1).some(x=>top.i-x.i<=20&&similar(top.p,x.p)))out['single-top']=crossed(a,()=>prior.p,top.i);
 const h2=high.slice(-2);if(h2.length===2&&spaced(h2)&&similar(h2[0].p,h2[1].p)){const neck=low.filter(x=>x.i>h2[0].i&&x.i<h2[1].i).sort((a,b)=>a.p-b.p)[0];if(neck&&depth(Math.min(...h2.map(x=>x.p)),neck.p))out['double-top']=crossed(a,()=>neck.p,h2[1].i);}
 const h3=high.slice(-3);if(h3.length===3&&spaced(h3)&&similar(h3[0].p,h3[2].p)&&depth(h3[1].p,Math.max(h3[0].p,h3[2].p))){const valleys=[0,1].map(i=>low.filter(x=>x.i>h3[i].i&&x.i<h3[i+1].i).sort((a,b)=>a.p-b.p)[0]);if(valleys.every(Boolean))out['head-shoulders']=crossed(a,()=>Math.min(...valleys.map(x=>x.p)),h3[2].i);}
 out['rounded-top']=rounded(a,5);out['inverse-cup-handle']=rounded(a,6);const w=wedge(a,high,low);if(w)out[w]=true;return out;
}
function outcome(g,i){const a=g.slice(i,i+21),base=a[0].close;let peak=base,mdd=0,hit=null;for(let j=1;j<a.length;j++){peak=Math.max(peak,a[j].close);mdd=Math.min(mdd,drop(a[j].close,peak));if(hit===null&&drop(a[j].close,base)<=-5)hit=j;}
 const before=hit===null?[]:a.slice(0,hit),highest=before.length?Math.max(...before.map(x=>x.close)):null,first=before.findIndex(x=>x.close===highest),last=before.findLastIndex(x=>x.close===highest);
 return {anchor:a[0].date,end:a.at(-1).date,returnPct:drop(a.at(-1).close,base),maxDrawdownPct:mdd,event:hit!==null,firstHitSession:hit,firstHitDate:hit===null?null:a[hit].date,firstPeakLead:hit===null?null:first,lastPeakLead:hit===null?null:last,firstPeak:hit===null?null:a[first].date,lastPeak:hit===null?null:a[last].date};}
function summarize(rows){return ids.map(pattern=>{let tp=0,fp=0,fn=0,tn=0;const present=[],absent=[],hits=[];for(const r of rows){const yes=r.patterns[pattern];(yes?present:absent).push(r);if(yes&&r.event){tp++;hits.push(r)}else if(yes)fp++;else if(r.event)fn++;else tn++;}const stats=a=>({count:a.length,returnPct:mean(a.map(x=>x.returnPct)),drawdownPct:mean(a.map(x=>x.maxDrawdownPct))});return {pattern,tp,fp,fn,tn,present:stats(present),absent:stats(absent),firstPeakLead:mean(hits.map(x=>x.firstPeakLead)),lastPeakLead:mean(hits.map(x=>x.lastPeakLead)),firstHitLead:mean(hits.map(x=>x.firstHitSession)),positivePeakLeadCount:hits.filter(x=>x.firstPeakLead>0).length};});}
export function reviewPublishedCloseTopPatterns(history,ticker,{consent=false}={}){
 req(consent===true&&['NDX','SPX'].includes(ticker)&&day(history?.asOf),'기존 게시 이력 및 개인 이용 확인 필요');const raw=history?.series?.[ticker]?.rows;req(Array.isArray(raw)&&raw.length<=12000&&raw.every(r=>day(r?.date)),'선택 지수 이력 미확보 또는 날짜 오류');const data=raw.filter(r=>r.date<=history.asOf);const groups=splitEventRows(data),daily=[],nonoverlap=[];let warmup=0,unfinished=0;
 for(const g of groups){warmup+=Math.min(59,g.length);for(let i=59;i<g.length;i++){if(i+20>=g.length){unfinished++;continue;}const row={...outcome(g,i),patterns:recognizeCloseTopPatterns(g.slice(i-59,i+1).map(x=>x.close))};daily.push(row);if((i-59)%20===0)nonoverlap.push(row);}}
 return {ticker,version:PRICE_TOP_RULES.version,sourceThrough:history.asOf,from:groups[0]?.[0]?.date??null,through:groups.at(-1)?.at(-1)?.date??null,warmup,unfinished,groups:groups.length,daily:{count:daily.length,events:daily.filter(r=>r.event).length,summaries:summarize(daily),rows:daily},nonoverlap:{count:nonoverlap.length,events:nonoverlap.filter(r=>r.event).length,summaries:summarize(nonoverlap),rows:nonoverlap},sourceMode:'existing-price-close',actualIssuedSignals:false,calendarVerified:false,pointInTimeVerified:false,modelEligible:false,sourceStart:RESEARCH_START};
}

import {researchModelLabel} from './phase2-research-display.mjs';
const line=(r,tag,s)=>{const x=document.createElement(tag);x.textContent=s;r.append(x);return x;};
const pct=v=>v===null?'미확인':(100*v).toFixed(1)+'%';
const num=v=>v===null?'미확인':v.toFixed(2);
export function showRates(root,m,event='급락'){
 const rate=(label,value,count,total,reason)=>line(root,'p',label+' '+pct(value)+' · '+(total?count+'/'+total+'건':reason));
 rate(event+' 포착률',m.recall,m.tp,m.tp+m.fn,event+' 표본 없음');
 rate('미탐률',m.missRate,m.fn,m.tp+m.fn,event+' 표본 없음');
 rate('경보 적중률',m.precision,m.tp,m.tp+m.fp,'경보 없음');
 rate('비'+event+' 구간 오경보율',m.falsePositiveRate,m.fp,m.fp+m.tn,'비'+event+' 표본 없음');
 rate('전체 경보 중 오경보 비율',m.falseDiscoveryRate,m.fp,m.tp+m.fp,'경보 없음');
 line(root,'p',m.leadCount?'평균 선행 관측일 '+num(m.meanLeadSessions)+' (포착 '+m.leadCount+'건 · 최소 '+m.leadMin+'일 · 최대 '+m.leadMax+'일)':'포착 사례가 없어 선행기간 미확인');
 if(m.availabilityCount)line(root,'p','포착 경보 기록부터 최초 충족 종가 가용까지 평균 '+num(m.meanHoursToAvailability)+'시간 · '+m.availabilityCount+'건');
}
export function showPairs(root,r,id='wrPairs'){
 const event=r.direction==='up'?'급등':'급락';
 const box=line(root,'details','');box.id=id;
 line(box,'summary','같은 기간의 경보 비교 · '+r.pairedCount+'건');
 if(!r.pairedCount){line(box,'p','비교 가능한 기간 없음');return;}
 line(box,'p','모델별 포착 사례가 달라도 함께 포착한 사건의 발행시각은 같습니다. 달력일은 기준일부터 세며 관측일과의 차이에는 휴장일도 포함될 수 있습니다.');
 for(const c of r.comparisons){
  const left=researchModelLabel(c.left),right=researchModelLabel(c.right);
  line(box,'h4',left+' / '+right);
  const split=(title,x,n,last)=>line(box,'p',title+' '+n+'건 · 양쪽 경보 '+x.both+'건 · '+left+'만 '+x.leftOnly+'건 · '+right+'만 '+x.rightOnly+'건 · '+last+' '+x.neither+'건');
  if(r.eventCount)split(event,c.events,r.eventCount,'동시 미탐');
  else line(box,'p',event+' 표본 없음');
  if(r.nonEventCount)split('비'+event+' 중 오경보 비교',c.quiet,r.nonEventCount,'양쪽 미경보');
  else line(box,'p','비'+event+' 표본 없음');
  if(!c.events.both){line(box,'p','공통 포착 없음');continue;}
  line(box,'p','공통 포착 평균 '+num(c.sessions)+'관측일 · '+num(c.days)+'달력일 · 일수 차이 '+c.gaps+'건 · 앞선 종가 공개 지연으로 최초 충족 확인이 늦어진 경우 '+c.late+'건');
  if(c.earlierByHours!==null)line(box,'p',c.earlierByHours===0?'평균 기록시각 차이 없음':(c.earlierByHours>0?left:right)+' 기록이 평균 '+num(Math.abs(c.earlierByHours))+'시간 빠름');
 }
}

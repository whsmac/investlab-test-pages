import {researchModelLabel} from './phase2-research-display.mjs';

export function showWindowEvidence(root,row,event){
 const c=row.coverage;
 const note=text=>{
  const p=document.createElement('p');
  p.textContent=text;p.style.overflowWrap='anywhere';root.append(p);
 };
 const total=c.received+c.missing.length+c.waiting.length;
 note(event+' 관측 계획 '+c.start+' ~ '+row.end+' · 종가 확보 '+c.received+'/'+total+'건');
 note('입력 마감 '+c.cutoff+' · 발행 선언 '+c.issued);
 const baseline={missing:'기준 종가 없음',late:'기준 종가 마감 후 확보',ready:'기준 종가 마감 이내 확보'};
 note(baseline[c.baseline]+(c.baselineAvailableAt?' · '+c.baselineAvailableAt:''));
 if(c.missing.length)note('종가 누락 '+c.missing.length+'건 · '+c.missing.join(', '));
 if(c.waiting.length)note('관측 대기 '+c.waiting.length+'건 (UTC 당일 이후) · '+c.waiting.join(', '));
 if(c.missingModels.length)note('예측 누락 · '+c.missingModels.map(id=>researchModelLabel(id)).join(', '));
 if(c.mismatchedModels.length)note('기준 종가 불일치 · '+c.mismatchedModels.map(id=>researchModelLabel(id)).join(', '));
 if(row.status!=='paired')note('평가 제외 · 포착·미탐·오경보 집계에 포함하지 않습니다.');
}

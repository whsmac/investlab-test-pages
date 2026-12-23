import {reviewFormationEvidence,FORMATION_CATEGORIES} from '../analysis/phase2-pattern-formation-evidence.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
let result=null,ticker=null,packet=null,epoch=0;
function clear(){++epoch;packet=null;$('pfEvidenceFile').value='';$('pfEvidenceOutput').replaceChildren();$('pfEvidenceStatus').textContent='자료 미연결';}
function sync(){const ready=$('pfEvidenceConsent').checked&&result?.matches?.length>0&&['NDX','SPX'].includes(ticker);$('pfEvidenceCase').disabled=!ready;$('pfEvidenceFile').disabled=!ready;}
export function setFormationEvidenceContext(next,t){clear();result=next;ticker=t;$('pfEvidenceConsent').checked=false;$('pfEvidenceCase').replaceChildren(...(next?.matches??[]).map((c,i)=>new Option((i+1)+'번 '+c.start+' ~ '+c.end,String(i))));sync();}
function render(){const root=$('pfEvidenceOutput');root.replaceChildren();if(!packet)return;
 try{const r=reviewFormationEvidence(packet,result,{ticker,caseIndex:Number($('pfEvidenceCase').value),asOf:new Date().toISOString(),consent:$('pfEvidenceConsent').checked});const names={'historical-start':'과거 형성 시작 전','historical-end':'과거 형성 종료일 시작 전','current-start':'현재 시작 전','current-end':'현재 종료일 시작 전'};
 renderWindowPairs(root,r.windowPairs);
 const report=add(root,'div');report.className='wave-scroll scroll';const table=add(report,'table'),head=add(add(table,'thead'),'tr');for(const x of ['시점',...FORMATION_CATEGORIES.map(x=>x[1])])add(head,'th',x);const body=add(table,'tbody');
 for(const s of r.snapshots){const row=add(body,'tr');row.dataset.formationSnapshot=s.role;add(row,'th',names[s.role]+' · '+s.date);for(const g of s.groups){const td=add(row,'td',g.records.length?g.records.length+'건':'미확보');td.dataset.formationCategory=g.id;}}
 for(const s of r.snapshots){const d=add(root,'details');d.dataset.formationDetail=s.role;add(d,'summary',names[s.role]+' · '+s.date+' · 근거 상세');for(const g of s.groups){add(d,'h4',g.label);if(!g.records.length)add(d,'p','가용 근거 미확보');for(const r of g.records){const item=add(d,'article');item.dataset.formationRecord=r.id;add(item,'p',r.institution+' · 관측 '+r.observedOn+' · 공표 '+r.publishedAt+' · 가용 '+r.availableAt);add(item,'p',r.evidence);const link=add(item,'a','선언 원문 (미검증)');link.href=r.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';}}}
 $('pfEvidenceStatus').textContent='4개 시점·4개 분야 · 선택 사례 '+(r.caseIndex+1)+'번 · 원본/가용시점 독립 검증 전 · 인과 및 모델 반영 없음';
 }catch(e){$('pfEvidenceStatus').textContent='검토 보류: '+e.message;}
}
$('pfEvidenceConsent').onchange=()=>{clear();sync();};$('pfEvidenceClear').onclick=()=>{$('pfEvidenceConsent').checked=false;clear();sync();};$('pfEvidenceCase').onchange=render;
$('pfEvidenceFile').onchange=async()=>{const f=$('pfEvidenceFile').files[0];clear();const n=epoch;try{if(!f||!f.size||f.size>4000000||!$('pfEvidenceConsent').checked||!result)throw Error('파일 및 이용조건 확인');const p=JSON.parse(await f.text());if(n!==epoch||!$('pfEvidenceConsent').checked)return;packet=p;render();}catch(e){if(n===epoch)$('pfEvidenceStatus').textContent='검토 보류: '+e.message;}};
setFormationEvidenceContext(null,null);

function renderWindowPairs(root,pairs){
 const box=add(root,'section');
 box.id='pfWindowPairs';
 box.style.overflowWrap='anywhere';
 add(box,'h3','시장 참여자의 반복 행동 가설 검토');
 const both=pairs.filter(p=>p.comparable).length;
 add(box,'p','같은 기관명·분야의 근거가 양쪽에 있는 조합 '+both+'건 · 한쪽만 있는 조합 '+(pairs.length-both)+'건');
 add(box,'p','시작일 이상, 종료일 미만에 관측되고 종료일 시작 시각(UTC)까지 확인 가능한 자료만 비교합니다. 이전 자료의 이월은 제외합니다. 같은 이름이나 분야만으로 동일 기관·행동 반복·인과관계를 확정하지 않습니다.');
 if(!pairs.length)add(box,'p','어느 구간에도 새로 관측된 근거가 없습니다.');
 for(const pair of pairs){
  const detail=add(box,'details');
  add(detail,'summary',pair.institution+' · '+pair.label+' · '+(pair.comparable?'양쪽 근거 비교':'비교 보류'));
  for(const [label,records] of [['과거',pair.historical],['현재',pair.current]]){
   add(detail,'h4',label+(records.length?'':' · 근거 미확보'));
   for(const r of records){
    add(detail,'p',r.observedOn+' 관측 · '+r.availableAt+' 가용 · '+r.id);
    add(detail,'p',r.evidence);
    const link=add(detail,'a','선언 원문 (미검증)');
    link.href=r.sourceUrl;
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.referrerPolicy='no-referrer';
   }
  }
 }
}

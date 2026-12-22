import {groupNewRiskObservations,eventRiskStudy,readEventRiskPacket} from '../analysis/phase2-event-risk-study.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:3}):'—';
const updateLabels={'initial':'첫 기준시점','resumed':'검토 재개','new-observation':'새 관측일','latest-revised':'최신값 수정','comparison-revised':'비교 근거 수정','carried':'동일 관측 유지','unavailable':'비교 불가'};
function renderEvidence(cell,i){
 if(!i.latest){cell.textContent='—';return;}
 const d=add(cell,'details');add(d,'summary','관측·수정판 근거');
 const item=(label,row)=>{
  if(!row){add(d,'p',label+' · 비교 가능한 직전 관측 없음');return;}
  add(d,'p',label+' · '+row.observationDate+' · 판 '+row.versionId);
  add(d,'p','공표 '+row.publishedAt+' · 가용 '+row.availableAt);
  add(d,'p','참조 '+row.evidenceRef);
  const versions=row.history??[row];
  add(d,'p','해당 시점 가용 판본 '+versions.length+'개 · 원발표 여부 미확인');
  if(versions.length<2)return;
  const pick=add(d,'select');pick.style.maxWidth='100%';pick.setAttribute('aria-label',label+' 가용 판본');
  versions.forEach((v,j)=>{add(pick,'option',(j+1)+' · '+v.versionId+' · '+v.availableAt).value=j;});
  const view=add(d,'p');view.dataset.vintageHistory=i.id;view.style.overflowWrap='anywhere';
  function display(){
   const v=versions[pick.selectedIndex],diff=Number.isFinite(v.value)?row.value-v.value:null;
   view.textContent='조회 판본 '+v.versionId+' · 값 '+fmt(v.value)+' · 공표 '+v.publishedAt+' · 가용 '+v.availableAt+' · 참조 '+v.evidenceRef+' · 적용값과의 차이(적용−조회) '+fmt(diff);
  }
  pick.onchange=display;display();
 };
 item('선택 관측',i.latest);item('직전 비교 관측',i.prior);
 add(d,'p','입력 선언 · 원문 및 최초 가용시각 독립 미검증');
}
let packet=null,event=null,epoch=0;
function wipe(){$('erCohorts')?.remove();for(const id of ['erMatrix','erIndicators','erDetail'])$(id).replaceChildren();$('erCheckpoint').replaceChildren();$('erCheckpoint').disabled=true;$('erDomain').replaceChildren();$('erDomain').disabled=true;}
function reset(){++epoch;packet=null;$('erFile').value='';wipe();$('erStatus').textContent='위험지표 자료 미연결 · 위험판단 보류';}
export function setRiskStudyEvent(e,{clearPacket=false}={}){
 event=e?{date:e.date,ticker:e.ticker,id:e.id}:null;if(clearPacket){reset();$('erConsent').checked=false;$('erFile').disabled=true;}
 render();
}
function render(){
 wipe();if(!event||!packet||!$('erConsent').checked){$('erStatus').textContent=event?event.ticker+' · 사건 '+event.id+' · '+event.date+' · 위험지표 자료 미연결 · 위험판단 보류':'위험지표 자료 미연결 또는 사건 미선택 · 위험판단 보류';return;}
 try{
  const r=eventRiskStudy(packet,{consent:true,eventDate:event.date,asOf:new Date().toISOString()});
  $('erStatus').textContent=event.ticker+' · 사건 '+event.id+' · '+event.date+' · UTC 전일 종료까지의 입력자료 검토 · 독립 검증 0건 · 위험점수 없음'+(r.checkpointScope.some(c=>!c.inScope)?' · 2000년 이전 기준시점 제외':'');
  for(const d of r.domains){const tr=add($('erMatrix'),'tr');tr.dataset.riskDomain=d.id;add(tr,'th',d.label).scope='row';for(const [index,c] of d.cells.entries()){if(c.scope==='outside-research-period'){const td=add(tr,'td','범위 밖');td.dataset.coverage='none';td.dataset.scope='outside-research-period';continue;}const td=add(tr,'td');
   const checkpoint=r.checkpointScope[index].label;
   const button=add(td,'button',c.available+'/'+d.expected);
   button.type='button';button.dataset.checkpoint=checkpoint;
   button.setAttribute('aria-label',d.label+' '+checkpoint+' · 검토 가능 '+c.available+'/'+d.expected+' · 지표 보기');
   button.style.cssText='min-height:44px;min-width:44px;color:inherit;background:transparent';
   button.onclick=()=>{
    select.value=checkpoint;domain.value=d.id;draw();
    $('erDetail').tabIndex=-1;$('erDetail').focus({preventScroll:true});
    $('erDetail').scrollIntoView({block:'center'});
   };
   td.dataset.coverage=c.available===0?'none':c.available===d.expected?'full':'partial';td.title='검토 가능 '+c.available+' / 오래된 '+c.stale+' / 미확보 '+c.unavailable;add(td,'small','↑'+c.increasing+' ↓'+c.decreasing+' ='+c.unchanged+' ?'+c.unknown);add(td,'small','새 '+c.updates['new-observation']+' · 수정 '+(c.updates['latest-revised']+c.updates['comparison-revised'])+' · 유지 '+c.updates.carried);}}
  const select=$('erCheckpoint');for(const s of r.snapshots)select.append(new Option(s.label+' · '+s.asOf.slice(0,10),s.label));select.value=r.snapshots.at(-1).label;select.disabled=false;
  const domain=$('erDomain');domain.append(new Option('전체 16개 위험분야','all'));for(const d of r.domains)domain.append(new Option(d.label+' ('+d.id+')',d.id));domain.disabled=false;
  const draw=()=>{const s=r.snapshots.find(x=>x.label===select.value);$('erIndicators').replaceChildren();$('erDetail').textContent='자료 가용 기준 '+s.asOf+' · '+(domain.value==='all'?'전체 16개 분야':r.domains.find(d=>d.id===domain.value).label)+' · ↑↓는 원수치 변화이며 위험 악화/개선을 뜻하지 않습니다.';
   for(const tr of $('erMatrix').rows)for(const b of tr.querySelectorAll('button')){
    const active=tr.dataset.riskDomain===domain.value&&b.dataset.checkpoint===select.value;
    b.setAttribute('aria-pressed',String(active));b.style.outline=active?'2px solid currentColor':'';
   }
   const members=s.indicators.filter(i=>domain.value==='all'||i.domainId===domain.value);
   const cohort=groupNewRiskObservations(members);
   add($('erDetail'),'span',' 새 관측일의 동일 날짜 묶음 '+cohort.observed.length+'개 · 공표 및 위험 동시성 미검증.');
   $('erCohorts')?.remove();
   const panel=document.createElement('details');panel.id='erCohorts';$('erDetail').after(panel);
   add(panel,'summary','선택 범위 신규 관측 '+cohort.count+'개 · 공표시각 일치 '+cohort.published.length+'묶음 · 가용시각 일치 '+cohort.available.length+'묶음');
   add(panel,'p','두 지표 이상 일치한 경우만 표시합니다. 최초 기준값·수정·재개·유지는 제외합니다. 같은 시각에 이용할 수 있었다고 위험이 동시에 발생한 것은 아닙니다.');
   if(s!==r.snapshots[0]){
    const pairs=members.filter(i=>i.directionPair);
    const section=add(panel,'section','');
    section.dataset.directionPairs=s.label;
    add(section,'h4','직전 기준시점과 원수치 방향 비교');
    add(section,'p','비교 가능 '+pairs.length+'개 · 비교 불가 '+(members.length-pairs.length)+'개 · 동일 자료 유지 '+pairs.filter(i=>i.directionPair.state==='carried').length+'개');
    const direction={increasing:'상승',decreasing:'하락',unchanged:'보합'};
    const basis={'new-observation':'새 관측','latest-revised':'최신값 수정','comparison-revised':'비교 자료 수정'};
    for(const i of pairs){
     const x=i.directionPair;
     if(x.state==='carried')continue;
     add(section,'p',i.label+' · '+direction[x.from]+' → '+direction[x.to]+' · '+basis[x.basis]+(x.state==='opposite'?' · 방향 반전':'')+' · 두 값 가용 '+x.availableAt);
    }
    add(section,'p','보합을 거친 변화는 반전으로 세지 않습니다. 원수치의 방향은 정책 효과나 위험 판단을 뜻하지 않습니다.');
   }
   const names=new Map(members.map(i=>[i.id,i.label]));
   for(const [label,groups] of [['관측일',cohort.observed],['공표시각',cohort.published],['가용시각',cohort.available]]){
    for(const g of groups)add(panel,'p',label+' '+g.at+' · '+g.ids.map(id=>names.get(id)).join(' / '));
   }
   const previous=members[0]?.checkpointComparison.previousLabel;
   const pairs=members.filter(i=>i.checkpointComparison.delta!==null);
   add($('erDetail'),'span',previous?' '+previous+' → '+s.label+' · 비교 가능 '+pairs.length+'/'+members.length+'개 · 그중 동일 관측 유지 '+pairs.filter(i=>i.checkpointUpdate==='carried').length+'개':' 첫 기준시점 · 직전 비교 없음');
   for(const i of members){const tr=add($('erIndicators'),'tr');tr.dataset.riskDomain=i.domainId;const available=i.status==='available-for-review';const status=({'available-for-review':'검토 가능','stale-observation':'오래된 자료','unbound-source':'출처 미연결','no-eligible-vintage':'당시 자료 미확보','latest-unusable':'최신 자료 충돌/누락'})[i.status]??i.status;
    for(const v of [i.label,status,i.latest?.observationDate??'—',available?fmt(i.latest?.value):'—',i.unit??'—',available?fmt(i.change):'—',available?fmt(i.changePerCalendarDay):'—',available?fmt(i.accelerationPerCalendarDaySquared):'—',available?fmt(i.accelerationSpanDays):'—',updateLabels[i.checkpointUpdate],available?fmt(i.streakCalendarDays):'—',i.sourceId??'—',i.latest?.availableAt??'—'])add(tr,'td',String(v));const cell=add(tr,'td');
    const x=i.checkpointComparison;
    if(x.previousLabel){
     const message=x.delta===null?'비교 보류':fmt(x.previousValue)+' → '+fmt(x.currentValue)+' · 차이 '+fmt(x.delta);
     add(cell,'p',x.previousLabel+' → '+s.label+' · '+message).dataset.checkpointPair=i.id;
    }
    const first=i.firstVisibleChange;
    if(first)add(cell,'p','선택 시점까지 첫 원수치 변화 확인 '+first.label+' · '+(first.direction==='increasing'?'상승':'하락')+' · 관측일 '+first.observed+' · 비교값 모두 가용 '+first.availableAt+' · 사건일 UTC 자정 전 '+fmt(first.leadHours)+'시간 · 실제 위험징후 발생일 미확인').dataset.firstRiskChange=i.id;
    renderEvidence(cell,i);}
  };select.onchange=domain.onchange=draw;draw();
 }catch(e){$('erStatus').textContent='분석 보류: '+e.message;}
}
$('erConsent').onchange=()=>{reset();$('erFile').disabled=!$('erConsent').checked;render();};
$('erClear').onclick=()=>{$('erConsent').checked=false;$('erFile').disabled=true;reset();};
$('erFile').onchange=async()=>{const f=$('erFile').files[0];reset();const token=epoch;try{if(!f||f.size>4000000||!$('erConsent').checked)throw Error('파일 및 이용조건 확인');const raw=JSON.parse(await f.text());if(token!==epoch||!$('erConsent').checked)return;readEventRiskPacket(raw,{consent:true});packet=raw;render();}catch(e){if(token===epoch)$('erStatus').textContent='등록 보류: '+e.message;}};

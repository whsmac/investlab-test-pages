import {OUTLOOK_FORMAT,measures,riskLabels,compareOutlooks} from '../analysis/phase2-outlook-comparison.mjs';
const add=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n;};
const fmt=n=>n.toLocaleString('ko-KR',{maximumSignificantDigits:15});
export function renderOutlooks(root,status,raw,options){
 const r=compareOutlooks(raw,options);
 status.textContent=(r.classification==='synthetic'?'합성자료':'사용자 제공 미검증')+' · 전망 '+r.visible+'건 · 실제 성과 미검증';
 const box=add(root,'section');box.id='imOutlooks';box.style.overflowWrap='anywhere';
 add(box,'h3','기관별 연간·분기 전망');
 add(box,'p','UTC 발표일·대상 기간·지표·시나리오·산정 기준·단위·기준가격이 일치한 자료만 비교합니다. 공통 위험은 입력 문구가 일치하는 그룹 수이며, 독립적인 위험 신호 수가 아닙니다.');
 if(!r.groups.length){add(box,'p','검토 시각까지 이용 가능한 전망 없음');return;}
 const pick=add(add(box,'label','전망 항목 '),'select');
 add(pick,'option','전체').value='';
 for(const id of new Set(r.groups.map(x=>x.metric)))add(pick,'option',measures[id]).value=id;
 const list=add(box,'div');
 function draw(){
  list.replaceChildren();
  for(const g of r.groups){
   if(pick.value&&pick.value!==g.metric)continue;
   const item=add(list,'article');item.className='claim';item.dataset.outlookMetric=g.metric;
   add(item,'h4',measures[g.metric]+' · '+g.period+' · '+g.scenario);
   add(item,'p',g.releaseDay+' 발표 · '+g.basis+' · '+g.unit+(g.baseDate?' · 기준 '+g.baseDate+' / '+fmt(g.baseValue):''));
   add(item,'strong','수치 비교 가능 '+g.n+'개 그룹 · '+(g.range?'중앙값 '+fmt(g.median)+' · 범위 '+g.range.map(fmt).join(' ~ '):'두 그룹 미만으로 비교 보류'));
   if(g.common.length)add(item,'p','공통 위험 언급 · '+g.common.map(([name,n])=>name+' '+n+'개 그룹').join(' / '));
   for(const t of g.simultaneous){
    add(item,'p','같은 시각 수정 '+t.at+' · 상향 '+(t.up.join(', ')||'없음')+' · 하향 '+(t.down.join(', ')||'없음'));
   }
   if(g.riskLinks.length){
    add(item,'strong',(g.combinedReview?'복합 위험 검토 후보':'복합 위험 판단 보류')+' · 중복 제외 원자료 '+g.linkedOrigins+'건 · '+g.linkedDomains.map(id=>riskLabels[id]).join(' / '));
    for(const link of g.riskLinks){
     add(item,'p',link.risk+' · 연결 그룹 '+link.groups+'개 · 원자료 '+link.origins+'건');
     for(const t of link.simultaneous)add(item,'p','공통 위험 언급과 동시 하향 · '+t.at+' · '+t.groups.join(', '));
     for(const ref of link.refs)add(item,'p',ref.group+' / 발표 '+ref.record+' / 원자료 '+ref.origin+' · '+ref.domains.map(id=>riskLabels[id]).join(' / '));
    }
    add(item,'p','입력한 원자료 ID 기준입니다. 같은 출처의 반복 인용이나 전망 하향을 위험 점수에 가산하지 않습니다.');
   }
   for(const x of g.items){
    const d=add(item,'details');d.dataset.outlookId=x.id;
    add(d,'summary',x.institution+' · '+(x.value===null?'수치 미제공':fmt(x.value)+' '+x.unit)+(x.excluded?' · 비교 제외':''));
    if(x.excluded)add(d,'p','제외 근거 · '+x.excluded);
    add(d,'p',x.group+' · '+x.report+' / '+x.version);
    add(d,'p','발표 '+x.publishedAt+' · 가용 '+x.availableAt);
    add(d,'p','판단 전제 · '+(x.assumption??'미확인'));
    add(d,'p','변경 이유 · '+(x.reason??'미확인'));
    add(d,'p','위험 · '+(x.risks.join(' / ')||'미확인'));
    add(d,'p','자산배분 · '+(x.allocation??'미확인'));
    add(d,'p','원문 주소 · '+x.url);
    if(x.revision)showRevision(d,x);
   }
  }
 }
 pick.onchange=draw;draw();
}
export function outlookInput(panel,run,clear){
 const editor=add(panel,'section');editor.id='imOutlookEditor';
 add(editor,'h3','연간·분기 전망 등록');
 add(editor,'p','이용조건과 비교 기준시각을 확인한 뒤 위 파일 입력 또는 아래 JSON을 이용하세요. 26개 보고서를 26개 기관으로 세지 않습니다. 이 화면에서만 검토하며 개인자료 입력은 금지합니다.');
 const help=add(editor,'p',Object.entries(measures).map(([k,v])=>k+' '+v).join(' / '));help.style.overflowWrap='anywhere';
 add(editor,'p','period는 연도 또는 연도-Q1~Q4, 지수는 points, 수익률은 %로 입력하세요. 기준일과 가격은 baseDate와 baseValue에 넣습니다. 미제공 수치는 null입니다. 사용자 자료는 classification에 user-supplied-unverified를 씁니다.');
 add(editor,'p','선택 항목 bindings에 발표 ID(recordId), 위험 문구(risk), 공통 원자료 ID(originId), 분야 목록(domains)을 입력합니다. 같은 자료에는 같은 ID를 사용하세요.');
 add(editor,'p',Object.entries(riskLabels).map(([k,v])=>k+' '+v).join(' / '));
 const input=add(add(editor,'label','전망 자료 JSON'),'textarea');input.rows=6;input.maxLength=500000;input.style.width='100%';input.style.boxSizing='border-box';input.autocomplete='off';
 const sample=add(editor,'button','합성 예시 넣기'),apply=add(editor,'button','전망 비교하기');
 sample.type=apply.type='button';
 input.oninput=clear;
 sample.onclick=()=>{
  if(input.value.trim())return;
  const row={id:'a',group:'A',institution:'가상 기관 A',report:'sample',version:'1',url:'https://example.org/a',publishedAt:'2024-01-02T08:00:00Z',availableAt:'2024-01-02T09:00:00Z',metric:'GDP',period:'2024-Q2',scenario:'기본',basis:'미국 실질 GDP 전년동기비',unit:'%',baseDate:null,baseValue:null,value:2,assumption:'수요 유지',reason:null,allocation:null,risks:['신용 위축']};
  input.value=JSON.stringify({format:OUTLOOK_FORMAT,classification:'synthetic',bindings:['a','b'].map(recordId=>({recordId,risk:'신용 위축',originId:'source1',domains:['R01','R04']})),records:[row,{...row,id:'b',group:'B',institution:'가상 기관 B',url:'https://example.org/b',value:3}]},null,2);
  clear();
 };
 apply.onclick=()=>run(input.value);
 return {sync(enabled){input.disabled=sample.disabled=apply.disabled=!enabled;if(!enabled)input.value='';},erase(){input.value='';}};
}

function showRevision(parent,x){
 const r=x.revision,box=add(parent,'section');box.dataset.revisionOf=r.previous??'';
 add(box,'strong','직전 발표와 비교');
 if(r.blocked)add(box,'p','수정 폭 산출 보류 · '+r.blocked);
 if(!r.previous)return;
 add(box,'p',r.previous+' · '+r.previousAt+' · '+fmt(r.elapsed)+'일 경과');
 if(!r.blocked){
  const unit=x.unit==='%'?'%p':x.unit;
  add(box,'p',fmt(r.previousValue)+' → '+fmt(x.value)+' · '+(r.delta<0?'하향':r.delta>0?'상향':'유지')+' '+fmt(Math.abs(r.delta))+' '+unit+' · 하루당 변화 '+fmt(r.perDay)+' '+unit);
 }
 const changes=[['전제',r.priorAssumption,x.assumption],['수정 사유',r.priorReason,x.reason],['자산배분',r.priorAllocation,x.allocation]];
 for(const [name,before,after] of changes){
  if(before===null&&after===null)continue;
  add(box,'p',name+' · '+(before??'미확인')+' → '+(after??'미확인'));
 }
 if(r.added.length)add(box,'p','이번에만 입력된 위험 · '+r.added.join(' / '));
 if(r.removed.length)add(box,'p','직전에만 입력된 위험 · '+r.removed.join(' / '));
 add(box,'p','입력 문구 차이만 표시합니다. 누락을 위험 해소로 해석하거나 수정 원인을 추정하지 않습니다.');
}

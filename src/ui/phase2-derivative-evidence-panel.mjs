import {showAuditRows} from './directional-audit-list.mjs';
import {readDerivativePacket,reviewDerivativeEvidence,DERIVATIVE_ROOTS} from '../analysis/phase2-derivative-evidence.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:3}):'—';
const cat={'dealer':'딜러','asset-manager':'자산운용사','leveraged-funds':'레버리지 펀드','other-reportables':'기타 보고 대상','nonreportable':'비보고 대상'};
let packet=null,end=null,epoch=0;
const indexReview=document.createElement('section');
indexReview.id='deIndexPositions';
$('dePositions').closest('table').parentElement.after(indexReview);
const signed=n=>Number.isFinite(n)?(n>0?'+':'')+fmt(n):'미확인';
const positionStates={
 'missing-root':'한 종목 자료만 있음','different-end':'최근 관측일 불일치',
 'missing-prior':'직전 관측 없음','different-start':'직전 관측일 불일치',
 incomplete:'롱 또는 숏 수량 미확인',flat:'한쪽 이상 순변화 없음',
 opposite:'순변화 방향 엇갈림','both-up':'두 종목 순포지션 증가','both-down':'두 종목 순포지션 감소'
};
function showIndexHistory(article,history){
 const box=add(article,'details');box.dataset.positionHistory='local';
 const n=history.filter(x=>x.knownAt).length;
 add(box,'summary','출처별 관측 이력 '+history.length+'일 · 두 종목 비교 가능 '+n+'구간');
 add(box,'p','기준일 이전에 가용한 두 종목의 관측일을 모아 인접한 날짜끼리만 비교합니다. 둘 다 빠진 날짜와 실제 발표 주기는 확인할 수 없습니다.');
 const view=add(box,'div');
 box.ontoggle=()=>{
  if(!box.open||view.childElementCount)return;
  showAuditRows(view,[...history].reverse(),'ES·NQ 이력',(page,x)=>{
   const row=add(page,'details');
   add(row,'summary',(x.from?x.from+' → ':'')+x.date+' · '+positionStates[x.state]);
   if(x.knownAt)add(row,'p','네 관측이 모두 가용한 시각 '+x.knownAt);
   for(const k of ['ES','NQ']){
    const r=x[k];
    if(!r){add(row,'p',k+' · 이 날짜의 자료 없음');continue;}
    add(row,'p',k+' · 롱 '+fmt(r.long)+' · 숏 '+fmt(r.short)+' · 순포지션 '+fmt(r.net)+' · 순변화 '+signed(r.netChange));
    add(row,'p','공표 '+r.publishedAt+' · 가용 '+r.availableAt+' · '+r.evidenceRef);
    if(r.priorDate)add(row,'p','직전 순포지션 '+fmt(r.priorNet)+' · 가용 '+r.priorAvailableAt+' · '+r.priorEvidenceRef);
   }
  },{field:'관측일',value:x=>x.date});
 };
}
function showIndexReview(items,root){
 if(!items.length||root!=='all')return;
 const box=add(indexReview,'details');
 box.style.overflowWrap='anywhere';
 add(box,'summary','ES·NQ 자산운용사 비교 · 선물만 · 출처 '+items.length+'개');
 add(box,'p','각 출처에서 기준 시각까지 이용 가능한 최근 두 관측을 비교합니다. 순변화는 롱 증감에서 숏 증감을 뺀 값입니다. 계약 수를 합산하지 않으며 현물 매매나 시장 방향을 뜻하지 않습니다.');
 const view=add(box,'div');
 function renderPage(start){
  view.replaceChildren();
  for(const x of items.slice(start,start+10)){
   const article=add(view,'article');
   const held=['missing-root','different-end','missing-prior','different-start','incomplete'].includes(x.state);
   add(article,'h4',x.sourceId+' · '+(held?'비교 보류 · ':'')+positionStates[x.state]);
   for(const root of ['ES','NQ']){
    const r=x[root];
    if(!r){add(article,'p',root+' · 가용 자료 없음');continue;}
    add(article,'p',root+' · '+(r.priorDate??'직전 미확인')+' → '+r.observationDate);
    add(article,'p','롱 증감 '+signed(r.longChange)+' · 숏 증감 '+signed(r.shortChange)+' · 순변화 '+signed(r.netChange));
    const details=add(article,'details');
    add(details,'summary',root+' 순포지션과 근거');
    if(r.priorDate)add(details,'p','직전 '+fmt(r.priorNet)+' · 가용 '+r.priorAvailableAt+' · '+r.priorEvidenceRef);
    add(details,'p','최근 '+fmt(r.net)+' · 가용 '+r.availableAt+' · '+r.evidenceRef);
   }
   showIndexHistory(article,x.history);
  }
  if(items.length<=10)return;
  add(view,'p',(start+1)+'~'+Math.min(start+10,items.length)+' / '+items.length+'개 출처');
  for(const [label,step] of [['이전 출처',-10],['다음 출처',10]]){
   const b=add(view,'button',label);b.type='button';b.disabled=start+step<0||start+step>=items.length;
   b.onclick=()=>renderPage(start+step);
  }
 }
 renderPage(0);
}
const participantReview=document.createElement('section');
indexReview.after(participantReview);
participantReview.id='deParticipantPeriods';
function showParticipants(periods){
 if(!periods.length)return;
 const box=add(participantReview,'details');
 box.style.overflowWrap='anywhere';
 add(box,'summary','투자주체별 같은 기간 대조 · 관측 '+periods.length+'건');
 add(box,'p','출처·종목·보고 범위별로 인접한 두 관측일에 롱과 숏이 모두 있는 주체만 비교합니다. 자료가 없는 주체를 0으로 계산하지 않습니다. 헤지와 방향성 거래는 수량만으로 구분할 수 없습니다.');
 const view=add(box,'div');
 box.ontoggle=()=>{
  if(!box.open||view.childElementCount)return;
  showAuditRows(view,periods,'투자주체 관측',(parent,x)=>{
   const panel=add(parent,'details');
   add(panel,'summary',x.root+' · '+(x.scope==='futures-only'?'선물만':'선물+옵션')+' · '+x.sourceId+' · '+(x.from?x.from+' → ':'')+x.date+' · '+(x.knownAt?x.comparable+'개 주체 비교':'주체 간 비교 보류'));
   if(x.knownAt)add(panel,'p','비교 대상 자료가 모두 가용한 시각 '+x.knownAt);
   for(const m of x.members){
    const title=cat[m.category]+' · ';
    if(m.state==='missing'){add(panel,'p',title+'해당일 자료 없음');continue;}
    const reason=m.state==='no-prior'?'직전 관측 없음':m.state==='incomplete'?'롱 또는 숏 미확인':
      '순변화 '+signed(m.netChange)+' · 롱 증감 '+signed(m.longChange)+' · 숏 증감 '+signed(m.shortChange);
    add(panel,'p',title+reason+' · 순포지션 '+fmt(m.net));
    add(panel,'p','가용 '+m.availableAt+' · '+m.evidenceRef);
    if(m.priorDate)add(panel,'p','직전 순포지션 '+fmt(m.priorNet)+' · 가용 '+m.priorAvailableAt+' · '+m.priorEvidenceRef);
   }
  },{field:'관측일',value:x=>x.date});
 };
}
function wipe(){participantReview.replaceChildren();indexReview.replaceChildren();for(const id of ['deFutures','dePositions','deCurves','deRatios','deCurvePoints','deMaturities','deRolls','deTheory'])$(id).replaceChildren();}
export function derivativePatternInput(){
 return $('deConsent').checked&&packet?{format:packet.format,positions:packet.positions,futures:[],volatility:[]}:null;
}
function reset(){++epoch;document.dispatchEvent(new Event('derivative-evidence-cleared'));packet=null;$('deFile').value='';wipe();$('deStatus').textContent='파생상품 자료 미연결';}
export function setDerivativeQueryEnd(date,{clearPacket=false}={}){end=date;if(clearPacket){reset();$('deConsent').checked=false;$('deFile').disabled=true;}render();}
function row(id,values){const tr=add($(id),'tr');for(const v of values)add(tr,'td',String(v??'—'));return tr;}
function render(){
 wipe();if(!end||!packet||!$('deConsent').checked){$('deStatus').textContent='분석 기준일 또는 파생상품 자료 미확보';return;}
 try{const r=reviewDerivativeEvidence(packet,{consent:true,queryEnd:end}),root=$('deRoot').value,accept=x=>root==='all'||x.root===root;
 const states={'missing':'입력 미확보','not-synchronous':'동시 시각 불일치','unverified':'최초 가용성 미확인','late':'시점 이후 자료','range':'계산 범위 초과','local-theory':'로컬 가정 계산'},directions={'missing':'미확보','flat':'변화 없음 포함','up-up':'가격↑ OI↑','up-down':'가격↑ OI↓','down-up':'가격↓ OI↑','down-down':'가격↓ OI↓'};
 const sorted=a=>a.filter(accept).sort((x,y)=>DERIVATIVE_ROOTS.indexOf(x.root)-DERIVATIVE_ROOTS.indexOf(y.root)||y.observationDate.localeCompare(x.observationDate));const futures=sorted(r.futures),positions=sorted(r.positions);const limit=100;
 $('deStatus').textContent='기준일 '+end+' · 가용시각 '+r.asOf+' · 미확인 최초 가용성 제외 '+r.exclusions.unverified+'건 · 이후 발표 제외 '+r.exclusions.late+'건 · 원본 독립 검증 전 · 선물 '+Math.min(limit,futures.length)+'/'+futures.length+' · 포지션 '+Math.min(limit,positions.length)+'/'+positions.length+' (종목 필터 이용)';
 for(const x of futures.slice(0,limit))row('deFutures',[x.root,x.contract,x.expiry,x.observationDate,x.expired?'만기 경과':'관측',fmt(x.settlement),fmt(x.priceChange),fmt(x.volume),fmt(x.volumeChange),fmt(x.openInterest),fmt(x.oiChange),fmt(x.basis),x.priorDate,x.sourceId,x.availableAt,x.evidenceRef,directions[x.priceOi]]);
 for(const x of futures.filter(x=>['NQ','ES'].includes(x.root)).slice(0,limit)){const t=x.theory,c=x.carry;row('deTheory',[x.root,x.contract,x.observationDate,c?.futureObservedAt,c?.spotObservedAt,c?.expiryAt,fmt(t.days),fmt(c?.rate.annualPct),fmt(c?.dividend.annualPct),fmt(t.theoretical),fmt(t.theoreticalBasis),fmt(t.deviation),states[t.status],c?c.spotSourceId+' · '+c.spotEvidenceRef+' · '+c.spotPublishedAt+' / '+x.spotAvailableAt:null,c?c.rate.sourceId+' · '+c.rate.evidenceRef+' · '+c.rate.observedAt+' / '+c.rate.publishedAt+' / '+c.rate.availableAt:null,c?c.dividend.sourceId+' · '+c.dividend.evidenceRef+' · '+c.dividend.observedAt+' / '+c.dividend.publishedAt+' / '+c.dividend.availableAt:null]);}
 for(const x of positions.slice(0,limit)){
  const tr=row('dePositions',[x.root,x.scope==='futures-only'?'선물만':'선물+옵션',cat[x.category],x.observationDate,fmt(x.long),fmt(x.short),fmt(x.net),fmt(x.netChange),x.priorDate,x.sourceId,x.availableAt,x.evidenceRef]);
  const detail=add(tr.cells[7],'details');
  add(detail,'summary','증감 내역');
  add(detail,'p','롱 '+signed(x.longChange)+' · 숏 '+signed(x.shortChange));
  if(x.priorDate)add(detail,'p','직전 순포지션 '+fmt(x.priorNet)+' · 가용 '+x.priorAvailableAt+' · '+x.priorEvidenceRef);
  else add(detail,'p','비교할 직전 관측 없음');
 }
 showIndexReview(r.indexPositions,root);
 showParticipants(r.participantPeriods.filter(accept));
 for(const x of r.curves.slice(0,limit))row('deCurves',[x.date,x.front?.contract,x.front?.expiry,fmt(x.front?.settlement),x.next?.contract,x.next?.expiry,fmt(x.next?.settlement),fmt(x.spread),({contango:'콘탱고',backwardation:'백워데이션',flat:'동일',unavailable:'비교 불가'})[x.structure],x.sourceId]);
 for(const x of r.curves.slice(0,limit))for(const v of x.points)row('deCurvePoints',[x.sourceId,x.date,v.contract,v.expiry,v.days,fmt(v.settlement),fmt(v.previousSpread),v.availableAt,v.evidenceRef]);
 for(const x of r.maturities.filter(accept).sort((a,b)=>DERIVATIVE_ROOTS.indexOf(a.root)-DERIVATIVE_ROOTS.indexOf(b.root)||b.date.localeCompare(a.date)).slice(0,limit)){for(const v of x.buckets)row('deMaturities',[x.root,x.sourceId,x.date,v.max===null?v.min+' 이상':v.min===v.max?String(v.min):v.min+'~'+v.max,x.ambiguous?'계약/만기 중복':v.count,fmt(v.oi),fmt(v.oiSharePct),fmt(v.volume)]);for(const v of x.rolls)row('deRolls',[x.root,x.sourceId,x.priorDate,x.date,v.near,v.nearExpiry,v.far,v.farExpiry,fmt(v.nearOiChange),fmt(v.farOiChange),fmt(v.nearVolumeChange),fmt(v.farVolumeChange),fmt(v.priorSpread),fmt(v.spread),v.opposingOi===null?'미확보':v.opposingOi?'근월 감소·원월 증가':'해당 없음']);}
 for(const x of r.spotRatios.slice(0,limit))row('deRatios',[x.date,fmt(x.vix9d),fmt(x.vix),fmt(x.vix3m),fmt(x.shortRatio),fmt(x.longRatio),x.sourceId]);
 }catch(e){$('deStatus').textContent='자료 검토 보류: '+e.message;}
}
$('deConsent').onchange=()=>{reset();$('deFile').disabled=!$('deConsent').checked;render();};
$('deClear').onclick=()=>{reset();$('deConsent').checked=false;$('deFile').disabled=true;};
$('deRoot').onchange=render;
$('deFile').onchange=async()=>{const f=$('deFile').files[0];reset();const token=epoch;try{if(!f||f.size>4000000||!$('deConsent').checked)throw Error('파일 및 이용조건 확인');const raw=JSON.parse(await f.text());if(token!==epoch||!$('deConsent').checked)return;readDerivativePacket(raw,{consent:true});packet=raw;render();}catch(e){if(token===epoch)$('deStatus').textContent='등록 보류: '+e.message;}};

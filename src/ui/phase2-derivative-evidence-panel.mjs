import {readDerivativePacket,reviewDerivativeEvidence,DERIVATIVE_ROOTS} from '../analysis/phase2-derivative-evidence.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:3}):'—';
const cat={'dealer':'딜러','asset-manager':'자산운용사','leveraged-funds':'레버리지 펀드','other-reportables':'기타 보고 대상','nonreportable':'비보고 대상'};
let packet=null,end=null,epoch=0;
function wipe(){for(const id of ['deFutures','dePositions','deCurves','deRatios','deCurvePoints','deMaturities','deRolls','deTheory'])$(id).replaceChildren();}
export function derivativePatternInput(){
 return $('deConsent').checked&&packet?{format:packet.format,positions:packet.positions,futures:[],volatility:[]}:null;
}
function reset(){++epoch;document.dispatchEvent(new Event('derivative-evidence-cleared'));packet=null;$('deFile').value='';wipe();$('deStatus').textContent='파생상품 자료 미연결';}
export function setDerivativeQueryEnd(date,{clearPacket=false}={}){end=date;if(clearPacket){reset();$('deConsent').checked=false;$('deFile').disabled=true;}render();}
function row(id,values){const tr=add($(id),'tr');for(const v of values)add(tr,'td',String(v??'—'));}
function render(){
 wipe();if(!end||!packet||!$('deConsent').checked){$('deStatus').textContent='분석 기준일 또는 파생상품 자료 미확보';return;}
 try{const r=reviewDerivativeEvidence(packet,{consent:true,queryEnd:end}),root=$('deRoot').value,accept=x=>root==='all'||x.root===root;
 const states={'missing':'입력 미확보','not-synchronous':'동시 시각 불일치','unverified':'최초 가용성 미확인','late':'시점 이후 자료','range':'계산 범위 초과','local-theory':'로컬 가정 계산'},directions={'missing':'미확보','flat':'변화 없음 포함','up-up':'가격↑ OI↑','up-down':'가격↑ OI↓','down-up':'가격↓ OI↑','down-down':'가격↓ OI↓'};
 const sorted=a=>a.filter(accept).sort((x,y)=>DERIVATIVE_ROOTS.indexOf(x.root)-DERIVATIVE_ROOTS.indexOf(y.root)||y.observationDate.localeCompare(x.observationDate));const futures=sorted(r.futures),positions=sorted(r.positions);const limit=100;
 $('deStatus').textContent='기준일 '+end+' · 가용시각 '+r.asOf+' · 미확인 최초 가용성 제외 '+r.exclusions.unverified+'건 · 이후 발표 제외 '+r.exclusions.late+'건 · 원본 독립 검증 전 · 선물 '+Math.min(limit,futures.length)+'/'+futures.length+' · 포지션 '+Math.min(limit,positions.length)+'/'+positions.length+' (종목 필터 이용)';
 for(const x of futures.slice(0,limit))row('deFutures',[x.root,x.contract,x.expiry,x.observationDate,x.expired?'만기 경과':'관측',fmt(x.settlement),fmt(x.priceChange),fmt(x.volume),fmt(x.volumeChange),fmt(x.openInterest),fmt(x.oiChange),fmt(x.basis),x.priorDate,x.sourceId,x.availableAt,x.evidenceRef,directions[x.priceOi]]);
 for(const x of futures.filter(x=>['NQ','ES'].includes(x.root)).slice(0,limit)){const t=x.theory,c=x.carry;row('deTheory',[x.root,x.contract,x.observationDate,c?.futureObservedAt,c?.spotObservedAt,c?.expiryAt,fmt(t.days),fmt(c?.rate.annualPct),fmt(c?.dividend.annualPct),fmt(t.theoretical),fmt(t.theoreticalBasis),fmt(t.deviation),states[t.status],c?c.spotSourceId+' · '+c.spotEvidenceRef+' · '+c.spotPublishedAt+' / '+x.spotAvailableAt:null,c?c.rate.sourceId+' · '+c.rate.evidenceRef+' · '+c.rate.observedAt+' / '+c.rate.publishedAt+' / '+c.rate.availableAt:null,c?c.dividend.sourceId+' · '+c.dividend.evidenceRef+' · '+c.dividend.observedAt+' / '+c.dividend.publishedAt+' / '+c.dividend.availableAt:null]);}
 for(const x of positions.slice(0,limit))row('dePositions',[x.root,x.scope==='futures-only'?'선물만':'선물+옵션',cat[x.category],x.observationDate,fmt(x.long),fmt(x.short),fmt(x.net),fmt(x.netChange),x.priorDate,x.sourceId,x.availableAt,x.evidenceRef]);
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

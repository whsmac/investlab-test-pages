import {researchIndexLabel} from './phase2-research-display.mjs';
import {readOptionPacket,reviewOptionEvidence} from '../analysis/phase2-option-evidence.mjs';
const $=id=>document.getElementById(id),add=(p,t,s='')=>{const n=document.createElement(t);n.textContent=s;p.append(n);return n;};
const fmt=n=>Number.isFinite(n)?n.toLocaleString('ko-KR',{maximumFractionDigits:3}):'—';
const list=a=>a.length?a.map(fmt).join(', '):'—';
let packet=null,end=null,ticker=null,epoch=0,result=null;
function wipe(){for(const id of ['oeGroups','oeBuckets','oeChains','oeMetrics','oeDetail'])$(id).replaceChildren();$('oeGroups').disabled=true;result=null;}
function reset(){++epoch;packet=null;$('oeFile').value='';wipe();$('oeStatus').textContent='옵션 자료 미연결';}
export function setOptionQuery(date,symbol,{clearPacket=false}={}){end=date;ticker=symbol;if(clearPacket){reset();$('oeConsent').checked=false;$('oeFile').disabled=true;}render();}
function row(id,values){const tr=add($(id),'tr');for(const v of values)add(tr,'td',String(v??'—'));return tr;}
function showDetail(c){const root=$('oeDetail');root.replaceChildren();add(root,'h4',c.product+' · '+c.expiry+' · '+c.settlementType);add(root,'p','관측 '+c.observationDate+' · 가용 '+c.availableAt+' · 출처 '+c.sourceId+' · 근거 '+c.evidenceRef);add(root,'p','입력 기초지수 '+fmt(c.underlying)+' · 계약 승수 '+fmt(c.multiplier)+' · 체인 완전성 '+(c.declaredComplete?'입력자 확인':'미확인'));add(root,'p','콜 감마 노출 크기 '+fmt(c.callGamma)+' · 풋 '+fmt(c.putGamma)+' · 총합 '+fmt(c.grossGamma));add(root,'p','가정 A (콜 롱·풋 숏) '+fmt(c.hypotheticalCallLongPutShort)+' · 가정 B (콜 숏·풋 롱) '+fmt(c.hypotheticalCallShortPutLong)+' · 기초지수 1% 변화 기준 명목금액 변화 추정');add(root,'p','실제 딜러 포지션·순감마·Zero Gamma Level 미확인. 두 가정은 실제 포지션 추정치 또는 시장 방향 예측이 아닙니다.');if(c.maxPain)add(root,'p','공급 행사가 범위에서 총 내재가치 최소 구간 '+fmt(c.maxPain.lowStrike)+' ~ '+fmt(c.maxPain.highStrike)+' · 최소 지급액 '+fmt(c.maxPain.minimumPayout));
 const title=add(root,'h4','행사가별 원자료');const status=add(root,'p'),actions=add(root,'div');actions.className='window-actions';const prev=add(actions,'button','이전 50개'),next=add(actions,'button','다음 50개');prev.type=next.type='button';
 const wrap=add(root,'div');wrap.className='scroll';const table=add(wrap,'table'),head=add(add(table,'thead'),'tr');for(const s of ['행사가','콜 OI','풋 OI','콜 거래량','풋 거래량','콜 IV %','풋 IV %','콜 감마','풋 감마'])add(head,'th',s);const body=add(table,'tbody');body.id='oeStrikes';let page=0;
 const draw=()=>{body.replaceChildren();const start=page*50;for(const z of c.strikes.slice(start,start+50)){const tr=add(body,'tr');for(const v of [z.strike,z.call?.oi,z.put?.oi,z.call?.volume,z.put?.volume,z.call?.ivPct,z.put?.ivPct,z.call?.gamma,z.put?.gamma])add(tr,'td',fmt(v));}status.textContent=(start+1)+'~'+Math.min(start+50,c.strikes.length)+' / '+c.strikes.length+'개 행사가 · 미확보는 —';prev.disabled=page===0;next.disabled=start+50>=c.strikes.length;};prev.onclick=()=>{if(page>0){page--;draw();}};next.onclick=()=>{if((page+1)*50<c.strikes.length){page++;draw();}};draw();
}
function renderGroup(){for(const id of ['oeBuckets','oeChains','oeDetail'])$(id).replaceChildren();const g=result?.groups[Number($('oeGroups').value)];if(!g)return;for(const b of g.buckets)row('oeBuckets',[b.label,b.expiries,b.declaredCompleteExpiries,fmt(b.oi),fmt(b.oiSharePct),fmt(b.volume)]);
 for(const c of g.chains){const tr=row('oeChains',[c.expiry,c.days,c.declaredComplete?'입력자 확인':'부분 자료',fmt(c.callOi),fmt(c.putOi),fmt(c.oiPcr),fmt(c.volumePcr),list(c.callWalls),list(c.putWalls),c.maxPain?fmt(c.maxPain.lowStrike)+(c.maxPain.highStrike!==c.maxPain.lowStrike?' ~ '+fmt(c.maxPain.highStrike):''):'—']);const td=add(tr,'td'),b=add(td,'button','상세');b.type='button';b.style.minHeight='44px';b.style.margin='0';b.onclick=()=>showDetail(c);}
}
function render(){wipe();if(!packet||!end||!ticker||!$('oeConsent').checked){$('oeStatus').textContent='옵션 자료 또는 분석 기준일 미확보';return;}
 try{const r=reviewOptionEvidence(packet,{consent:true,queryEnd:end,ticker});result=r;
 $('oeStatus').textContent=researchIndexLabel(ticker)+' · 기준일 '+end+' · 가용시각 '+r.asOf+' · 이후 공개 제외 '+r.excluded.late+'건 · 가용성 미확인 제외 '+r.excluded.unattested+'건 · 체인 그룹 '+r.groups.length+' · 독립 검증 0개';
 for(const [i,g] of r.groups.entries())$('oeGroups').append(new Option(g.product+' · '+g.sourceId+' · '+g.settlementType+' · '+g.observationDate+' · 승수 '+g.multiplier,String(i)));
 $('oeGroups').disabled=!r.groups.length;renderGroup();
 for(const m of r.metrics)row('oeMetrics',[m.product,m.observationDate,m.tenorDays,m.convention,fmt(m.vvix),fmt(m.skew),fmt(m.ivPct),fmt(m.rvPct),fmt(m.ivMinusRv),fmt(m.putMinusCall25),m.sourceId,m.availableAt,m.evidenceRef]);
 }catch(e){wipe();$('oeStatus').textContent='자료 검토 보류: '+e.message;}
}
$('oeGroups').onchange=renderGroup;
$('oeConsent').onchange=()=>{reset();$('oeFile').disabled=!$('oeConsent').checked;render();};
$('oeClear').onclick=()=>{reset();$('oeConsent').checked=false;$('oeFile').disabled=true;};
$('oeFile').onchange=async()=>{const f=$('oeFile').files[0];reset();const token=epoch;try{if(!f||f.size>4000000||!$('oeConsent').checked)throw Error('파일 및 이용조건 확인');const raw=JSON.parse(await f.text());if(token!==epoch||!$('oeConsent').checked)return;readOptionPacket(raw,{consent:true});packet=raw;render();}catch(e){if(token===epoch)$('oeStatus').textContent='등록 보류: '+e.message;}};

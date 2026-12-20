import {reviewDirectionalTracking,readTrackingObservationPacket} from '../analysis/shared-directional-tracking.mjs';
import {researchPeriodLabel} from '../analysis/phase2-common-contracts.mjs';
const $=id=>document.getElementById(id),line=(root,tag,s)=>{const e=document.createElement(tag);e.textContent=s;root.append(e);return e;};
const num=v=>Number.isFinite(v)?v.toFixed(2)+'%':'미확인';
const indexLabels={NDX:'나스닥100 (NDX)',SPX:'S&P500 (SPX)'};
const statuses={pending:'기간 미종료','missing-observation':'관측 누락','observed-candidate':'관측 비교 후보'};
let epoch=0;
function clear(){epoch++;$('dtResults').replaceChildren();$('dtStatus').textContent='추적 자료 미연결 · 실제 경보 추적 0건';$('dtRun').disabled=!$('dtConsent').checked||!$('dtSnapshot').files.length;}
function reset(){ $('dtSnapshot').value=$('dtObservations').value='';$('dtSnapshot').disabled=$('dtObservations').disabled=!$('dtConsent').checked;clear();}
$('dtConsent').onchange=reset;$('dtClear').onclick=()=>{$('dtConsent').checked=false;reset();};
for(const id of ['dtSnapshot','dtObservations'])$(id).onchange=clear;
$('dtRun').onclick=async()=>{clear();const g=epoch;try{
 const sf=$('dtSnapshot').files[0],of=$('dtObservations').files[0];if(!$('dtConsent').checked||!sf||sf.size>250000||(of&&of.size>1000000))throw Error('추적 파일 및 이용조건 확인');
 $('dtRun').disabled=true;const s=JSON.parse(await sf.text()),o=of?JSON.parse(await of.text()):null;if(g!==epoch||!$('dtConsent').checked)return;
 const opt={asOf:new Date().toISOString(),consent:true},r=o?readTrackingObservationPacket(s,o,opt):reviewDirectionalTracking(s,[],opt);
 const root=$('dtResults');$('dtStatus').textContent=indexLabels[r.ticker]+' · '+(r.direction==='up'?'급등':'급락')+' · 기준 '+r.anchor+' · 기록 '+r.recordedAt+' · 실제 경보 추적 0건';
 for(const c of r.checkpoints){const a=line(root,'article','');line(a,'h4',(researchPeriodLabel(c.count)?researchPeriodLabel(c.count)+' ('+c.count+'관측일)':'기존 연구기간 ('+c.count+'관측일)')+' · '+r.anchor+' ~ '+c.end+' · '+statuses[c.status]);line(a,'p','종료 '+num(c.terminalReturnPct)+' · 최저 '+num(c.minimumReturnPct)+' · 최고 '+num(c.maximumReturnPct)+' · 누락 '+c.missingCount+'건');}
 const a=r.cohort.audit[0];line(root,'p','전체 기간 평가: '+a.status+(a.firstHitDate?' · 최초 기준 충족 '+a.firstHitDate+' (제'+a.firstHitSession+' 관측일)':''));
 line(root,'p','실제 거래일·출처·사전발행 독립 검증 전 · 모델 반영 및 경보 없음');
 }catch(e){if(g===epoch)$('dtStatus').textContent='검토 보류: '+e.message;}finally{if(g===epoch)$('dtRun').disabled=false;}};
reset();

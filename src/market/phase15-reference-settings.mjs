// Versioned reference settings from the confirmed design, not market observations.
// This code is a repository-level settings/history contract, not a UI for changing permissions or DB storage.
const DESIGN='https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md';
const day=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
const text=s=>typeof s==='string'&&s.trim().length>0;
const url=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
const clone=x=>structuredClone(x);
const freeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
const initial=(itemId,lines,scope='web-reference-only')=>({itemId,version:'b576ad7',recordedOn:'2026-12-25',approvalRef:'b576ad7',sourceUrl:DESIGN,scope,lines});
const fixed=(key,label,value,unit,basis)=>({key,label,value,unit,basis});
const sentiment=[fixed('lower','극단적 공포',25,'포인트','sentiment-points'),fixed('upper','극단적 탐욕',75,'포인트','sentiment-points')];
const inflation=[fixed('target','설계상 연준 목표 참고선 (2%)',2,'%','yoy-percent')];
const pe=[{key:'average',label:'10년 평균',dynamic:'10y-average',unit:'배',basis:'monthly-120'}];
const allowed={
 vix:{scope:'offline-reference-only',keys:['caution','risk'],basis:'index-points',unit:'포인트',kind:'fixed'},
 cnn_fear_greed:{scope:'web-reference-only',keys:['lower','upper'],basis:'sentiment-points',unit:'포인트',kind:'fixed'},
 fear_greed:{scope:'web-reference-only',keys:['lower','upper'],basis:'sentiment-points',unit:'포인트',kind:'fixed'},
 ...Object.fromEntries(['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core'].map(id=>[id,{scope:'web-reference-only',keys:['target'],basis:'yoy-percent',unit:'%',kind:'fixed'}])),
 ...Object.fromEntries(['sp500_forward_pe','nasdaq100_forward_pe','sox_forward_pe'].map(id=>[id,{scope:'web-reference-only',keys:['average'],basis:'monthly-120',unit:'배',kind:'dynamic'}]))
};
export const CONFIRMED_REFERENCE_EDITIONS=freeze([
 initial('vix',[fixed('caution','주의선',20,'포인트','index-points'),fixed('risk','위험선',30,'포인트','index-points')],'offline-reference-only'),
 ...['cnn_fear_greed','fear_greed'].map(id=>initial(id,clone(sentiment))),
 ...['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core'].map(id=>initial(id,clone(inflation))),
 ...['sp500_forward_pe','nasdaq100_forward_pe','sox_forward_pe'].map(id=>initial(id,clone(pe)))
]);
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
function validate(row,knownOn){
 const rule=allowed[row?.itemId];
 if(!rule||!day(knownOn)||!day(row.recordedOn)||row.recordedOn>knownOn||!text(row.version)||!text(row.approvalRef)||!url(row.sourceUrl)||row.scope!==rule.scope||!Array.isArray(row.lines)||row.lines.length!==rule.keys.length)throw Error('참조선 확정 근거·설정 판본 오류');
 for(let i=0;i<row.lines.length;i++){
  const x=row.lines[i];
  if(x.key!==rule.keys[i]||!text(x.label)||x.unit!==rule.unit||x.basis!==rule.basis)throw Error('참조선 정의 또는 단위 오류');
  if(rule.kind==='dynamic'?(x.dynamic!=='10y-average'||Object.hasOwn(x,'value')):(!Number.isFinite(x.value)||Object.hasOwn(x,'dynamic')))throw Error('참조선 고정/동적 값 오류');
  if(i>0&&rule.kind==='fixed'&&x.value<=row.lines[i-1].value)throw Error('참조선 순서 오류');
 }
 return clone(row);
}
// Caller must use only the reviewed repository configuration. No runtime external flags grant approval.
export function appendReferenceEdition(log,row,{knownOn}={}){
 const next=validate(row,knownOn);
 const same=log.find(r=>r.itemId===next.itemId&&r.version===next.version);
 if(same){if(JSON.stringify(canonical(same))!==JSON.stringify(canonical(next)))throw Error('참조선 동일 판본 충돌');return log.slice();}
 const last=log.filter(r=>r.itemId===next.itemId).map(r=>r.recordedOn).sort().at(-1);
 // Date-only baseline has no intraday order; avoid ambiguous same-day replacement.
 if(last&&next.recordedOn<=last)throw Error('참조선 판본 날짜 역행 또는 동일일 충돌');
 return [...log,next];
}
export function referenceSettingsFor(id,{history=CONFIRMED_REFERENCE_EDITIONS,knownOn=new Date(Date.now()+9*3600000).toISOString().slice(0,10)}={}){
 if(!day(knownOn))throw Error('참조선 조회 기준일 오류');
 const valid=history.filter(r=>r.itemId===id&&r.recordedOn<=knownOn).sort((a,b)=>a.recordedOn.localeCompare(b.recordedOn));
 let log=[];for(const row of valid)log=appendReferenceEdition(log,row,{knownOn});
 const edition=log.at(-1)||null;
 return {edition,history:log,lines:edition?edition.lines.map(r=>({...r,version:edition.version,recordedOn:edition.recordedOn,sourceUrl:edition.sourceUrl})):[]};
}

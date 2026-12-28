import {MUSE_PUBLIC_RECEIPT,MUSE_PUBLIC_SOURCES} from '../market/phase15-muse-public-reference.mjs';
const el=(t,c,x)=>{const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n;};
const link=(label,url)=>{const a=el('a','muted',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
const num=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2});
const scenario={'flat-context':'횡보 보도 문맥 · 월간 조건 원표 미확인',down:'하락',up:'상승'};
const basis={'revenue-implied':'매출 역산 기준','contract-per-stack':'계약 스택 보도 혼합 기준'};
export function renderMusePublicReference(id,reader,expanded=false){
 if(!['algo_buying','hbm_price'].includes(id))return null;
 const cta=id==='algo_buying',s=reader.view(id),root=el('details','phase15-detail');root.dataset.detailKey='muse-reference-'+id;root.open=expanded||s.status!=='idle';
 root.append(el('summary','',cta?'Goldman CTA 1개월 조건부 전망 참고':'Silicon Analysts HBM3E 모델 추정 참고'),
  el('p','muted',cta?'새 1개월 전망 보도 3건 · Goldman Sachs 모델 추정·조건부 전망(보고) · B142 1주 6건과 별도. 실제 일별 순매수·Nomura 모델과 합성 금지. 서로 다른 메모/보도판의 시나리오를 한 표준 모델 표로 결합하지 않음.':'2026년 HBM3E 자체 모델 추정 2개 산식 · 매출 역산과 계약 스택 보도 혼합을 분리. USD/GB(기가바이트), USD/Gb 아님. 공식 계약가격·공개 원표·실측 이력 아님.'));
 const input=el('input'),label=el('label','',' 개인 추가 참고 JSON ');input.type='file';input.accept='.json,application/json';input.id='phase15-muse-reference-'+id;label.htmlFor=input.id;label.append(input);root.append(label);
 const open=el('button','','개인 파일 열기'),clear=el('button','','자료 해제');open.type=clear.type='button';open.disabled=s.status==='loading';clear.disabled=s.status==='idle';open.onclick=()=>void reader.open(input.files?.[0]);clear.onclick=()=>reader.clear();
 root.append(open,clear,el('p','muted','한 개인 파일의 CTA/HBM 항목별 표시 · 자료 해제 시 두 참고판 모두 제거.'),el('p',s.status==='error'?'warning':'muted',s.message));
 for(const url of MUSE_PUBLIC_SOURCES[id])root.append(link(new URL(url).hostname+' 공개 출처',url));
 if(s.status==='ready'){
  root.append(el('p','muted','입수일 '+MUSE_PUBLIC_RECEIPT.retrievedOn+' · 파일 기록시각 '+MUSE_PUBLIC_RECEIPT.recordedAt+' · 장치 읽기 '+s.readAt+' · 정기 수집 성공 아님'));
  for(const f of s.rows){
   const line=el('div','phase15-detail');
   if(cta)line.append(el('h4','',f.edition+' · '+scenario[f.scenario]),el('p','','미국 주식 1개월 · '+(f.value>0?'+':'')+num(f.value)+' '+f.unit+' · 조건부 전망(보고)'),el('p','muted','보도일 '+f.publishedOn+' · 정확 메모 발행일 미확인'+(f.memoDateHint?' · 보도 상대일 추정 '+f.memoDateHint:'')+' · '+f.note));
   else line.append(el('h4','',f.product+' · '+basis[f.basis]),el('p','','추정 범위 '+num(f.lower)+'~'+num(f.upper)+' '+f.unit+' · 제공자 대표값 '+num(f.representative)+' '+f.unit),el('p','muted','대상 '+f.targetPeriod+' · 제공자 원천월 '+f.sourcePeriod+' · 정확 발표일 미확인 · 자체 모델 추정 · '+f.note));
   line.append(link(f.source,f.url));root.append(line);
  }
 }
 return root;
}

import {MICRON_INVENTORY,SUPPLIER_INVENTORY,SAMSUNG_DS_INVENTORY} from '../market/phase15-public-gap-followup.mjs';
import review from './reviewed-memory-contract.mjs';

// B561 reuses the same report for both contract series. Neither the
// older monthly changes nor the aggregate stock level is a spot quote.
export function memoryReferences(now){
 if(!(+now>=Date.parse(review.completedAt)))return null;
 const [dram,nand,inventory]=review.items;
 if(dram.asOf!==nand.asOf||dram.sourceUrl!==nand.sourceUrl)return null;
 return [
  {url:dram.sourceUrl,text:dram.asOf+' 기준 · DRAMeXchange 고정거래 평균가 · 12/1 조선비즈 보고 · PC DDR4 8Gb 28달러(전월 대비 +1.8%), 카드·USB용 128Gb MLC NAND 28.20달러(−8.0%). 트래커 동일 규격 미확인.'},
  {url:inventory.sourceUrl,text:'2026-12-16 iandeeptech 2차 보고 · TrendForce 인용 DRAM 공급사 평균 재고 2025년 3분기 3.3주 → 4분기 초 2.7주. 정확 관측일 미확인. 현재 공급사별 재고 입력에서 제외합니다.'}
 ];
}

export function contractComparison(coverage,path,now){
 if(!memoryReferences(now)||coverage?.rolling!=='reviewed'||path?.length!==10)return null;
 const details=[],closes=path.map(p=>p.close);
 for(const [id,sign,name] of [['dram_price',1,'DRAM'],['nand_price',-1,'NAND']]){
  const rows=coverage.used.filter(r=>r.id===id);
  const arms=coverage.sensitivity?.filter(r=>r.key===id);
  const s=rows[0];
  if(rows.length!==1||s.source!=='TrendForce / DRAMeXchange'||s.estimated||
     ![-1,1].includes(s.sign)||arms?.length!==1||arms[0].closes.length!==10)return null;
  const conflict=s.sign!==sign;
  details.push(name+' · '+s.date+' 현물 호가 보고 '+(s.sign>0?'상승':'하락')+(conflict?' · 계약가와 반대 방향으로 중립 가정':' · 방향 일치로 유지'));
  // Single-vote removals share the same group denominators and event factors.
  if(conflict)for(let i=0;i<10;i++)closes[i]+=arms[0].closes[i]-path[i].close;
 }
 if(!closes.every(v=>Number.isFinite(v)&&v>0))return null;
 return ['1.5 B561 · 시점과 규격이 다른 월별 계약가와 현물 호가를 대조합니다. 방향이 다른 현물만 제외하고 기존 축별 비중을 유지합니다. 계약가 자체를 더하지 않습니다.',
  ...details,...[0,4,9].map(i=>'+'+(i+1)+'거래일 · 기존 → 중립 가정 추정 '+path[i].close.toFixed(2)+' → '+closes[i].toFixed(2))];
}

// B579, 1.5 commit 7f9f99b7. Same consolidated scope as B224. No
// additional tracker observation, conversion to units or inventory weeks.
export function inventoryFiling(now){
 if(!(+now>=Date.parse('2026-12-29T21:41:30.776Z')))return null;
 const root='https://www.sec.gov/Archives/edgar/data/2120882/000119312526461909/';
 const company=SUPPLIER_INVENTORY.find(r=>r.name==='SK하이닉스');
 const {rows}=company;
 if(rows.some(r=>![r.total,r.finished,r.wip].every(n=>Number.isSafeInteger(n)&&n>=0)||
    r.finished+r.wip>r.total))return null;
 const last=rows.at(-1),amount=n=>n.toLocaleString('ko-KR');
 return {company,url:root+'d166755d6k.htm',index:root+'0001193125-26-461909-index.htm',
  text:company.name+' · '+last.date+' 기준 · 2026-11-16 SEC Form 6-K 주석 8 보고 · 미감사 중간 연결재무제표',
  amounts:'재고 장부금액(백만원) · 연결 전체 '+amount(last.total)+' · 이 중 완제품 '+amount(last.finished)+' · 재공품 '+amount(last.wip),
  limit:'기존 연결 재고와 중복 합산하지 않습니다. 서버 DRAM·범용 DRAM·eSSD 단독 물량이나 재고주수로 환산하지 않습니다.'};
}

// 1.5 B584, accounting disclosure only. Do not register a second observation.
export function samsungInventory(now){
 if(!(+now>=Date.parse('2026-12-29T21:48:44Z')))return null;
 const {rows,name,kind}=SAMSUNG_DS_INVENTORY;
 // Check the four book-value components without adding them to consolidated stock.
 if(rows.some(r=>r.total!==r.finished+r.wip+r.raw+r.transit))return null;
 const latest=rows.at(-1),prior=rows.at(-2);
 const amount=n=>n.toLocaleString('ko-KR');
 return {
  rows,changePct:100*(latest.total/prior.total-1),
  text:name+' · '+latest.date+' 기준 · '+latest.published+' 공개 · 3분기 중간 사업보고서 C. Inventory '+kind,
  amounts:'재고 장부금액(백만원) · 합계 '+amount(latest.total)+' · 완제품 '+amount(latest.finished)+
   ' · 재공품 '+amount(latest.wip)+' · 원재료 '+amount(latest.raw)+' · 운송 중 재료 '+amount(latest.transit),
  limit:'비메모리 사업도 포함합니다. 회사 전체·SK하이닉스 연결 재고와 합산하거나 제품별 물량·재고주수로 환산하지 않습니다.',
  url:latest.source,
  index:'https://www.samsung.com/global/ir/reports-disclosures/public-disclosure-view.84835/'
 };
}

// 1.5 B589 / B599. Neither disclosure is a product inventory observation.
export function supplierEvidence(now){
 const rows=[];
 if(+now>=Date.parse('2026-12-29T21:56:43Z')){
  const m=MICRON_INVENTORY,latest=m.rows.at(-1),prior=m.rows.at(-2);
  const fmt=n=>n.toLocaleString('en-US');
  rows.push({
   source:'Micron · SEC Form 10-Q 주석 5',
   url:'https://www.sec.gov/Archives/edgar/data/723125/000072312526000044/mu-20261203.htm',
   text:latest.date+' 기준 · '+latest.filed+' 제출 · '+m.kind+' · 연결 재고('+m.unit+') '+fmt(latest.total)+
    ' · 완제품 '+fmt(latest.finished)+' · 재공품 '+fmt(latest.wip)+' · 원재료·소모품 '+fmt(latest.raw)+
    ' · 전분기 대비 '+((latest.total/prior.total-1)*100).toFixed(2)+'% (계산) · '+m.note,
   history:m.rows
  });
 }
 if(+now>=Date.parse('2026-12-29T22:13:43Z'))rows.push({
  source:'TrendForce · NAND Flash Market Bulletin',
  url:'https://www.trendforce.com/research/download/RP261216BP',
  text:'2026-12-16 수정 · 공개 목차 보고 · 상세표 USD 18,000 표시. 원표 관측일·수량 미확인. DRAM 유료표와 별개이며 eSSD 공급사별 동일 정의의 무료 수량도 미확인입니다.'
 });
 return rows;
}

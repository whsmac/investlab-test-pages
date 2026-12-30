// Offline proposal only. Read an existing tracker audit and a later 1.5
// publication. Neither re-fit the archived forecasts nor create issued records.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {publicRoles} from './phase25-input-transition.mjs';
import {publishedSnapshot} from './phase25-tracker-audit.mjs';
import {models} from '../src/analysis/phase25-market-forecast.mjs';
import {closingIntervals} from '../src/phase25/held-alignment.mjs';

function freeze(r,rows){
 const read=name=>{
  const found=r.models.filter(m=>m.name===name);
  const m=found[0],ids=new Set(rows.map(d=>d.id));
  if(found.length!==1||m.hold||!m.estimated||m.path.length!==10||
   !m.path.every(v=>Number.isFinite(v)&&v>0)||!m.inputs.length||
   new Set(m.inputs).size!==m.inputs.length||!m.inputs.every(id=>ids.has(id)))
   throw Error('모델 경로 또는 지표 ID 확인 필요');
  return m;
 };
 if(!Object.values(models).includes(r.model)||r.model===models.consensus)
  throw Error('기본 모델과 구분되는 검토판 필요');
 const selected=read(r.model),baseline=read(models.consensus);
 const numeric=rows.filter(d=>['직접 입력','혼합 ASP 가정','선행 배수 가정'].includes(d.role));
 if(numeric.length!==selected.inputs.length||numeric.some(d=>!selected.inputs.includes(d.id)))
  throw Error('검토판 역할표와 수치 입력 불일치');
 return {selected,baseline,added:selected.inputs.filter(id=>!baseline.inputs.includes(id)),
  removed:baseline.inputs.filter(id=>!selected.inputs.includes(id))};
}

export function pairedOutcomes(audit,indices){
 const roles=publicRoles(audit),market=closingIntervals(indices);
 const {NDX,SPX}=audit.results;
 if(!market||NDX.asOf!==SPX.asOf||NDX.model!==SPX.model)throw Error('두 지수의 기준일과 모델 확인 필요');
 const anchor=market.prices.get(NDX.asOf);
 if(!anchor||anchor.ndx!==NDX.close||anchor.spx!==SPX.close)throw Error('기준 종가 누락 또는 정정');
 const symbols=['NDX','SPX'];
 const pairs=symbols.map(s=>freeze(audit.results[s],roles.results[s].rows));
 const inputChanges=symbols.map((symbol,i)=>({symbol,added:pairs[i].added,removed:pairs[i].removed}));
 const rows=[],excluded=[];
 let session=0,interrupted=false;
 for(const [date,price] of market.prices){
  if(date<=NDX.asOf)continue;
  if(session===10)break;
  if(price.block!==anchor.block){interrupted=true;break;}
  session++;
  // The archive has a review day, not a verified time of issue. Exclude
  // the entire review day without shifting subsequent forecast indices.
  if(date<=roles.reviewed){excluded.push(session);continue;}
  const values=symbols.map((symbol,i)=>{
   const close=price[symbol.toLowerCase()],base=audit.results[symbol].close;
   const score=m=>{
    const estimate=m.path[session-1];
    return {estimate,errorPct:100*Math.abs(estimate/close-1),
     aligned:Math.sign(estimate-base)===Math.sign(close-base)};
   };
   return {symbol,close,selected:score(pairs[i].selected),baseline:score(pairs[i].baseline)};
  });
  rows.push({date,session,values});
 }
 return {reviewed:roles.reviewed,asOf:NDX.asOf,through:market.asOf,selected:NDX.model,
  baseline:models.consensus,inputChanges,excluded,interrupted,rows};
}

export function outcomeText(result){
 const lines=['## 제안 v235 · 동일 검토판의 공통 종가 대조','',
  result.reviewed+' UTC 검토 · '+result.asOf+' 기준 · Yahoo Finance 보고 종가 '+result.through+'까지',
  result.selected+' / '+result.baseline+' 순서로 보관 추정치를 비교합니다. 지표와 알고리즘이 함께 달라져 특정 지표의 효과로 해석할 수 없습니다.',
  '검토일 당일까지 제외합니다. 발행 시각을 확인할 수 없어 실발행 성과와 구분합니다.'];
 for(const c of result.inputChanges)lines.push('- '+c.symbol+' · 기본 모델 대비 수치 입력 추가 '+c.added.length+'개 · 제외 '+c.removed.length+'개');
 if(result.excluded.length)lines.push('검토일 이전 또는 당일로 제외한 거래일 번호 '+result.excluded.join(', '));
 if(result.interrupted)lines.push('거래일 연속성 확인 불가 · 이후 비교 보류');
 else if(!result.rows.length)lines.push('검토일 이후 공통 종가 대기 · 채점 0건');
 for(const row of result.rows)for(const v of row.values){
  const detail=m=>m.estimate.toFixed(2)+' ('+m.errorPct.toFixed(3)+'% · '+(m.aligned?'일치':'불일치')+')';
  lines.push('- '+row.date+' · +'+row.session+'거래일 · '+v.symbol+' 보고 '+v.close.toFixed(2)+' · 추정(절대오차율·방향) '+detail(v.selected)+' / '+detail(v.baseline));
 }
 return lines.join('\n');
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [file,dir]=process.argv.slice(2);
 if(!file||!dir)throw Error('기존 검토판 JSON과 1.5 게시 자료 폴더 필요');
 const audit=JSON.parse(await readFile(file,'utf8'));
 const {indices}=await publishedSnapshot(dir);
 console.log(outcomeText(pairedOutcomes(audit,indices)));
}

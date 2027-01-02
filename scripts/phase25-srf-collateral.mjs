// This component cannot distinguish exercises from regular operations.
import {readFileSync} from 'node:fs';
import {PUBLIC_SCALAR_HISTORY} from '../src/market/phase15-public-scalar-history.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
const series=PUBLIC_SCALAR_HISTORY.srf;
if(series.unit!=='USD 백만'||series.basis!=='모든 담보 overnight repo 낙찰 합계 · 시험 포함')throw Error('1.5 정의 확인');
const stored=new Map(series.rows.map(r=>[r.date,r]));
const [header,...rows]=readFileSync(process.argv[2],'utf8').trim().split(/\r?\n/);
if(header!=='observation_date,RPONTSYD'||!rows.length)throw Error('국채 담보 계열 확인');
let from,through='',equal=0,max=0;
for(const line of rows){
 const [date,raw,...extra]=line.split(',');
 const r=stored.get(date);
 if(extra.length||!validDay(date)||date<=through||date>='2025-03-06'||!/^\d+\.\d{3}$/.test(raw)||
    r?.estimated!==false||r.sourceUrl!==series.url||!Number.isSafeInteger(r.value))throw Error('낙찰액 대조 필요 '+date);
 const delta=r.value-Math.round(Number(raw)*1000);
 if(delta<0)throw Error('전체 담보보다 큰 국채 담보 '+date);
 if(!delta)equal++;
 max=Math.max(max,delta);
 from??=date;
 through=date;
}
console.log('export const collateral='+JSON.stringify({from,through,n:rows.length,equal,max})+';');

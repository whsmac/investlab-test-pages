// Transfer only four KRW totals. Never serialize individual holdings or account IDs.
import {positionTotals} from './phase2-portfolio-valuation.mjs';
export const assetNames=Object.freeze({growth:'성장',defensive:'방어',leveraged:'레버리지',cash:'현금'});
const keys=Object.keys(assetNames);
const header='기준일,성장원,방어원,레버리지원,현금원,총평가액원';

export function readPositionTransfer(text,asOf){
 const lines=typeof text==='string'&&text.length<512?text.replace(/^\uFEFF/,'').replace(/\r?\n$/,'').split(/\r?\n/):[];
 if(lines.length!==2||lines[0]!==header)throw Error('내 투자현황에서 만든 자산군 합계 파일을 선택하세요.');
 const fields=lines[1].split(',');
 if(fields.length!==6||!fields.slice(1).every(x=>/^(0|[1-9]\d{0,15})$/.test(x))||fields[5]==='0')
  throw Error('원 단위 평가액과 합계를 확인하세요.');
 if(fields[0]!==asOf)throw Error('파일 기준일과 전망 기준일이 다릅니다.');
 const draft=['기준일,자산군,구분코드,평가액원',...keys.map((k,i)=>[asOf,assetNames[k],k,fields[i+1]].join(','))].join('\n');
 const expected=fields[5];
 const {totals,total}=positionTotals(draft,asOf,expected);
 return {draft,expected,totals,total};
}

export function makePositionTransfer(allocation,asOf,classes){
 if(allocation?.complete!==true||allocation.mode!=='KRW'||!Array.isArray(allocation.rows)||
    !Number.isFinite(allocation.total)||allocation.total<=0||allocation.total>1e15)
  throw Error('원화 평가액이 모두 확인된 기준일을 선택하세요.');
 const amounts=[0,0,0,0],seen=new Set();
 let sum=0,hasCash=false;
 for(const row of allocation.rows){
  if(!Number.isFinite(row.amount)||row.amount<0)throw Error('평가액 오류');
  let index=3;
  if(row.kind==='security'){
   if(typeof row.ticker!=='string'||!row.ticker.trim()||seen.has(row.ticker))throw Error('보유종목 중복 또는 누락');
   seen.add(row.ticker);
   index=keys.indexOf(classes.get(row.ticker));
   if(index<0||index===3)throw Error('모든 보유종목의 자산군을 선택하세요.');
  }else if(row.kind!=='cash'||hasCash)throw Error('현금 구분 오류');
  else hasCash=true;
  amounts[index]+=row.amount;
  sum+=row.amount;
 }
 if(sum!==allocation.total)throw Error('비중표와 총평가액이 일치하지 않습니다.');
 // Assign spare won to the largest fractional remainders. Break ties in header order.
 const total=Math.round(sum),rounded=amounts.map(Math.floor);
 const extra=total-rounded.reduce((a,b)=>a+b,0);
 const order=keys.map((_,i)=>i).sort((i,j)=>(amounts[j]-rounded[j])-(amounts[i]-rounded[i]));
 if(extra<0||extra>4)throw Error('원 단위 환산 오류');
 for(const i of order.slice(0,extra))rounded[i]++;
 const text=header+'\r\n'+[asOf,...rounded,total].join(',')+'\r\n';
 return {text,...readPositionTransfer(text,asOf)};
}

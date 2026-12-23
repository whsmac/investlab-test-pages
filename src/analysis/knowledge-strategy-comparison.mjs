// Local manual exchange only. Never include a record or its identifiers in the prompt.
export const STRATEGIES=Object.freeze(['장기보유','일정 현금비율','위험 상태 연동','하락 후 분할매수','성장·방어 혼합','정기 리밸런싱']);
const scenarios=['상승','횡보','급락'];
export function comparisonRequest(a,b,token){
 if(!STRATEGIES.includes(a)||!STRATEGIES.includes(b)||a===b)throw Error('서로 다른 두 전략을 고르세요.');
 if(!/^[a-z0-9-]{1,64}$/i.test(token))throw Error('질문 번호 오류');
 const rows=scenarios.flatMap(scenario=>[a,b].map(strategy=>({scenario,strategy,benefit:'',risk:'',condition:''})));
 const prompt='두 전략을 상승·횡보·급락별로 비교하세요. 매매 추천이나 확률 예측은 제외하세요. 각 행의 benefit(장점), risk(단점과 위험), condition(전제조건)을 한국어 한 줄씩 각 180자 이내로 작성하세요. 번호와 전략명, 시나리오를 유지하고 아래 JSON만 반환하세요.\n'+JSON.stringify({token,rows});
 return {token,rows,prompt};
}
export function comparisonReport(raw,request){
 if(!request||typeof raw!=='string'||raw.length>12000)throw Error('질문을 만든 뒤 답변을 확인하세요 (12,000자 이하).');
 let result;
 try{result=JSON.parse(raw);}catch{throw Error('답변의 JSON 부분만 붙여넣으세요.');}
 if(result?.token!==request.token||!Array.isArray(result.rows)||result.rows.length!==6||Object.keys(result).length!==2)throw Error('질문 번호와 답변 6행을 확인하세요.');
 const lines=['전략 비교 · 외부 AI 답변 (미검증)'];
 for(const {scenario,strategy} of request.rows){
  const row=result.rows.find(r=>r?.strategy===strategy&&r?.scenario===scenario);
  if(!row||Object.keys(row).length!==5)throw Error(scenario+' · '+strategy+' 답변 누락 또는 형식 오류');
  const fields=['benefit','risk','condition'].map(k=>row[k]);
  if(fields.some(s=>typeof s!=='string'||!s.trim()||s.length>180||/[\x00-\x1f\x7f\u2028\u2029]/.test(s)))throw Error(scenario+' · '+strategy+' 장점·위험·전제조건은 각 한 줄 1~180자입니다.');
  lines.push('【'+scenario+'】 '+strategy+'\n장점 · '+row.benefit.trim()+'\n단점·위험 · '+row.risk.trim()+'\n전제조건 · '+row.condition.trim());
 }
 return lines.join('\n\n');
}

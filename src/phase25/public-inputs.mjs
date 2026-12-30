import {byId} from '../market/phase15-registry.mjs';
// Diagnostics for already loaded public data. No lookups or model inputs.
export function publicInputIssues(quotes,fx){
 const issues={};
 if(!quotes){
  issues.us10y=issues.wti='시장 시세 게시 파일 확인 불가 (미국 10년물·WTI)';
 }else{
  if(!quotes.series.get('^TNX')?.length)issues.us10y='게시 파일에 미국 10년물 관측 없음';
  if(!quotes.series.get('CL=F')?.length)issues.wti='게시 파일에 확정된 WTI 종가 없음';
 }
 if(!fx||fx.primaryFailed)issues.usdkrw='연준 H.10 환율 게시 이력 확인 불가';
 else if(!fx.rows.some(r=>r.source==='Federal Reserve H.10 DEXKOUS'))issues.usdkrw='게시 파일에 연준 H.10 환율 이력 없음';
 else if(fx.fallbackFailed)issues.usdkrw='Yahoo 보조 환율 확인 불가 · 연준 H.10 이력은 있으나 부분 자료로 입력 보류';
 return issues;
}

export function publicValue(input){
 if(!input||input.currentOnly||!input.fields?.length||!input.fields.every(Number.isFinite))return '';
 const digits=input.id==='us10y'?3:2;
 return input.fields.map(n=>n.toLocaleString('ko-KR',{minimumFractionDigits:digits,maximumFractionDigits:digits})).join(' / ')+' '+input.unit;
}

// Freeze only the formatted scalar from the public v3 price routes.
// Private readers, current-only signals and raw time series stay out.
const publicIds=new Set(['us10y','usdkrw','wti','nasdaq100','sp500']);
export function issuedValue(input){
 if(!publicIds.has(input.id)||input.private||input.estimated!==false||
    input.fields?.length!==1||typeof input.unit!=='string')return '';
 return publicValue(input);
}

// Enrich the display copy only. Never attach a source to an unrelated proxy
// or infer direction from a newer reference quote.
export function publicComparison(input){
 if(!input||!issuedValue(input)||input.currentOnly||!input.previousDate||
    input.previousDate>=input.date||input.signs?.length!==1||![-1,0,1].includes(input.signs[0]))return input;
 const {source,sourceUrl}=byId.get(input.id).binding;
 const expected=input.id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':source;
 if(input.source!==expected)return input;
 const direction=['하락','보합','상승'][input.signs[0]+1];
 const count=Number.isInteger(input.comparable)?' · 과거 비교 가능 '+input.comparable+'건':'';
 return {...input,publicSourceUrl:sourceUrl,url:input.url??sourceUrl,description:input.description??
  (input.previousDate+' → '+input.date+' · '+direction+count)};
}

export function inputSummary(market,result){
 if(market.model!=='consensus'||!result.coverage)return '';
 const warnings=[...new Set(Object.values(market.inputIssues??{}))];
 const status=result.estimates.length?'트래커 '+result.coverage.used.length+'/47개 반영':'트래커 전망 보류';
 return [status,...warnings].join(' · ');
}

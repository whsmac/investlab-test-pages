// Local review routing only. Never fetch an observation, activate a candidate
// source, execute a browser/account action or grant acceptance.
export function d08ResidualQueue(items){
 if(!Array.isArray(items)||items.length!==59||new Set(items.map(x=>x.id)).size!==59||
  items.some(x=>!x.d08Observed||!x.d08Comparison||!x.d08Runtime))throw Error('D08 잔여 큐 근거 불일치');
 const byId=new Map(items.map(x=>[x.id,x]));
 const indicators=items.filter(x=>x.d08Comparison.numeric),sections=items.filter(x=>!x.d08Comparison.numeric);
 const ordered=xs=>xs.map(x=>x.id).sort();
 const numeric=indicators.filter(x=>['display-different','not-comparable','partial-forecast-fields-compared'].includes(x.d08Comparison.numeric.comparison));
 const dates=indicators.filter(x=>x.d08Comparison.date.result!=='label-match');
 const charts=indicators.filter(x=>x.d08Observed.checks.history_reference.code==='investlab-long-chart-absent');
 const held=items.filter(x=>x.collectionHold);
 const absent=(k)=>items.filter(x=>x.d08Observed.checks[k].code==='not-checked');
 const sectionIds=['market_summary','fed_briefing','heatmap_spy','heatmap_qqq','heatmap_dia','heatmap_soxx','watchlist','update_status','contracts_table','contracts_band','inventory','glossary'];
 if(indicators.length!==47||sections.length!==12||sectionIds.some(id=>!sections.some(x=>x.id===id))||
  numeric.length!==16||dates.length!==16||charts.length!==15)throw Error('D08 잔여 큐 좌표 불일치');
 const lanes=[
  {id:'display-basis',ids:ordered(numeric),gate:'browser-and-source-identity',task:'수치 차이/비교불가/전망 부분비교의 동일 관측일·정의·단위·원천 판본 대조. 정기 원표·추가 수치 저장 없이 실제 표시 사실만.'},
  {id:'date-basis',ids:ordered(dates),gate:'browser-and-source-identity',task:'날짜 차이 또는 미확인 16개. 관측·공표·효력·보고·UTC 기준을 분리해 확인. 날짜를 추정하거나 맞춰서 변경하지 않음.'},
  {id:'definition-confirmation',ids:ordered(indicators),gate:'source-identity',task:'47 지표 원본 공급자·시리즈·규격·판본 확인이 남음. 표시값 일치도 정의/출처 동일성 아님.'},
  {id:'long-history-gap',ids:ordered(charts),gate:'approved-existing-history-or-future-rights-cleared-edition',task:'장기 차트 15개 미표시. 단일 보고·전망으로 연속 역사를 생성하지 않음. 기존 승인 이력 존재 여부와 실제 차트 결함 분리; 부적격 역사 요청 금지.'},
  {id:'direct-source-hold',ids:ordered(held),gate:'rights-and-definition',task:'17 직접 정기 원천 보류. 기존 단일 사실·공식 대안 보존. 이용조건·정의 확정 전 직접/간접 원표 수집 또는 기간 채움 금지.'},
  {id:'section-comparison',ids:sectionIds.slice().sort(),gate:'browser-and-approved-source',task:'12 부가 화면 실대조. ETF 4개 탭/구성·비중·가격/과거 구성, 계약표 11개 수치 셀·밴드, 재고/용어 14개, 선택 브리핑 범위, 개인 분리 관심목록 및 독립 갱신 확인. 원문/값 복제 금지.'},
  {id:'missing-value-evidence',ids:ordered(absent('value_source')),gate:'browser-and-approved-source',task:'기존 표시/원천 대조 부분 근거 없는 화면. 없는 값/기준일을 만들지 않음.'},
  {id:'missing-history-evidence',ids:ordered(absent('history_reference')),gate:'browser-and-approved-source',task:'기존 이력·참조 부분 근거 없는 화면. 독립 확인 전 N/A로 제외하지 않음.'},
  {id:'missing-storage-evidence',ids:ordered(absent('storage')),gate:'approved-existing-route',task:'기존 저장/복원 부분 근거 없는 부가 화면. 수집·저장 성공으로 승격하지 않음.'},
  {id:'other-device-owner',ids:ordered(items.filter(x=>x.executionHolds.some(h=>h.id==='personal_account'))),gate:'actual-device-and-safe-session-scope',task:'현재 본인 복원 검증과 다른 계정/기기·로그아웃 재인증은 별개. 타기기 세션 영향을 확정하기 전 전역 로그아웃 금지. 계정 생성·권한 변경 금지.'}
 ];
 for(const lane of lanes)if(new Set(lane.ids).size!==lane.ids.length||lane.ids.some(id=>!byId.has(id)))throw Error('D08 잔여 큐 항목 중복/누락');
 return {lanes:lanes.map(x=>({...x,count:x.ids.length})),longHistoryRightsOverlap:ordered(charts.filter(x=>x.collectionHold)),heldWithExistingLongChart:ordered(held.filter(x=>!charts.some(c=>c.id===x.id))),formalAcceptance:0,overlap:true,scope:'중복 가능한 실행 의존성 · 기존 판본 유지 · 수용/신규 권리 부여 아님'};
}

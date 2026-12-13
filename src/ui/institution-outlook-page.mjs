// Initial navigation surface; real institution collection/comparison remains D6.
const messages={
 comparison:'확보된 검증 기관 전망 없음 · 목표일 및 수치 비교 준비 중. 미확보는 미발표를 의미하지 않습니다.',
 monetary:'연준 공식 발표·위원 발언·선물시장 기대 자료 미연결. 서로 다른 자료 유형을 구분할 예정입니다.',
 flows:'기관 공시·투자 행동 자료 미연결. 공시일과 실제 보유 기준일을 구분합니다.',
 performance:'검증된 기관 전망 및 실제 결과 비교자료 없음. 적중률·오차 미표시.',
 collection:'수집대상 목록 원문 대조 및 이용조건 확인 필요. 자동 수집 미연결 · 수동 연구자료 등록 가능.'
};
const select=document.getElementById('institutionTab'),panel=document.getElementById('institutionPanel');
const render=()=>{panel.textContent=messages[select.value]??'조회 영역 미확인';};
select.addEventListener('change',render);render();

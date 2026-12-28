// Original educational definitions. Term coverage observed in the actual
// tracker; not a reproduction of its wording or a sourced daily edition.
export const INDEPENDENT_CHIP_GLOSSARY=Object.freeze([
 ['DRAM (디램)','데이터를 계속 재충전해야 하는 휘발성 반도체 메모리입니다. 실행 중인 프로그램과 연산용 데이터의 임시 저장에 사용합니다.'],
 ['NAND (낸드)','전원을 꺼도 데이터를 유지하는 플래시 메모리의 한 종류입니다. SSD와 휴대기기 저장장치에 널리 쓰입니다.'],
 ['HBM · 스택','높은 데이터 전송 대역폭을 위해 DRAM 다이를 수직 적층한 메모리입니다. 스택은 적층된 한 패키지 단위이며 용량·층수·세대를 확인해야 합니다.'],
 ['GPU','다수의 연산을 병렬로 수행하는 프로세서입니다. 그래픽 처리 외에도 AI 학습과 추론 등에 사용됩니다.'],
 ['DDR5','DDR 계열의 한 메모리 세대입니다. 칩 용량, 전송 속도, 모듈 규격이 같아야 가격을 직접 비교할 수 있습니다.'],
 ['TLC','NAND의 한 셀에 3비트 정보를 저장하는 방식입니다. 용량·성능·내구성은 제품 설계에 따라 달라집니다.'],
 ['웨이퍼','반도체 회로를 제조하는 판 형태의 기판입니다. 웨이퍼 단계의 가격과 완성 칩·SSD 가격은 다른 거래 대상입니다.'],
 ['스폿가격 (현물가)','즉시 또는 가까운 시점에 인도하는 거래의 가격입니다. 업체별 가격 범위와 조사 시점을 확인합니다.'],
 ['계약가격','구매자와 공급자가 정한 계약 조건의 가격입니다. 계약 기간·제품·구매량에 따라 다르며 현물가와 합쳐 계산하지 않습니다.'],
 ['서버용 D램 · RDIMM','서버 메모리는 높은 용량과 안정성 요구에 맞춘 모듈을 포함합니다. RDIMM은 명령·주소 신호에 레지스터를 사용합니다.'],
 ['기업용 SSD','데이터센터 등 업무용 환경을 대상으로 하는 고체 저장장치입니다. 내구성, 용량, 인터페이스와 계약조건을 구별합니다.'],
 ['재고 주수','재고량을 일정 기간의 수요나 출하량으로 나눈 기간 환산치입니다. 산식과 대상 업체가 다르면 직접 비교하지 않습니다.'],
 ['비트 수요 · 비트 공급','메모리의 저장 용량을 비트 단위로 환산한 수요와 공급입니다. 칩 수량과 용량 증가율은 같지 않을 수 있습니다.'],
 ['전분기 대비 (QoQ)','직전 분기 대비 변화율입니다. 비교 기준이 되는 분기·동일 품목·보고판을 확인하고 전망과 실적을 구분합니다.']
].map(([term,definition])=>Object.freeze({term,definition})));
export const CHIP_GLOSSARY_REFERENCE_LINKS=Object.freeze([
 {label:'Micron 메모리 기술 교육자료',url:'https://www.micron.com/content/dam/micron/educatorhub/intro-to-memory/micron-intro-to-memory-presentation.pdf'},
 {label:'Samsung NAND 셀 방식',url:'https://semiconductor.samsung.com/support/tools-resources/dictionary/semiconductor-glossary-nand-flash-memory-data-storage-methods/'},
 {label:'Micron RDIMM 기술 참고',url:'https://www.micron.com/products/memory/dram-modules/rdimm'},
 {label:'TrendForce DRAM 현물가격',url:'https://www.trendforce.com/price/dram/dram_spot'}
].map(Object.freeze));

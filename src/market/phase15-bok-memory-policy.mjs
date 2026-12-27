// Bank of Korea ECOS commodity producer price index; not TrendForce spot/contract prices.
export const BOK_MEMORY_GROUP='bok-memory-ppi',BOK_MEMORY_SOURCE='https://ecos.bok.or.kr/#/SearchStat',BOK_MEMORY_RIGHTS='https://ecos.bok.or.kr/mobile/index.html',BOK_MEMORY_PROVIDER='ECOS (한국은행, 생산자물가지수)',BOK_MEMORY_TABLE='4.1.1.3. 생산자물가지수(품목별) / 404Y016';
export const BOK_MEMORY_SERIES=Object.freeze({dram_price:'ECOS/404Y016/DRAM',nand_price:'ECOS/404Y016/FLASH_MEMORY'});
export const BOK_MEMORY_ALTERNATIVE=Object.freeze({dram_price:'한국은행 DRAM 국내 생산자물가지수 (2020=100, 월간); TrendForce 달러 현물·계약가격 아님',nand_price:'한국은행 플래시메모리 국내 생산자물가지수 (2020=100, 월간); NAND 칩/wafer 또는 SSD 달러 현물·계약가격 아님'});
export const BOK_MEMORY_FIELDS=Object.freeze(['observationMonth','rawValue','publicationStatus']);
export const BOK_MEMORY_NOTICE='출처: ECOS(한국은행, 생산자물가지수 품목별) · 금월 잠정치는 익월 공표시 확정 · 개별 품목 통계 유의성 한계 · TrendForce 직접 자동수집/저장 보류';
export const validBokMemoryRow=r=>Array.isArray(r)&&r.length===3&&typeof r[0]==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(r[0])&&typeof r[1]==='string'&&/^\d+(\.\d{1,2})?$/.test(r[1])&&Number.isFinite(+r[1])&&+r[1]>0&&['final','provisional'].includes(r[2]);
export const bokMonthOrdinal=d=>Number(d.slice(0,4))*12+Number(d.slice(5,7));

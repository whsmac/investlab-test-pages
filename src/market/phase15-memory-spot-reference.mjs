// B239 public source facts; no observation feed or account write.
const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export const MEMORY_SPOT=freeze({
 "batch": "B239",
 "source": "TrendForce / DRAMeXchange",
 "url": "https://www.dramexchange.com/",
 "checkedOn": "2026-12-29",
 "kind": "보고",
 "unit": "USD (공개 호가 세션 평균)",
 "scope": "제품별 현물 호가, 실제 체결가격 또는 계약가격 아님",
 "groups": [
  {
   "id": "dram_price",
   "board": "DRAM Spot Price",
   "asOf": "2026-12-29T18:10:00+08:00",
   "rows": [
    [
     "DDR5 16Gb (2Gx8) 4800/5600",
     49.141,
     -0.05
    ],
    [
     "DDR5 16Gb (2Gx8) eTT",
     29.65,
     0
    ],
    [
     "DDR4 16Gb (2Gx8) 3200",
     63.625,
     -1.36
    ],
    [
     "DDR4 16Gb (2Gx8) eTT",
     10.025,
     -0.74
    ],
    [
     "DDR4 8Gb (1Gx8) 3200",
     37.9,
     -0.53
    ],
    [
     "DDR4 8Gb (1Gx8) eTT",
     4.17,
     -0.95
    ],
    [
     "DDR3 4Gb 512Mx8 1600/1866",
     13.849,
     0
    ]
   ],
   "note": "11:00판 DDR4 16Gb 64.125는 이전 세션. 18:10판만 이번 참고로 사용."
  },
  {
   "id": "nand_price",
   "board": "Flash Spot Price",
   "asOf": "2026-12-21T14:40:00+08:00",
   "rows": [
    [
     "SLC 2Gb 256MBx8",
     4.588,
     0
    ],
    [
     "SLC 1Gb 128MBx8",
     3.323,
     -0.36
    ],
    [
     "MLC 64Gb 8GBx8",
     45.326,
     -0.02
    ],
    [
     "MLC 32Gb 4GBx8",
     21.317,
     0.16
    ]
   ],
   "note": "NAND 칩 현물 호가. 12/29 조회일의 관측으로 변경하지 않음."
  },
  {
   "id": "nand_price",
   "board": "Wafer Spot Price",
   "asOf": "2026-12-21T14:40:00+08:00",
   "rows": [
    [
     "512Gb TLC wafer",
     9.236,
     -1.48
    ],
    [
     "256Gb TLC wafer",
     10.893,
     -5.86
    ],
    [
     "128Gb TLC wafer",
     9.967,
     0
    ]
   ],
   "note": "Wafer 현물 게시값, 칩/SSD 단가와 혼합 금지."
  }
 ],
 "corroboration": {
  "dram": "https://pocci.ltd/prices",
  "nand": "https://www.trendforce.com/price/flash/flash_spot",
  "note": "NAND 512Gb TLC 9.236은 12/23 TrendForce 주간 보도와도 일치. 재보도는 추가 관측 아님."
 },
 "formalResult": null,
 "accountWrites": 0
});
export function memorySpotEvidence(id){
 const f=MEMORY_SPOT;
 return f.groups.filter(g=>g.id===id).map(g=>({title:g.board+' · '+f.kind,detail:[g.asOf+' (GMT+8)','조회 '+f.checkedOn,f.unit,g.rows.map(([sku,value,change])=>sku+' $'+value.toFixed(3)+' ('+(change>0?'+':'')+change.toFixed(2)+'%)').join(' / '),g.note,f.scope,'기존 BOK 지수 및 트래커 원행과 별도'].join(' · '),source:f.source,url:f.url,
 additionalSource:id==='dram_price'?'동일 세션 보도':'TrendForce NAND 가격표',additionalUrl:id==='dram_price'?f.corroboration.dram:f.corroboration.nand}));
}

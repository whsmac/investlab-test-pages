// Historical public spot-report observations, never a current daily feed.
const freeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export const DRAM_SPOT_PRIOR_REPORT=freeze({
 url:'https://www.gdm.or.jp/pressrelease/2026/1214/664822',
 source:'TrendForce/DRAMeXchange · エルミタージュ秋葉原 공개 보도',
 publishedOn:'2026-12-09',updatedOn:'2026-12-14',kind:'보고',
 unit:'USD/chip 현물 평균',
 rows:[
  {asOf:'2026-12-02',reportDate:'2026-12-09',sku:'DDR4 8Gb (1Gx8) 3200MT/s',value:41.57},
  {asOf:'2026-12-08',reportDate:'2026-12-09',sku:'DDR4 8Gb (1Gx8) 3200MT/s',value:40.80,change:-1.85,changeBasis:'주간'},
  {asOf:'2026-12-14',session:'11:00 GMT+8',reportDate:'2026-12-14',sku:'DDR5 16Gb (2Gx8) 4800/5600',value:54.167,change:-1.22,changeBasis:'게시 세션'},
  {asOf:'2026-12-14',session:'11:00 GMT+8',reportDate:'2026-12-14',sku:'DDR4 16Gb (2Gx8) 3200',value:69.625,change:-1.42,changeBasis:'게시 세션'}
 ],
 corroboration:'https://www.dramexchange.com/?page=2',
 stored:false,formalOutcome:null
});
export function priorMemorySpotEvidence(id){
 if(id!=='dram_price')return [];
 const r=DRAM_SPOT_PRIOR_REPORT;
 return r.rows.map(x=>({title:'DRAM 현물 평균 과거 참고 · '+r.kind,detail:[x.sku,'기준 '+x.asOf+(x.session?' '+x.session:' (세션 시각 미확인)'),'보도/갱신 '+x.reportDate,'$'+x.value+' '+r.unit, ...(x.change===undefined?[]:[x.changeBasis+' '+x.change+'%']),'당일 신규 관측·계약가격·트래커 동일 정의 확정 아님'].join(' · '),source:r.source,url:r.url,...(x.session?{additionalSource:'과거 DRAMeXchange 게시판 검색 색인',additionalUrl:r.corroboration}:{})}));
}

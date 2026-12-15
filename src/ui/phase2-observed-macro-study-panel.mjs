// Fixed reviewed summary only. No network, storage, prediction or scenario linkage.
export const OBSERVED_MACRO_CORRELATIONS=Object.freeze({"mean":{"levels":{"nominal2":-0.843344,"nominal10":-0.813803,"real10":-0.881268,"nominalSlope":0.808828,"inflationCompensationProxy":0.585284},"changes":{"nominal2":0.190857,"nominal10":0.231038,"real10":-0.156299,"nominalSlope":0.026125,"inflationCompensationProxy":0.564256}},"last":{"levels":{"nominal2":-0.827091,"nominal10":-0.765168,"real10":-0.834481,"nominalSlope":0.747721,"inflationCompensationProxy":0.453837},"changes":{"nominal2":0.108785,"nominal10":0.089464,"real10":0.024565,"nominalSlope":-0.019239,"inflationCompensationProxy":0.172594}}});
const method=document.getElementById('omsMethod');
const note=document.getElementById('omsMethodNote');
if(method&&note){method.addEventListener('change',()=>{
 const mode=method.value;if(!Object.hasOwn(OBSERVED_MACRO_CORRELATIONS,mode))return;
 for(const [stat,values] of Object.entries(OBSERVED_MACRO_CORRELATIONS[mode]))for(const [key,value] of Object.entries(values)){
  const cell=document.getElementById('oms-'+key+'-'+stat);if(cell)cell.textContent=Number.isFinite(value)?value.toFixed(3):'미확인';
 }
 note.textContent=mode==='mean'?'월평균: 동일 날짜의 관측금리 산술평균':'월말: 해당 월의 마지막 공통 관측일 금리';
});}
